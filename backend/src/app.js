import { env } from './config/env.js';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import session from 'express-session';
import mongoose from 'mongoose';
import passport from './config/passport.js';
import authRoutes from './routes/authRoutes.js';
import repositoryRoutes from './routes/repositoryRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import preparationRoutes from './routes/preparationRoutes.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { originCheck } from './middleware/originCheck.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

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

// Session support (required by passport.session())
app.use(
  session({
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: env.COOKIE_SAMESITE,
      secure: env.NODE_ENV === 'production',
      domain: env.COOKIE_DOMAIN,
      maxAge: 1000 * 60 * 60 * 24,
    },
  })
);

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

app.listen(env.PORT, () => {
  console.log(`Server is running on port ${env.PORT}`);
});

export default app;
