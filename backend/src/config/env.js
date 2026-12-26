import dotenv from 'dotenv';
import { z } from 'zod';

// Load .env before anything reads process.env. This module must be imported
// first (it is the single source of truth for validated configuration).
dotenv.config();

const RawSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(5002),
  MONGODB_URI: z.string().trim().optional(),
  SESSION_SECRET: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().trim().optional(),
  GITHUB_CLIENT_SECRET: z.string().trim().optional(),
  GITHUB_CALLBACK_URL: z.string().trim().optional(),
  FRONTEND_URL: z.string().trim().optional(),
  CORS_ORIGIN: z.string().trim().optional(),
  COOKIE_SAMESITE: z.preprocess(
    (v) => {
      if (typeof v !== 'string') return v;
      const trimmed = v.trim().toLowerCase();
      return trimmed === '' ? undefined : trimmed;
    },
    z.enum(['lax', 'strict', 'none']).optional()
  ),
  COOKIE_DOMAIN: z.string().trim().optional(),
  SESSION_TTL: z.coerce.number().int().positive().max(31536000).optional(),
  TRUST_PROXY: z.string().trim().optional(),
  TOKEN_ENC_KEY: z.string().trim().optional(),
  AI_DAILY_CAP: z.coerce.number().int().positive().max(10000).default(100),
  GEMINI_API_KEY: z.string().trim().optional(),
  GROQ_API_KEY: z.string().trim().optional(),
  OPENAI_API_KEY: z.string().trim().optional(),
});

function fail(message) {
  throw new Error(`[config] ${message}`);
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseTrustProxy(value, production) {
  if (value === undefined || value === '') return production ? 1 : false;
  const lower = value.toLowerCase();
  if (lower === 'false') return false;
  if (lower === 'true') {
    fail('TRUST_PROXY must be false or a non-negative integer hop count (never true)');
  }
  if (!/^\d+$/.test(value)) {
    fail('TRUST_PROXY must be false or a non-negative integer hop count');
  }
  const numeric = Number(value);
  if (!Number.isSafeInteger(numeric)) fail('TRUST_PROXY hop count is too large');
  return numeric;
}

function assertTokenKey(value) {
  if (!value) return;
  let buf = null;
  if (/^[0-9a-fA-F]{64}$/.test(value)) {
    buf = Buffer.from(value, 'hex');
  } else {
    buf = Buffer.from(value, 'base64');
    if (buf.length !== 32) {
      const urlSafe = Buffer.from(value, 'base64url');
      if (urlSafe.length === 32) buf = urlSafe;
    }
  }
  if (!buf || buf.length !== 32) {
    fail('TOKEN_ENC_KEY must be a 32-byte key encoded as 64 hex characters or base64');
  }
}

const parsed = RawSchema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join(', ');
  fail(`invalid environment — ${details}`);
}

const raw = parsed.data;
const production = raw.NODE_ENV === 'production';

const FRONTEND_URL_RAW = raw.FRONTEND_URL || (production ? '' : 'http://localhost:5173');
if (!FRONTEND_URL_RAW) fail('FRONTEND_URL is required in production');
if (!isHttpUrl(FRONTEND_URL_RAW)) fail('FRONTEND_URL must be an http(s) URL');
const FRONTEND_URL = new URL(FRONTEND_URL_RAW).origin;
if (production && !FRONTEND_URL.startsWith('https://')) {
  fail('FRONTEND_URL must use https in production');
}

const CORS_ORIGIN_RAW = raw.CORS_ORIGIN || FRONTEND_URL;
const corsEntries = CORS_ORIGIN_RAW.split(',')
  .map((entry) => entry.trim())
  .filter(Boolean);
if (corsEntries.length === 0) {
  fail('CORS_ORIGIN must include at least one exact http(s) origin');
}
const CORS_ORIGINS = [];
for (const entry of corsEntries) {
  if (entry.includes('*')) fail('CORS_ORIGIN must not contain a wildcard');
  if (!isHttpUrl(entry)) {
    fail('CORS_ORIGIN must contain exact http(s) origins');
  }
  const origin = new URL(entry).origin;
  if (production) {
    const hostname = new URL(origin).hostname;
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
    if (!origin.startsWith('https://') && !isLocal) {
      fail('CORS_ORIGIN non-local origins must use https in production');
    }
  }
  if (!CORS_ORIGINS.includes(origin)) {
    CORS_ORIGINS.push(origin);
  }
}
const CORS_ORIGIN = CORS_ORIGINS[0];

