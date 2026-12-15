import { env } from './config/env.js';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import passport from './config/passport.js';
import {
  assertSessionStoreReady,
  createSessionMiddleware,
  createSessionStore,
} from './middleware/session.js';
import authRoutes from './routes/authRoutes.js';
import repositoryRoutes from './routes/repositoryRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import preparationRoutes from './routes/preparationRoutes.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { originCheck } from './middleware/originCheck.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { releaseAllAnalysisLocks } from './utils/analysisLock.js';

// Connect to MongoDB (the server still boots if the database is unavailable
// so that health endpoints and OAuth can respond during development).
const MONGO_RETRY_MS = 5000;
let mongoRetryTimer = null;
let mongoConnecting = false;

async function connectMongo() {
  if (
    mongoConnecting ||
    mongoose.connection.readyState === 1 ||
    mongoose.connection.readyState === 2
  ) {
    return;
  }

  mongoConnecting = true;
  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error(
      `MongoDB connection failed (${err?.name || 'Error'}); retrying in ${MONGO_RETRY_MS / 1000}s`
    );
    if (!mongoRetryTimer) {
      mongoRetryTimer = setTimeout(() => {
        mongoRetryTimer = null;
        void connectMongo();
      }, MONGO_RETRY_MS);
      mongoRetryTimer.unref?.();
    }
  } finally {
    mongoConnecting = false;
  }
}

mongoose.connection.on('error', (err) => {
  console.error(`MongoDB connection error (${err?.name || 'Error'})`);
});

void connectMongo();

// MongoDB-backed session store (never the in-memory default). In production
// the app refuses to start if the store's database is unreachable; in
// development it boots anyway and sessions fail closed until the database
// recovers.
const sessionStore = createSessionStore();
if (env.NODE_ENV === 'production') {
  try {
    await assertSessionStoreReady();
  } catch {
    console.error(
      '[session] Session store database is unreachable at startup; refusing to start.'
    );
    process.exit(1);
  }
}

const app = express();

// Honour an explicit proxy configuration so secure cookies and client IPs work
// correctly behind a reverse proxy in production.
if (env.TRUST_PROXY !== false) {
  app.set('trust proxy', env.TRUST_PROXY);
}

// Middleware
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeRequest);
app.use(originCheck);

// Session support (required by passport.session()). Sessions are stored in
// MongoDB so they survive `node --watch` restarts.
app.use(createSessionMiddleware({ store: sessionStore }));

// Passport (GitHub OAuth)
app.use(passport.initialize());
app.use(passport.session());

// Health check
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'RepoReady API is running',
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/repositories', repositoryRoutes);
app.use('/api/interview', interviewRoutes);
app.use('/api/preparation', preparationRoutes);

// Fallbacks: 404 then error handler
app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(env.PORT, () => {
  console.log(`Server is running on port ${env.PORT}`);
});

server.on('error', (err) => {
  if (err?.code === 'EADDRINUSE') {
    console.error(
      `Port ${env.PORT} is already in use. Stop the other process or change PORT in .env.`
    );
    console.error(
      `Find the owner with: Get-NetTCPConnection -LocalPort ${env.PORT} -State Listen`
    );
    process.exit(1);
    return;
  }
  console.error(`HTTP server failed to start (${err?.name || 'Error'})`);
  process.exit(1);
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully...`);

  if (mongoRetryTimer) {
    clearTimeout(mongoRetryTimer);
    mongoRetryTimer = null;
  }

  releaseAllAnalysisLocks();

  const forceExit = setTimeout(() => {
    console.error('Graceful shutdown timed out; forcing exit.');
    process.exit(1);
  }, 10000);
  forceExit.unref?.();

  server.close(async (closeErr) => {
    if (closeErr) {
      console.error(`HTTP server close failed (${closeErr?.name || 'Error'})`);
    }
    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
      }
    } catch (mongoCloseErr) {
      console.error(`MongoDB close failed (${mongoCloseErr?.name || 'Error'})`);
    } finally {
      clearTimeout(forceExit);
      process.exit(closeErr ? 1 : 0);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export default app;
