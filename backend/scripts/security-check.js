// Security regression checks for the RepoReady backend.
//
// Default (stubbed DB): no database connection is made. Database-backed
// behaviour is exercised with in-process stubs so the checks are safe to run
// against any config and never touch real data.
//
// Real DB mode: pass `--real-db` to run the same checks against a SEPARATE
// database derived from MONGODB_URI. The derived name always ends with
// `_security_test` and the script refuses to run unless the name contains
// "test". Test records are removed afterwards.
//
// Run with: npm run test:security
// Or:       node scripts/security-check.js --real-db
//
// This script never prints tokens, cookies, secrets, or connection strings.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const REAL_DB = process.argv.includes('--real-db');

// ── Isolate configuration BEFORE any app module reads process.env ──────────
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'security-check-session-secret-000000000000';
process.env.TOKEN_ENC_KEY = '11'.repeat(32); // test-only 32-byte key (64 hex chars)
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.GITHUB_CLIENT_ID = 'security-check-client-id';
process.env.GITHUB_CLIENT_SECRET = 'security-check-client-secret';
process.env.GITHUB_CALLBACK_URL = 'http://localhost:5002/api/auth/github/callback';
process.env.AI_DAILY_CAP = '2';
process.env.GEMINI_API_KEY = '';
process.env.GROQ_API_KEY = '';
process.env.OPENAI_API_KEY = '';
if (!REAL_DB) {
  // Force the "database unavailable" path; nothing connects in stub mode.
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/repoready_security_test';
}

function withTestDatabase(uri) {
  if (!uri) {
    throw new Error('--real-db requires MONGODB_URI to be configured');
  }
  const qIndex = uri.indexOf('?');
  const base = qIndex === -1 ? uri : uri.slice(0, qIndex);
  const query = qIndex === -1 ? '' : uri.slice(qIndex);
  const schemeEnd = base.indexOf('://');
  if (schemeEnd === -1) throw new Error('Invalid MONGODB_URI');
  const slashIndex = base.indexOf('/', schemeEnd + 3);
  if (slashIndex === -1) throw new Error('MONGODB_URI has no database path');
  const prefix = base.slice(0, slashIndex + 1);
  const dbName = base.slice(slashIndex + 1);
  const testDbName = `${dbName || 'repoready'}_security_test`;
  if (!/test/i.test(testDbName)) {
    throw new Error('Refusing to run: test database name must contain "test"');
  }
  return `${prefix}${testDbName}${query}`;
}

// ── Load modules after env is set ──────────────────────────────────────────
const express = (await import('express')).default;
const mongoose = (await import('mongoose')).default;

const { env } = await import('../src/config/env.js');
const { sanitizeRequest } = await import('../src/middleware/sanitize.js');
const { originCheck } = await import('../src/middleware/originCheck.js');
const { errorHandler, notFoundHandler } = await import('../src/middleware/errorHandler.js');
const { apiLimiter } = await import('../src/middleware/rateLimit.js');
const { consumeAiQuota } = await import('../src/middleware/aiQuota.js');
const repositoryRoutes = (await import('../src/routes/repositoryRoutes.js')).default;
const interviewRoutes = (await import('../src/routes/interviewRoutes.js')).default;
const preparationRoutes = (await import('../src/routes/preparationRoutes.js')).default;
const authRoutes = (await import('../src/routes/authRoutes.js')).default;
const Repository = (await import('../src/models/Repository.js')).default;
const ProjectAnalysis = (await import('../src/models/ProjectAnalysis.js')).default;
const User = (await import('../src/models/User.js')).default;
const { toPublicUser } = await import('../src/utils/publicUser.js');
const { encryptToken, decryptToken, isEncryptedToken } = await import('../src/utils/tokenCrypto.js');
const { requireOwnedRepository } = await import('../src/utils/ownership.js');
const { AppError } = await import('../src/utils/AppError.js');
const {
  analyzeRepository,
} = await import('../src/controllers/repositoryController.js');
const { AnalysisService } = await import('../src/services/analysisService.js');
const { GitHubService } = await import('../src/services/githubService.js');
const {
  isSensitiveFileName,
  shouldIncludeFile,
  shouldIncludeDir,
} = await import('../src/services/githubService.js');
const {
  analysisReportSchema,
  interviewQuestionsSchema,
  evaluationSchema,
  preparationPlanSchema,
} = await import('../src/services/ai/schemas.js');
const {
  acquireAnalysisLock,
  releaseAnalysisLock,
  releaseAllAnalysisLocks,
  getAnalysisLock,
  ANALYSIS_LOCK_TTL_MS,
} = await import('../src/utils/analysisLock.js');
const passport = (await import('passport')).default;
// Registers serializeUser/deserializeUser and the GitHub strategy on the
// passport singleton (the same instance the auth routes use).
await import('../src/config/passport.js');
const expressSession = (await import('express-session')).default;
const {
  createSessionStore,
  createSessionMiddleware,
  SESSION_COOKIE_NAME,
  FailClosedSessionStore,
} = await import('../src/middleware/session.js');
const { sanitizeReturnPath } = await import('../src/utils/returnPath.js');
const { githubLogin, githubCallback } = await import(
  '../src/controllers/authController.js'
);

// ── Shared helpers ─────────────────────────────────────────────────────────
const ORIGIN = 'http://localhost:5173';
const readyStateOriginal = mongoose.connection.readyState;

function setReadyState(state) {
  mongoose.connection._readyState = state;
}

function restoreReadyState() {
  mongoose.connection._readyState = readyStateOriginal;
}

function makeRes() {
  const res = {
    statusCode: 200,
    body: undefined,
    nextError: undefined,
  };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.body = payload;
    return res;
  };
  return res;
}

function makeReq({ userId, repoId, accessToken = 'test-access-token' } = {}) {
  return {
    user: userId
      ? { _id: new mongoose.Types.ObjectId(userId), id: userId, accessToken }
      : undefined,
    params: { id: String(repoId) },
    body: {},
    query: {},
    get: () => undefined,
  };
}

