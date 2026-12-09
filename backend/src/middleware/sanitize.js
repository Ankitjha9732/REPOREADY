const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

/**
 * Recursively removes Mongo operator keys ($...) and dotted paths from
 * untrusted input. This is a defence-in-depth layer on top of Zod; it also
 * strips prototype-pollution keys.
 */
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, child] of Object.entries(value)) {
      if (BLOCKED_KEYS.has(key) || key.startsWith('$') || key.includes('.')) continue;
      out[key] = clean(child);
    }
    return out;
  }
  return value;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object') req.body = clean(req.body);
  if (req.query && typeof req.query === 'object') req.query = clean(req.query);
  if (req.params && typeof req.params === 'object') req.params = clean(req.params);
  next();
}