if (raw.GITHUB_CALLBACK_URL) {
  if (!isHttpUrl(raw.GITHUB_CALLBACK_URL)) {
    fail('GITHUB_CALLBACK_URL must be an http(s) URL');
  }
  if (production && !raw.GITHUB_CALLBACK_URL.startsWith('https://')) {
    fail('GITHUB_CALLBACK_URL must use https in production');
  }
}

let SESSION_SECRET = raw.SESSION_SECRET;
if (production) {
  if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
    fail('SESSION_SECRET must be set to at least 32 characters in production');
  }
  if (!raw.MONGODB_URI) fail('MONGODB_URI is required in production');
  if (!raw.GITHUB_CLIENT_ID) fail('GITHUB_CLIENT_ID is required in production');
  if (!raw.GITHUB_CLIENT_SECRET) fail('GITHUB_CLIENT_SECRET is required in production');
  if (!raw.GITHUB_CALLBACK_URL) fail('GITHUB_CALLBACK_URL is required in production');
  if (!raw.TOKEN_ENC_KEY) fail('TOKEN_ENC_KEY is required in production');
} else {
  if (!SESSION_SECRET) {
    SESSION_SECRET = 'dev-session-secret';
  } else if (SESSION_SECRET.length < 32) {
    console.warn('[config] SESSION_SECRET is shorter than 32 characters (allowed only outside production)');
  }
}

assertTokenKey(raw.TOKEN_ENC_KEY);

const MONGODB_URI = raw.MONGODB_URI || 'mongodb://localhost:27017/readydb';
const TRUST_PROXY = parseTrustProxy(raw.TRUST_PROXY, production);
// Session lifetime in seconds; shared by the cookie maxAge and the session
// store TTL so an expired cookie and an expired stored session line up.
const SESSION_TTL = raw.SESSION_TTL ?? 604800; // 7 days
// Cross-origin deployments (Vercel frontend + Render backend) require
// SameSite=None with Secure=true in production; local HTTP dev uses Lax.
const COOKIE_SAMESITE = raw.COOKIE_SAMESITE ?? (production ? 'none' : 'lax');
const COOKIE_DOMAIN = raw.COOKIE_DOMAIN || undefined;
if (production && COOKIE_DOMAIN && /^(localhost|127\.0\.0\.1)$/i.test(COOKIE_DOMAIN)) {
  fail('COOKIE_DOMAIN must not be set to localhost in production');
}

if (COOKIE_SAMESITE === 'none' && !production) {
  console.warn('[config] COOKIE_SAMESITE=none requires HTTPS; browsers may reject it in local development');
}

export const env = Object.freeze({
  NODE_ENV: raw.NODE_ENV,
  PORT: raw.PORT,
  MONGODB_URI,
  SESSION_SECRET,
  GITHUB_CLIENT_ID: raw.GITHUB_CLIENT_ID || '',
  GITHUB_CLIENT_SECRET: raw.GITHUB_CLIENT_SECRET || '',
  GITHUB_CALLBACK_URL: raw.GITHUB_CALLBACK_URL || '',
  FRONTEND_URL,
  CORS_ORIGIN,
  CORS_ORIGINS: Object.freeze(CORS_ORIGINS),
  COOKIE_SAMESITE,
  COOKIE_DOMAIN,
  SESSION_TTL,
  TRUST_PROXY,
  TOKEN_ENC_KEY: raw.TOKEN_ENC_KEY || '',
  AI_DAILY_CAP: raw.AI_DAILY_CAP,
  GEMINI_API_KEY: raw.GEMINI_API_KEY || '',
  GROQ_API_KEY: raw.GROQ_API_KEY || '',
  OPENAI_API_KEY: raw.OPENAI_API_KEY || '',
});

export const isProduction = production;

export default env;
