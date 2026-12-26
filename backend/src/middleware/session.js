import session, { Store } from 'express-session';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { formatSafeError } from '../utils/safeErrorLog.js';

// Custom cookie name so the session cookie is not the well-known default
// "connect.sid" (which advertises the stack to scanners).
export const SESSION_COOKIE_NAME = 'repoready.sid';

const STORE_OPERATION_TIMEOUT_MS = 5000;
const WARNING_THROTTLE_MS = 60000;
const CLIENT_POLL_INTERVAL_MS = 2000;
const SESSION_TOUCH_INTERVAL_S = 86400; // write session data at most once a day

const sleep = (ms) =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
  });

/**
 * Resolves with the MongoClient that belongs to the existing Mongoose
 * connection (no second connection pool). The returned promise never
 * rejects: while the database is unavailable it stays pending, and the
 * fail-closed wrapper below turns pending operations into "no session".
 */
function defaultSessionClientPromise() {
  return (async () => {
    for (;;) {
      if (mongoose.connection.readyState === 1) {
        return mongoose.connection.getClient();
      }
      try {
        await mongoose.connection.asPromise();
        if (mongoose.connection.readyState === 1) {
          return mongoose.connection.getClient();
        }
      } catch {
        // The application retries the underlying connection on its own;
        // keep polling until it succeeds.
      }
      await sleep(CLIENT_POLL_INTERVAL_MS);
    }
  })();
}

/**
 * Session store wrapper that fails closed: if the backing store is
 * unreachable or slow, reads report "no session" (requests become
 * unauthenticated) and writes are dropped with one throttled warning.
 * It never falls back to the in-memory default store.
 */
class FailClosedSessionStore extends Store {
  constructor(mongoStore, { timeoutMs = STORE_OPERATION_TIMEOUT_MS } = {}) {
    super();
    this.mongoStore = mongoStore;
    this.timeoutMs = timeoutMs;
    this.lastWarningAt = 0;
  }

  warn(reason, err) {
    const now = Date.now();
    if (now - this.lastWarningAt < WARNING_THROTTLE_MS) return;
    this.lastWarningAt = now;
    const details = err ? `${reason}; ${formatSafeError(err)}` : reason;
    console.warn(
      `[session] Session store unavailable (${details}); requests are treated as unauthenticated until it recovers.`
    );
  }

  get(sid, cb) {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      this.warn('read timed out');
      cb(null, null);
    }, this.timeoutMs);
    timer.unref?.();
    try {
      this.mongoStore.get(sid, (err, sess) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) {
          this.warn('read failed', err);
          cb(null, null);
          return;
        }
        cb(null, sess ?? null);
      });
    } catch (err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      this.warn('read failed', err);
      cb(null, null);
    }
  }

  #persist(operation, run, cb) {
    let settled = false;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        this.warn(`${operation} failed`, err);
      }
      // Swallow errors: the next read simply sees no session (fail closed).
      cb(null);
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      this.warn(`${operation} timed out`);
      cb(null);
    }, this.timeoutMs);
    timer.unref?.();
    try {
      run(finish);
    } catch (err) {
      finish(err);
    }
  }

  set(sid, sess, cb = () => {}) {
    this.#persist('write', (done) => this.mongoStore.set(sid, sess, done), cb);
  }

  touch(sid, sess, cb = () => {}) {
    if (typeof this.mongoStore.touch !== 'function') {
      cb(null);
      return;
    }
    this.#persist('touch', (done) => this.mongoStore.touch(sid, sess, done), cb);
  }

  destroy(sid, cb = () => {}) {
    this.#persist('destroy', (done) => this.mongoStore.destroy(sid, done), cb);
  }
}

export { FailClosedSessionStore };

/**
 * Creates the MongoDB-backed session store on top of the existing Mongoose
 * connection's client. `clientPromise`/`timeoutMs` exist for tests.
 */
export function createSessionStore({
  timeoutMs = STORE_OPERATION_TIMEOUT_MS,
  clientPromise = defaultSessionClientPromise(),
} = {}) {
  // A rejected client promise must not become an unhandled rejection inside
  // connect-mongo; treat rejection the same as "still unavailable".
  const safeClientPromise = Promise.resolve(clientPromise).catch(
    () => new Promise(() => {})
  );
  const mongoStore = MongoStore.create({
    clientPromise: safeClientPromise,
    collectionName: 'sessions',
    ttl: env.SESSION_TTL,
    touchAfter: SESSION_TOUCH_INTERVAL_S,
    autoRemove: 'native', // MongoDB TTL index removes expired sessions
  });
  return new FailClosedSessionStore(mongoStore, { timeoutMs });
}

export function sessionCookieOptions() {
  const options = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.COOKIE_SAMESITE,
    path: '/',
  };
  if (env.COOKIE_DOMAIN) options.domain = env.COOKIE_DOMAIN;
  return options;
}

export function createSessionMiddleware({ store }) {
  return session({
    name: SESSION_COOKIE_NAME,
    secret: env.SESSION_SECRET,
    store,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    proxy: env.TRUST_PROXY !== false,
    cookie: {
      ...sessionCookieOptions(),
      maxAge: env.SESSION_TTL * 1000,
    },
  });
}

/**
 * Production startup guard: resolves once the session store's database is
 * reachable, rejects otherwise so the caller can fail fast.
 */
export async function assertSessionStoreReady(timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (mongoose.connection.readyState !== 1) {
    if (Date.now() >= deadline) {
      throw new Error('database connection not established in time');
    }
    await sleep(250);
  }
  await mongoose.connection.getClient().db().command({ ping: 1 });
}
