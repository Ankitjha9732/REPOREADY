import { env } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function originFromReferer(referer) {
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

/**
 * CSRF defence that does not depend on cookie SameSite: every state-changing
 * request must carry an Origin (or Referer) that matches an allowed CORS origin.
 */
export function originCheck(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.get('origin') || originFromReferer(req.get('referer') || '');
  if (!origin) {
    res.status(403).json({ error: 'Missing Origin header' });
    return;
  }
  if (!env.CORS_ORIGINS.includes(origin)) {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  next();
}