function buildTestApp() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(sanitizeRequest);
  app.use(originCheck);
  app.use((req, _res, next) => {
    const id = req.get('x-test-user-id');
    const token = req.get('x-test-token');
    if (id && /^[a-f0-9]{24}$/i.test(id)) {
      req.user = {
        _id: new mongoose.Types.ObjectId(id),
        id,
        accessToken: token || 'test-access-token',
      };
    }
    next();
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/repositories', repositoryRoutes);
  app.use('/api/interview', interviewRoutes);
  app.use('/api/preparation', preparationRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

function startServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

function stopServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

async function request(baseUrl, path, options = {}) {
  const { method = 'GET', userId, token, body, origin, rawBody } = options;
  const headers = {};
  if (userId) headers['x-test-user-id'] = userId;
  if (token) headers['x-test-token'] = token;
  if (origin) headers.origin = origin;
  if (body !== undefined || rawBody !== undefined) {
    headers['content-type'] = 'application/json';
  }
  const payload =
    rawBody !== undefined
      ? rawBody
      : body !== undefined
        ? JSON.stringify(body)
        : undefined;

  const res = await fetch(baseUrl + path, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, text, json };
}

let serverHandle = null;
let baseUrl = null;

// ── Session test helpers ────────────────────────────────────────────────────
// Durable test double for the session store: shared between "app instances"
// to simulate a restart. This is an injected store, not express-session's
// in-memory default, which the session tests explicitly forbid as a fallback.
class SharedSessionStore extends expressSession.Store {
  constructor() {
    super();
    this.sessions = new Map();
  }

  get(sid, cb) {
    setImmediate(() => {
      const value = this.sessions.get(sid);
      cb(null, value ? JSON.parse(JSON.stringify(value)) : null);
    });
  }

  set(sid, sess, cb) {
    this.sessions.set(sid, JSON.parse(JSON.stringify(sess)));
    setImmediate(() => cb(null));
  }

  destroy(sid, cb) {
    this.sessions.delete(sid);
    setImmediate(() => cb(null));
  }

  touch(_sid, _sess, cb) {
    setImmediate(() => cb(null));
  }
}

function buildSessionApp({ store, userId }) {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(sanitizeRequest);
  app.use(originCheck);
  app.use(createSessionMiddleware({ store }));
  app.use(passport.initialize());
  app.use(passport.session());

  // Test-only routes: establish a pre-login session and perform a login
  // without going through GitHub (the OAuth state tests use the real route).
  app.post('/test/session/prime', (req, res) => {
    req.session.prime = 'yes';
    res.json({ ok: true });
  });
  app.post('/test/session/login', (req, res, next) => {
    req.login({ _id: userId }, (err) => (err ? next(err) : res.json({ ok: true })));
  });

  app.use('/api/auth', authRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

async function sessionRequest(base, path, { method = 'GET', cookie, origin, body } = {}) {
  const headers = {};
  if (cookie) headers.cookie = `${SESSION_COOKIE_NAME}=${cookie}`;
  if (origin) headers.origin = origin;
  if (body !== undefined || method === 'POST') {
    headers['content-type'] = 'application/json';
  }
  const res = await fetch(base + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return {
    status: res.status,
    location: res.headers.get('location'),
    setCookies: res.headers.getSetCookie(),
    text,
    json,
  };
}

function sessionCookieFrom(setCookies) {
  const raw = (setCookies || []).find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!raw) return null;
  return raw.split(';')[0].slice(SESSION_COOKIE_NAME.length + 1);
}

function sidFromCookie(cookieValue) {
  const decoded = decodeURIComponent(cookieValue);
  return decoded.startsWith('s:') ? decoded.slice(2).split('.')[0] : decoded;
}

function storedSession(store, cookieValue) {
  return new Promise((resolve) => {
    store.get(sidFromCookie(cookieValue), (err, sess) => {
      resolve(err ? null : sess ?? null);
    });
  });
}

function stubUserLookup() {
  const realFindById = User.findById;
  User.findById = async (id) => ({
    toObject: () => ({
      _id: id,
      username: 'session_security_check',
      accessToken: encryptToken('security-check-session-token'),
      refreshToken: undefined,
    }),
  });
  return () => {
    User.findById = realFindById;
  };
}

// Builds a session-enabled app + server. Stub mode uses the shared store
// double and a stubbed user lookup; real-DB mode uses a real connect-mongo
// store on the separate *_security_test database.
async function withSessionHarness(fn) {
  const store = REAL_DB ? createSessionStore({ timeoutMs: 5000 }) : new SharedSessionStore();
  const userId = REAL_DB ? String(realUserA._id) : new mongoose.Types.ObjectId().toString();
  const app = buildSessionApp({ store, userId });
  const handle = await startServer(app);
  const restoreUser = REAL_DB ? null : stubUserLookup();
  if (!REAL_DB) setReadyState(1);
  try {
    await fn({ base: handle.baseUrl, store, userId });
  } finally {    restoreUser?.();
    if (!REAL_DB) restoreReadyState();
    await stopServer(handle.server);
  }
}

// Real-DB fixture state
let realUserA = null;
let realUserB = null;
let realRepo = null;
let realTestUri = null;

before(async () => {
  if (REAL_DB) {
    realTestUri = withTestDatabase(env.MONGODB_URI);
    await mongoose.connect(realTestUri, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
    });

    const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    realUserA = await User.create({
      githubId: Number(`9${suffix}`.slice(0, 12)),
      username: `sec_test_a_${suffix}`,
      email: `sec_test_a_${suffix}@example.test`,
      avatar: 'https://example.test/avatar.png',
      accessToken: encryptToken('security-check-integration-token'),
    });
    realUserB = await User.create({
      githubId: Number(`8${suffix}`.slice(0, 12)),
      username: `sec_test_b_${suffix}`,
      email: `sec_test_b_${suffix}@example.test`,
      avatar: 'https://example.test/avatar.png',
      accessToken: encryptToken('security-check-integration-token'),
    });
    realRepo = await Repository.create({
      userId: realUserA._id,
      githubRepoId: Number(`7${suffix}`.slice(0, 12)),
      name: 'security-test-repo',
      fullName: `sec-test/security-test-repo-${suffix}`,
      description: 'security check fixture',
      language: 'JavaScript',
      stars: 0,
      visibility: 'public',
      updatedAt: new Date(),
      createdAt: new Date(),
      cachedAt: new Date(),
    });
  }

  const app = buildTestApp();
  serverHandle = await startServer(app);
  baseUrl = serverHandle.baseUrl;
});

after(async () => {
  releaseAllAnalysisLocks();

  if (realUserA || realUserB) {
    const ids = [realUserA?._id, realUserB?._id].filter(Boolean);
    try {
      if (realRepo) {
        await ProjectAnalysis.deleteMany({ repositoryId: realRepo._id });
        await Repository.deleteOne({ _id: realRepo._id });
      }
      await User.deleteMany({ _id: { $in: ids } });
    } catch {
      // best-effort cleanup
    }
  }

  if (serverHandle) await stopServer(serverHandle.server);

  if (REAL_DB) {
    try {
      await mongoose.connection.db.dropCollection('sessions');
    } catch {
      // collection may not exist; best-effort cleanup
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  } else {
    // Only stubbed mode fakes readyState; undo it there. Restoring in
    // real-DB mode would zero the state while still connected and skip
    // the disconnect above, leaving the process hanging.
    restoreReadyState();
  }
});

// ── 1. Authentication: protected routes return 401 ─────────────────────────
test('401 on protected routes without a session', async () => {
  const repo = '000000000000000000000001';
  const cases = [
    await request(baseUrl, '/api/repositories'),
    await request(baseUrl, `/api/repositories/${repo}/analysis`),
    await request(baseUrl, `/api/preparation/${repo}/plan`),
  ];
  for (const res of cases) {
    assert.equal(res.status, 401, `expected 401, got ${res.status}`);
    assert.equal(res.json?.error, 'Unauthorized');
  }

  const post = await request(baseUrl, `/api/interview/${repo}/questions`, {
    method: 'POST',
    origin: ORIGIN,
    body: {},
  });
  assert.equal(post.status, 401);
});

// ── 2. Cross-user access control ───────────────────────────────────────────
test(
  'cross-user repository access returns 404 (stubbed)',
  { skip: REAL_DB },
  async () => {
    setReadyState(1);
    const realFindOne = Repository.findOne;
    const userB = new mongoose.Types.ObjectId().toString();
    const repoId = new mongoose.Types.ObjectId().toString();
    let capturedQuery = null;
    Repository.findOne = async (query) => {
      capturedQuery = query;
      return null;
    };
    try {
      const res = await request(baseUrl, `/api/repositories/${repoId}/analysis`, {
        userId: userB,
      });
      assert.equal(res.status, 404);
      assert.equal(res.json?.error, 'Repository not found or access denied');
      const { requireOwnedRepository: requireOwned } = await import(
        '../src/utils/ownership.js'
      );
      await assert.rejects(
        () => requireOwned({ _id: userB }, repoId),
        (err) => err instanceof AppError && err.statusCode === 404
      );
      assert.ok(capturedQuery, 'ownership query was not executed');
      assert.ok(capturedQuery.userId, 'ownership query must scope by userId');
    } finally {
      Repository.findOne = realFindOne;
      restoreReadyState();
    }
  }
);

test('cross-user repository access returns 404 (real DB)', { skip: !REAL_DB }, async () => {
  const res = await request(baseUrl, `/api/repositories/${realRepo._id}/analysis`, {
    userId: String(realUserB._id),
  });
  assert.equal(res.status, 404);
  assert.equal(res.json?.error, 'Repository not found or access denied');
});

// ── 3. NoSQL operator payloads are stripped / rejected ────────────────────
test('NoSQL operator payloads are sanitized', () => {
  const req = {
    body: JSON.parse(
      '{"$where":"1","a.b":2,"__proto__":{"polluted":true},"nested":{"$ne":null,"name":"ok"},"keep":"yes"}'
    ),
    query: JSON.parse('{"$gt":""}'),
    params: JSON.parse('{"$set":{"x":1}}'),
  };
  sanitizeRequest(req, {}, () => {});
  assert.deepEqual(Object.keys(req.body).sort(), ['keep', 'nested']);
  assert.deepEqual(req.body.nested, { name: 'ok' });
  assert.deepEqual(req.query, {});
  assert.deepEqual(req.params, {});
  assert.equal({}.polluted, undefined, 'prototype pollution leaked');
});

test('NoSQL operator payloads are rejected at the route boundary', async () => {
  const repo = new mongoose.Types.ObjectId().toString();
  const user = new mongoose.Types.ObjectId().toString();
  const inject = await request(baseUrl, `/api/interview/${repo}/questions`, {
    method: 'POST',
    userId: user,
    origin: ORIGIN,
    body: { count: { $gt: 1 } },
  });
  assert.equal(inject.status, 400);

  const strict = await request(baseUrl, `/api/interview/${repo}/questions`, {
    method: 'POST',
    userId: user,
    origin: ORIGIN,
    body: { count: 5, unexpected: 'nope' },
  });
  assert.equal(strict.status, 400);
});

// ── 4. Request body size limit (413) ───────────────────────────────────────
test('oversized JSON bodies return 413', async () => {
  const repo = new mongoose.Types.ObjectId().toString();
  const user = new mongoose.Types.ObjectId().toString();
  const res = await request(baseUrl, `/api/interview/${repo}/questions`, {
    method: 'POST',
    userId: user,
    origin: ORIGIN,
    rawBody: JSON.stringify({ answer: 'x'.repeat(200 * 1024) }),
  });
  assert.equal(res.status, 413);
  assert.equal(res.json?.error, 'Request body is too large');
});

// ── 5. Rate limiting (429) ─────────────────────────────────────────────────
test('API rate limiter returns 429 after the limit', async () => {
  const app = express();
  app.use('/api', apiLimiter);
  app.get('/api/limit-probe', (_req, res) => res.json({ ok: true }));
  const handle = await startServer(app);
  try {
    let lastStatus = 0;
    for (let i = 0; i < 305; i += 1) {
      const res = await fetch(`${handle.baseUrl}/api/limit-probe`);
      lastStatus = res.status;
      if (lastStatus === 429) break;
    }
    assert.equal(lastStatus, 429, 'expected the limiter to reject after 300 requests');
  } finally {
    await stopServer(handle.server);
  }
});

// ── 6. No tokens in responses ──────────────────────────────────────────────
test('public user serializer never exposes tokens', () => {
  const secret = 'gho_security_check_token_value';
  const user = {
    _id: new mongoose.Types.ObjectId(),
    githubId: 1,
    username: 'sec-test',
    email: 'sec-test@example.test',
    avatar: 'https://example.test/a.png',
    accessToken: secret,
    refreshToken: secret,
  };
  const publicUser = toPublicUser(user);
  const serialized = JSON.stringify(publicUser);
  assert.equal(serialized.includes(secret), false);
  assert.equal('accessToken' in publicUser, false);
  assert.equal('refreshToken' in publicUser, false);
});

test('GET /api/auth/me response contains no token', async () => {
  const secret = 'gho_security_check_header_token';
  const userId = new mongoose.Types.ObjectId().toString();
  const res = await request(baseUrl, '/api/auth/me', { userId, token: secret });
  assert.equal(res.status, 200);
  assert.equal(res.text.includes(secret), false);
  assert.equal('accessToken' in (res.json?.user || {}), false);
  assert.equal('refreshToken' in (res.json?.user || {}), false);
});

// ── 7. Repository file-filter bypass cases ─────────────────────────────────
test('sensitive files and directories are filtered out', () => {
  const excludedFiles = [
    '.env',
    '.env.local',
    '.env.production',
    '.env.test',
    'secrets.json',
    'secrets.yml',
    'credentials.json',
    'id_rsa',
    'deploy.pem',
    'service-account-prod.json',
    'package-lock.json',
    'app.map',
    'bundle.min.js',
    '.npmrc',
  ];
  for (const name of excludedFiles) {
    assert.equal(shouldIncludeFile(name, 10), false, `${name} should be excluded`);
  }

  const includedFiles = [
    '.env.example',
    '.env.template',
    'src/app.js',
    'README.md',
    'Dockerfile',
    'package.json',
  ];
  for (const name of includedFiles) {
    assert.equal(shouldIncludeFile(name, 10), true, `${name} should be included`);
  }

  assert.equal(shouldIncludeFile('huge.js', 600 * 1024), false, 'oversized file excluded');

  for (const dir of ['node_modules', '.git', '.aws', '.ssh', '.kube', '.docker', '.gnupg']) {
    assert.equal(shouldIncludeDir(dir), false, `${dir} should be excluded`);
  }
  assert.equal(shouldIncludeDir('src'), true);

  assert.equal(isSensitiveFileName('.env'), true);
  assert.equal(isSensitiveFileName('.env.example'), false);
  assert.equal(isSensitiveFileName('id_ed25519'), true);
  assert.equal(isSensitiveFileName('id_ed25519.pub'), true);
});

// ── 8. AI output schema rejection ──────────────────────────────────────────
test('AI output schemas reject malformed payloads', () => {
  assert.equal(analysisReportSchema.safeParse({ readinessScore: 150 }).success, false);
  assert.equal(analysisReportSchema.safeParse({ readinessScore: 'not-a-number' }).success, false);
  assert.equal(
    analysisReportSchema.safeParse({ techStack: 'React' }).success,
    false
  );
  assert.equal(interviewQuestionsSchema.safeParse({ question: 'x' }).success, false);
  assert.equal(
    interviewQuestionsSchema.safeParse([{ category: 'x' }]).success,
    false
  );
  assert.equal(
    evaluationSchema.safeParse({ score: 'abc', feedback: 'x' }).success,
    false
  );
  assert.equal(preparationPlanSchema.safeParse({ mustKnow: 'nope' }).success, false);

  assert.equal(analysisReportSchema.safeParse({ readinessScore: 75 }).success, true);
});

// ── 9. Analysis lock release paths + TTL ───────────────────────────────────
test('analysis lock: acquire, conflict, release, timeout TTL', () => {
  releaseAllAnalysisLocks();
  const user = 'lock-user-1';
  const t0 = 1_000_000;

  const first = acquireAnalysisLock(user, 'repo-1', t0);
  assert.equal(first.acquired, true);
  assert.equal(getAnalysisLock(user, t0 + 1)?.repositoryId, 'repo-1');

  const conflict = acquireAnalysisLock(user, 'repo-2', t0 + 1000);
  assert.equal(conflict.acquired, false);
  assert.equal(conflict.repositoryId, 'repo-1');

  releaseAnalysisLock(user, first.entry);
  assert.equal(getAnalysisLock(user, t0 + 2000), null);
  assert.equal(acquireAnalysisLock(user, 'repo-2', t0 + 2000).acquired, true);

  releaseAllAnalysisLocks();

  // Expired lock is treated as free (timeout path) once the TTL passes.
  const stale = acquireAnalysisLock(user, 'repo-3', t0);
  assert.equal(stale.acquired, true);
  const afterTtl = acquireAnalysisLock(user, 'repo-4', t0 + ANALYSIS_LOCK_TTL_MS + 1);
  assert.equal(afterTtl.acquired, true);
  assert.equal(getAnalysisLock(user, t0 + ANALYSIS_LOCK_TTL_MS + 2)?.repositoryId, 'repo-4');
  releaseAllAnalysisLocks();
});

test('analysis lock: released on controller success and error paths', { skip: REAL_DB }, async () => {
  releaseAllAnalysisLocks();
  setReadyState(0);

  const realGetRepository = GitHubService.getRepository;
  const realAnalyze = AnalysisService.analyzeRepository;
  GitHubService.getRepository = async () => ({ fullName: 'owner/repo', name: 'repo' });

  const successResult = {
    technologies: [{ name: 'JavaScript' }],
    dependencies: [],
    architecture: { description: 'test architecture' },
    dataFlows: [],
    knowledgeMap: {},
    risks: [],
    knowledgeGaps: [],
    importantFiles: [],
    attackPoints: [],
    readinessScore: 10,
    aiReport: null,
    metadata: {},
  };

  try {
    // Success path
    AnalysisService.analyzeRepository = async () => successResult;
    const userId = new mongoose.Types.ObjectId().toString();
    const successRes = makeRes();
    await analyzeRepository(
      makeReq({ userId, repoId: '123456789' }),
      successRes,
      (err) => {
        successRes.nextError = err;
      }
    );
    assert.equal(successRes.statusCode, 200);
    assert.equal(getAnalysisLock(userId), null, 'lock not released after success');

    // Error path
    AnalysisService.analyzeRepository = async () => {
      throw new Error('analysis exploded');
    };
    const errorRes = makeRes();
    await analyzeRepository(
      makeReq({ userId, repoId: '123456789' }),
      errorRes,
      (err) => {
        errorRes.nextError = err;
      }
    );
    assert.equal(errorRes.statusCode, 500);
    assert.equal(errorRes.body?.error?.includes('stack'), false);
    assert.equal(getAnalysisLock(userId), null, 'lock not released after error');

    // Abort path (client abort surfaces as a rejected analysis promise)
    AnalysisService.analyzeRepository = async () => {
      const abort = new Error('aborted');
      abort.name = 'AbortError';
      throw abort;
    };
    const abortRes = makeRes();
    await analyzeRepository(
      makeReq({ userId, repoId: '123456789' }),
      abortRes,
      (err) => {
        abortRes.nextError = err;
      }
    );
    assert.equal(getAnalysisLock(userId), null, 'lock not released after abort');

    // Conflict while in flight, then release on completion
    let finish;
    AnalysisService.analyzeRepository = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    const firstRes = makeRes();
    const firstCall = analyzeRepository(
      makeReq({ userId, repoId: '123456789' }),
      firstRes,
      () => {}
    );
    await new Promise((resolve) => setImmediate(resolve));
    const conflictRes = makeRes();
    await analyzeRepository(
      makeReq({ userId, repoId: '987654321' }),
      conflictRes,
      () => {}
    );
    assert.equal(conflictRes.statusCode, 409);
    assert.equal(conflictRes.body?.code, 'ANALYSIS_IN_PROGRESS');
    finish(successResult);
    await firstCall;
    assert.equal(getAnalysisLock(userId), null, 'lock not released after conflict run');
  } finally {
    GitHubService.getRepository = realGetRepository;
    AnalysisService.analyzeRepository = realAnalyze;
    restoreReadyState();
    releaseAllAnalysisLocks();
  }
});

// ── 10. GET analysis never 503 for an owned repo with no analysis ──────────
test('GET analysis returns not_analyzed, never 503 (stubbed)', { skip: REAL_DB }, async () => {
  setReadyState(1);
  const realFindOne = Repository.findOne;
  const realAnalysisFindOne = ProjectAnalysis.findOne;
  const userId = new mongoose.Types.ObjectId().toString();
  const repoId = new mongoose.Types.ObjectId();
  Repository.findOne = async () => ({
    _id: repoId,
    name: 'repo',
    fullName: 'owner/repo',
  });
  ProjectAnalysis.findOne = () => ({ sort: async () => null });
  try {
    const res = await request(baseUrl, `/api/repositories/${repoId}/analysis`, {
      userId,
    });
    assert.notEqual(res.status, 503, 'GET analysis must not return 503 for an owned repo');
    assert.equal(res.status, 200);
    assert.equal(res.json?.status, 'not_analyzed');
    assert.equal(res.json?.analysis, null);
  } finally {
    Repository.findOne = realFindOne;
    ProjectAnalysis.findOne = realAnalysisFindOne;
    restoreReadyState();
  }
});

test('GET analysis returns not_analyzed, never 503 (real DB)', { skip: !REAL_DB }, async () => {
  const res = await request(baseUrl, `/api/repositories/${realRepo._id}/analysis`, {
    userId: String(realUserA._id),
  });
  assert.notEqual(res.status, 503);
  assert.equal(res.status, 200);
  assert.equal(res.json?.status, 'not_analyzed');
  assert.equal(res.json?.analysis, null);
});

test('stuck processing analysis older than 15 minutes is reported as failed (real DB)', { skip: !REAL_DB }, async () => {
  const old = new Date(Date.now() - 16 * 60 * 1000);
  const stale = await ProjectAnalysis.create({
    userId: realUserA._id,
    repositoryId: realRepo._id,
    analysisStatus: 'processing',
  });
  await ProjectAnalysis.collection.updateOne(
    { _id: stale._id },
    { $set: { createdAt: old, updatedAt: old } }
  );
  try {
    const res = await request(baseUrl, `/api/repositories/${realRepo._id}/analysis`, {
      userId: String(realUserA._id),
    });
    assert.equal(res.status, 200);
    assert.equal(res.json?.status, 'failed');
    const stored = await ProjectAnalysis.findById(stale._id).lean();
    assert.equal(stored.analysisStatus, 'failed');
  } finally {
    await ProjectAnalysis.deleteOne({ _id: stale._id });
  }
});

// ── 11. Quota store unavailable behaviour ──────────────────────────────────
test('AI quota middleware does not 503 when the store is down', { skip: REAL_DB }, async () => {
  setReadyState(0);
  try {
    await consumeAiQuota({ _id: new mongoose.Types.ObjectId() });
  } finally {
    restoreReadyState();
  }
});

test('AI route returns 503 only when its database dependency is down', { skip: REAL_DB }, async () => {
  setReadyState(0);
  const repo = new mongoose.Types.ObjectId().toString();
  const user = new mongoose.Types.ObjectId().toString();
  try {
    const res = await request(baseUrl, `/api/interview/${repo}/questions`, {
      method: 'POST',
      userId: user,
      origin: ORIGIN,
      body: {},
    });
    assert.equal(res.status, 503);
    assert.match(res.json?.error || '', /Database connection required/i);
  } finally {
    restoreReadyState();
  }
});

// ── 12. Token encryption round trip ────────────────────────────────────────
test('token encryption round trip (AES-256-GCM)', () => {
  const plaintext = 'gho_security_check_round_trip_token';
  const ciphertext = encryptToken(plaintext);
  assert.equal(isEncryptedToken(ciphertext), true);
  assert.notEqual(ciphertext, plaintext);
  assert.equal(decryptToken(ciphertext), plaintext);

  assert.equal(encryptToken(''), '');
  assert.equal(decryptToken('plain-legacy-token'), 'plain-legacy-token');

  const tampered = ciphertext.slice(0, -2) + (ciphertext.slice(-2) === 'AA' ? 'BB' : 'AA');
  assert.throws(() => decryptToken(tampered));
});

// ── 13. Sessions: persistence, fixation, logout, outage, OAuth state ───────

test('session persists across a simulated app restart', async () => {
  await withSessionHarness(async ({ base, store, userId }) => {
    const login = await sessionRequest(base, '/test/session/login', {
      method: 'POST',
      origin: ORIGIN,
      body: {},
    });
    assert.equal(login.status, 200);
    const cookie = sessionCookieFrom(login.setCookies);
    assert.ok(cookie, 'login must set a session cookie');

    // Simulated restart: a second app instance. In real-DB mode it gets a
    // fresh store instance so persistence can only come from the database.
    const store2 = REAL_DB ? createSessionStore({ timeoutMs: 5000 }) : store;
    const handle2 = await startServer(buildSessionApp({ store: store2, userId }));
    try {
      const me = await sessionRequest(handle2.baseUrl, '/api/auth/me', { cookie });
      assert.equal(me.status, 200, 'session must survive an app restart');
      assert.equal(me.json?.user?.id, userId);
    } finally {
      await stopServer(handle2.server);
    }
  });
});

test('logout invalidates the stored session; the old cookie returns 401', async () => {
  await withSessionHarness(async ({ base, store }) => {
    const login = await sessionRequest(base, '/test/session/login', {
      method: 'POST',
      origin: ORIGIN,
      body: {},
    });
    const cookie = sessionCookieFrom(login.setCookies);
    assert.ok(cookie);

    const out = await sessionRequest(base, '/api/auth/logout', {
      method: 'POST',
      cookie,
      origin: ORIGIN,
      body: {},
    });
    assert.equal(out.status, 200);
    assert.equal(out.json?.success, true);
    const cleared = (out.setCookies || []).some((c) =>
      c.startsWith(`${SESSION_COOKIE_NAME}=;`)
    );
    assert.equal(cleared, true, 'logout must clear the session cookie');
    assert.equal(await storedSession(store, cookie), null, 'session must be destroyed in the store');

    const me = await sessionRequest(base, '/api/auth/me', { cookie });
    assert.equal(me.status, 401, 'the old cookie must no longer authenticate');
  });
});

test('wrong or forged session cookie returns 401', async () => {
  await withSessionHarness(async ({ base }) => {
    const forged = `s%3A${'a'.repeat(32)}.forgedsignaturevalue`;
    const unknown = `s%3A${'b'.repeat(32)}.forgedsignaturevalue`;
    const withForged = await sessionRequest(base, '/api/auth/me', { cookie: forged });
    const withUnknown = await sessionRequest(base, '/api/auth/me', { cookie: unknown });
    const withNone = await sessionRequest(base, '/api/auth/me');
    assert.equal(withForged.status, 401);
    assert.equal(withUnknown.status, 401);
    assert.equal(withNone.status, 401);
  });
});

test('store outage returns 401 and never falls back to memory sessions', async () => {
  const store = createSessionStore({
    clientPromise: new Promise(() => {}), // never resolves = outage
    timeoutMs: 250,
  });
  assert.ok(store instanceof FailClosedSessionStore, 'must use the fail-closed store');
  const userId = new mongoose.Types.ObjectId().toString();
  const handle = await startServer(buildSessionApp({ store, userId }));
  const restoreUser = REAL_DB ? null : stubUserLookup();
  if (!REAL_DB) setReadyState(1);
  try {
    const login = await sessionRequest(handle.baseUrl, '/test/session/login', {
      method: 'POST',
      origin: ORIGIN,
      body: {},
    });
    assert.equal(login.status, 200, 'the request must complete during an outage');
    const cookie = sessionCookieFrom(login.setCookies);
    assert.ok(cookie);

    const me = await sessionRequest(handle.baseUrl, '/api/auth/me', { cookie });
    assert.equal(
      me.status,
      401,
      'an outage must fail closed (401), never grant a session from memory'
    );
    const meNoCookie = await sessionRequest(handle.baseUrl, '/api/auth/me');
    assert.equal(meNoCookie.status, 401);
  } finally {
    restoreUser?.();
    if (!REAL_DB) restoreReadyState();
    await stopServer(handle.server);
  }
});

test('login regenerates the session id (session fixation defence)', async () => {
  await withSessionHarness(async ({ base, store, userId }) => {
    const prime = await sessionRequest(base, '/test/session/prime', {
      method: 'POST',
      origin: ORIGIN,
      body: {},
    });
    assert.equal(prime.status, 200);
    const preCookie = sessionCookieFrom(prime.setCookies);
    assert.ok(preCookie);
    assert.ok(await storedSession(store, preCookie), 'pre-login session must exist');

    const login = await sessionRequest(base, '/test/session/login', {
      method: 'POST',
      cookie: preCookie,
      origin: ORIGIN,
      body: {},
    });
    assert.equal(login.status, 200);
    const postCookie = sessionCookieFrom(login.setCookies);
    assert.ok(postCookie, 'login must set the new session cookie');
    assert.notEqual(postCookie, preCookie, 'session id must change on login');
    assert.equal(
      await storedSession(store, preCookie),
      null,
      'the pre-login session must be destroyed'
    );

    const meNew = await sessionRequest(base, '/api/auth/me', { cookie: postCookie });
    assert.equal(meNew.status, 200);
    assert.equal(meNew.json?.user?.id, userId);
    const meOld = await sessionRequest(base, '/api/auth/me', { cookie: preCookie });
    assert.equal(meOld.status, 401, 'the old session id must no longer authenticate');
  });
});

test('OAuth callback with missing or wrong state is rejected', async () => {
  await withSessionHarness(async ({ base, store }) => {
    const start = await sessionRequest(base, '/api/auth/github/login');
    assert.equal(start.status, 302, 'oauth start must redirect to GitHub');
    const cookie = sessionCookieFrom(start.setCookies);
    assert.ok(cookie, 'oauth start must create a session');

    const sess = await storedSession(store, cookie);
    assert.ok(sess, 'the oauth state must be stored in the session');
    const stateKey = Object.keys(sess).find((k) => k.startsWith('oauth2:'));
    assert.ok(stateKey, 'state must live under the oauth2 session key');

    const wrong = await sessionRequest(
      base,
      '/api/auth/github/callback?code=x&state=definitely-not-the-real-state',
      { cookie }
    );
    assert.equal(wrong.status, 302);
    assert.match(wrong.location || '', /\/login\?error=state$/);

    const missing = await sessionRequest(base, '/api/auth/github/callback?code=x', {
      cookie,
    });
    assert.equal(missing.status, 302);
    assert.match(missing.location || '', /\/login\?error=session$/);

    const me = await sessionRequest(base, '/api/auth/me', { cookie });
    assert.equal(me.status, 401, 'a rejected callback must not establish a session');
  });
});

test('stored session contains only the session id and user id, never a token', async () => {
  await withSessionHarness(async ({ base, store, userId }) => {
    const login = await sessionRequest(base, '/test/session/login', {
      method: 'POST',
      origin: ORIGIN,
      body: {},
    });
    const cookie = sessionCookieFrom(login.setCookies);
    assert.ok(cookie);
    const sess = await storedSession(store, cookie);
    assert.ok(sess, 'session must be stored');
    const serialized = JSON.stringify(sess);
    assert.equal(serialized.includes('accessToken'), false);
    assert.equal(serialized.includes('security-check-integration-token'), false);
    assert.equal(serialized.includes('security-check-session-token'), false);
    assert.equal(serialized.includes('gho_'), false);
    assert.equal(sess.passport?.user, userId, 'session must hold the user id');
    // Allowed: the session cookie, passport's user id, and connect-mongo's
    // own lazy-update timestamp (touchAfter) — nothing else may be stored.
    const allowedKeys = ['cookie', 'lastModified', 'passport'];
    for (const key of Object.keys(sess)) {
      assert.ok(allowedKeys.includes(key), `unexpected session key: ${key}`);
    }
    assert.ok(sess.cookie, 'session must keep its cookie settings');
    assert.ok(sess.passport, 'session must keep the passport user id');
  });
});

test('post-login return path validation rejects absolute and script URLs', () => {
  assert.equal(sanitizeReturnPath('/dashboard'), '/dashboard');
  assert.equal(
    sanitizeReturnPath('/repository/abc/xray?tab=1'),
    '/repository/abc/xray?tab=1'
  );
  const malicious = [
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '\\\\evil.com',
    'javascript:alert(1)',
    '/path\nwith-newline',
    'dashboard',
    '',
    null,
    undefined,
    42,
    '/'.repeat(600),
  ];
  for (const bad of malicious) {
    assert.equal(sanitizeReturnPath(bad), null, `must reject ${String(bad).slice(0, 40)}`);
  }
});

test('login stores only a sanitized return path; callback redirects only to it', () => {
  const realAuthenticate = passport.authenticate;
  const FRONTEND = env.FRONTEND_URL.replace(/\/+$/, '');
  try {
    // githubLogin: a forged `from` must not be stored.
    passport.authenticate = () => (req, res) => res.status(200).json({ ok: true });
    const loginReq = { query: { from: 'https://evil.com' }, session: {} };
    githubLogin(loginReq, { status: () => ({ json: () => {} }) });
    assert.equal(loginReq.session.returnTo, undefined);

    loginReq.query.from = '/repository/abc/xray';
    githubLogin(loginReq, { status: () => ({ json: () => {} }) });
    assert.equal(loginReq.session.returnTo, '/repository/abc/xray');

    // githubCallback: success redirects to the validated path only.
    passport.authenticate = (_name, cb) => (req, res, next) =>
      cb(null, { _id: 'user-1' }, next);
    const makeRedirectRes = () => ({
      redirectedTo: null,
      redirect(url) {
        this.redirectedTo = url;
      },
    });

    const okReq = {
      session: { returnTo: '/repository/abc/xray' },
      login: (_user, cb) => cb(null),
    };
    const okRes = makeRedirectRes();
    githubCallback(okReq, okRes, (err) => {
      throw err || new Error('unexpected next()');
    });
    assert.equal(okRes.redirectedTo, `${FRONTEND}/repository/abc/xray`);

    const forgedReq = {
      session: { returnTo: 'https://evil.com' },
      login: (_user, cb) => cb(null),
    };
    const forgedRes = makeRedirectRes();
    githubCallback(forgedReq, forgedRes, () => {});
    assert.equal(forgedRes.redirectedTo, `${FRONTEND}/dashboard`);

    const noReturnReq = { session: {}, login: (_user, cb) => cb(null) };
    const noReturnRes = makeRedirectRes();
    githubCallback(noReturnReq, noReturnRes, () => {});
    assert.equal(noReturnRes.redirectedTo, `${FRONTEND}/dashboard`);

    // Failure path: fixed login error codes, never raw provider details.
    passport.authenticate = (_name, cb) => (req, res, next) =>
      cb(null, null, { message: 'Invalid authorization request state.' });
    const stateRes = makeRedirectRes();
    githubCallback({ session: {} }, stateRes, () => {});
    assert.equal(stateRes.redirectedTo, `${FRONTEND}/login?error=state`);

    passport.authenticate = (_name, cb) => (req, res, next) =>
      cb(null, null, { message: 'Unable to verify authorization request state.' });
    const missingStateRes = makeRedirectRes();
    githubCallback({ session: {} }, missingStateRes, () => {});
    assert.equal(missingStateRes.redirectedTo, `${FRONTEND}/login?error=session`);

    passport.authenticate = (_name, cb) => (req, res, next) =>
      cb(null, null, { message: 'User denied access' });
    const deniedRes = makeRedirectRes();
    githubCallback({ query: { error: 'access_denied' }, session: {} }, deniedRes, () => {});
    assert.equal(deniedRes.redirectedTo, `${FRONTEND}/login?error=denied`);

    passport.authenticate = (_name, cb) => (req, res, next) => cb(null, null, next);
    const failRes = makeRedirectRes();
    githubCallback({ session: {} }, failRes, () => {});
    assert.equal(failRes.redirectedTo, `${FRONTEND}/login?error=github`);

    const authError = Object.assign(new Error('secret provider detail'), {
      name: 'AuthorizationError',
    });
    passport.authenticate = (_name, cb) => (req, res, next) => cb(authError, undefined, next);
    const authErrRes = makeRedirectRes();
    githubCallback(
      { session: {}, log: { error: () => {} } },
      authErrRes,
      () => {
        throw new Error('unexpected next()');
      }
    );
    assert.equal(authErrRes.redirectedTo, `${FRONTEND}/login?error=github`);

    const serverError = Object.assign(new Error('db connection secret'), {
      name: 'MongooseError',
      authReason: 'user_save',
    });
    passport.authenticate = (_name, cb) => (req, res, next) => cb(serverError, undefined, next);
    const serverErrRes = makeRedirectRes();
    githubCallback(
      { session: {}, log: { error: () => {} } },
      serverErrRes,
      () => {
        throw new Error('unexpected next()');
      }
    );
    assert.equal(serverErrRes.redirectedTo, `${FRONTEND}/login?error=server`);
  } finally {
    passport.authenticate = realAuthenticate;
  }
});

test('CORS supports multiple origins with credentials and preflight, never wildcard', async () => {
  const cors = (await import('cors')).default;
  const allowed = new Set(['https://repoready-beryl.vercel.app', 'http://localhost:5173']);
  const corsOptions = {
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowed.has(origin)) return callback(null, origin);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };
  const app = express();
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.get('/api/auth/me', (_req, res) => res.status(401).json({ error: 'Unauthorized' }));
  const handle = await startServer(app);
  try {
    const prodRes = await fetch(`${handle.baseUrl}/api/auth/me`, {
      headers: { Origin: 'https://repoready-beryl.vercel.app' },
    });
    assert.equal(prodRes.status, 401);
    assert.equal(
      prodRes.headers.get('access-control-allow-origin'),
      'https://repoready-beryl.vercel.app'
    );
    assert.equal(prodRes.headers.get('access-control-allow-credentials'), 'true');

    const preflightRes = await fetch(`${handle.baseUrl}/api/auth/me`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'GET',
      },
    });
    assert.equal(preflightRes.status, 204);
    assert.equal(
      preflightRes.headers.get('access-control-allow-origin'),
      'http://localhost:5173'
    );
    assert.equal(preflightRes.headers.get('access-control-allow-credentials'), 'true');

    const blockedRes = await fetch(`${handle.baseUrl}/api/auth/me`, {
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
  } finally {
    await stopServer(handle.server);
  }
});

test('production env defaults to SameSite=none cookies and supports multi-origin CORS', async () => {
  const { spawnSync } = await import('node:child_process');
  const script = `
    import { env } from './src/config/env.js';
    import { sessionCookieOptions } from './src/middleware/session.js';
    console.log(JSON.stringify({
      corsOrigins: env.CORS_ORIGINS,
      cookie: sessionCookieOptions(),
    }));
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      FRONTEND_URL: 'https://repoready-beryl.vercel.app',
      CORS_ORIGIN: 'https://repoready-beryl.vercel.app,http://localhost:5173',
      MONGODB_URI: 'mongodb+srv://u:p@cluster.example.mongodb.net/readydb',
      SESSION_SECRET: 'a'.repeat(32),
      TOKEN_ENC_KEY: '11'.repeat(32),
      GITHUB_CLIENT_ID: 'cid',
      GITHUB_CLIENT_SECRET: 'csecret',
      GITHUB_CALLBACK_URL: 'https://repoready-3.onrender.com/api/auth/github/callback',
      COOKIE_SAMESITE: '',
      COOKIE_DOMAIN: '',
    },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout.trim().split(/\r?\n/).pop());
  assert.deepEqual(parsed.corsOrigins, [
    'https://repoready-beryl.vercel.app',
    'http://localhost:5173',
  ]);
  assert.equal(parsed.cookie.httpOnly, true);
  assert.equal(parsed.cookie.secure, true);
  assert.equal(parsed.cookie.sameSite, 'none');
  assert.equal('domain' in parsed.cookie, false);
});

test('missing deserialized user yields 401 instead of 500', async () => {
  const realFindById = User.findById;
  await withSessionHarness(async ({ base }) => {
    const login = await sessionRequest(base, '/test/session/login', {
      method: 'POST',
      origin: ORIGIN,
      body: {},
    });
    const cookie = sessionCookieFrom(login.setCookies);
    assert.ok(cookie);
    User.findById = async () => null;
    try {
      const me = await sessionRequest(base, '/api/auth/me', { cookie });
      assert.equal(me.status, 401);
    } finally {
      User.findById = realFindById;
    }
  });
});

test('githubLogin and githubCallback save session before redirecting', () => {
  const realAuthenticate = passport.authenticate;
  try {
    let savedBeforeRedirect = false;
    let saved = false;
    passport.authenticate = () => (_req, res) => {
      res.redirect('https://github.com/login/oauth/authorize');
    };
    const loginReq = {
      query: { from: '/repositories' },
      session: {
        save(cb) {
          saved = true;
          cb(null);
        },
      },
    };
    const loginRes = {
      redirectedTo: null,
      redirect(url) {
        savedBeforeRedirect = saved;
        this.redirectedTo = url;
      },
    };
    githubLogin(loginReq, loginRes, () => {});
    assert.equal(savedBeforeRedirect, true);
    assert.equal(loginRes.redirectedTo, 'https://github.com/login/oauth/authorize');

    let cbSavedBeforeRedirect = false;
    let cbSaved = false;
    passport.authenticate = (_name, cb) => (_req, _res, next) =>
      cb(null, { _id: 'user-1' }, next);
    const cbReq = {
      session: {
        returnTo: '/repositories',
        save(cb) {
          cbSaved = true;
          cb(null);
        },
      },
      login(_user, cb) {
        cb(null);
      },
    };
    const cbRes = {
      redirectedTo: null,
      redirect(url) {
        cbSavedBeforeRedirect = cbSaved;
        this.redirectedTo = url;
      },
    };
    githubCallback(cbReq, cbRes, () => {});
    assert.equal(cbSavedBeforeRedirect, true);
    assert.equal(
      cbRes.redirectedTo,
      `${env.FRONTEND_URL.replace(/\/+$/, '')}/repositories`
    );
  } finally {
    passport.authenticate = realAuthenticate;
  }
});

test('formatSafeError preserves metadata and redacts MongoDB URIs', async () => {
  const { formatSafeError } = await import('../src/utils/safeErrorLog.js');
  const err = Object.assign(
    new Error('failed connecting to mongodb+srv://user:supersecret@cluster.mongodb.net/readydb'),
    { name: 'MongoServerError', code: 8000 }
  );
  const formatted = formatSafeError(err);
  assert.match(formatted, /name=MongoServerError/);
  assert.match(formatted, /code=8000/);
  assert.equal(formatted.includes('supersecret'), false);
  assert.equal(formatted.includes('mongodb+srv://user'), false);
});
