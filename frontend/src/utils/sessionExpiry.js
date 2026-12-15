// Pure helpers for session-expiry handling. No browser or API imports so
// the logic can be unit-tested headlessly; services/api.js wires these to
// axios and the page navigation.

const MAX_RETURN_PATH_LENGTH = 512;

// Pages that require an authenticated session (kept in sync with the
// protected children of AppLayout in routes/index.jsx).
const PROTECTED_PATH_PREFIXES = ['/dashboard', '/repositories', '/analyses', '/repository'];

function hasControlCharacters(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

/**
 * Validates a same-origin relative return path. Accepts a single leading
 * "/"; rejects absolute URLs, protocol-relative "//host", backslashes,
 * schemes ("javascript:", "http:"), control characters, and over-long
 * values. Anything invalid returns null.
 */
export function sanitizeReturnPath(value) {
  if (typeof value !== 'string') return null;
  if (value.length === 0 || value.length > MAX_RETURN_PATH_LENGTH) return null;
  if (!value.startsWith('/')) return null;
  if (value.startsWith('//')) return null;
  if (value.includes('\\')) return null;
  if (value.includes(':')) return null;
  if (hasControlCharacters(value)) return null;
  return value;
}

/**
 * True for requests whose 401 must NOT trigger the session-expiry redirect:
 * the initial "am I logged in?" probe and the logout call itself.
 */
export function isExemptFromExpiryRedirect(method, url) {
  const m = String(method || 'get').toLowerCase();
  const u = String(url || '');
  if (m === 'get') return /\/api\/auth\/me(?:\?|$)/.test(u);
  if (m === 'post') return /\/api\/auth\/logout(?:\?|$)/.test(u);
  return false;
}

export function isProtectedPath(pathname) {
  const p = String(pathname || '');
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => p === prefix || p.startsWith(`${prefix}/`)
  );
}

/**
 * Target for an expired-session redirect: "/login?from=...&reason=expired"
 * when the user was on a protected page (and the path validates), or null
 * when the current page is public — public pages never redirect.
 */
export function buildSessionExpiredPath(pathname, search = '') {
  if (!isProtectedPath(pathname)) return null;
  const from = sanitizeReturnPath(`${pathname}${search || ''}`);
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  params.set('reason', 'expired');
  return `/login?${params.toString()}`;
}

/**
 * Module-level single-flight guard: the first call returns true and marks
 * the wave as handled; later calls (e.g. 14 parallel 401s) return false.
 */
export function createSingleFlight() {
  let started = false;
  return () => {
    if (started) return false;
    started = true;
    return true;
  };
}

/**
 * Friendly client-side text for statuses the backend answers with its own
 * generic body; returns null when the backend already provided a message.
 */
export function friendlyMessageFor(status, backendMessage) {
  if (backendMessage) return null;
  if (status === 429) return 'Too many requests, please wait.';
  return null;
}
