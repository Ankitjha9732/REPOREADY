import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

function userOrIpKey(req) {
  if (req.user && req.user._id) return `user:${String(req.user._id)}`;
  return `ip:${ipKeyGenerator(req.ip)}`;
}

function createLimiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: userOrIpKey,
    skip: (req) => req.method === 'OPTIONS',
    message: { error: message },
  });
}

// Broad ceiling for the whole API surface.
export const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: 'Too many requests. Please slow down and try again shortly.',
});

// OAuth start/callback and session endpoints.
export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  message: 'Too many authentication attempts. Please try again later.',
});

// Expensive operations that call GitHub and/or AI providers.
export const aiLimiter = createLimiter({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  message: 'Too many analysis or interview requests. Please try again later.',
});
