// Single source of truth for the backend base URL.
//
// Development: fall back to the local backend on port 5002 so the app works
// out of the box. Production: default to same-origin (relative /api) so
// requests use the Vercel rewrite. Set VITE_BACKEND_URL only when the API is
// hosted on a different origin.

const DEV_BACKEND_URL = 'http://localhost:5002';

function normalize(url) {
  return url.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isLocalhostUrl(value) {
  try {
    const { hostname } = new URL(value);
    return hostname === 'localhost' || hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function resolveApiBaseUrl() {
  const configured = import.meta.env.VITE_BACKEND_URL;

  if (typeof configured === 'string' && configured.trim()) {
    const normalized = normalize(configured);
    if (!isHttpUrl(normalized)) {
      const fallback = import.meta.env.PROD ? 'same-origin /api' : DEV_BACKEND_URL;
      if (typeof console !== 'undefined' && console.error) {
        console.error(
          `Configuration error: VITE_BACKEND_URL is malformed (expected an absolute http(s) URL). Using ${fallback}.`
        );
      }
      return import.meta.env.PROD ? '' : DEV_BACKEND_URL;
    }
    if (import.meta.env.PROD && isLocalhostUrl(normalized)) {
      if (typeof console !== 'undefined' && console.error) {
        console.error(
          'Configuration error: VITE_BACKEND_URL cannot point to localhost in production. Using same-origin /api.'
        );
      }
      return '';
    }
    return normalized;
  }

  if (import.meta.env.PROD) {
    return '';
  }

  return DEV_BACKEND_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();
