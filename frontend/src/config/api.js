// Single source of truth for the backend base URL.
//
// Development: fall back to the local backend on port 5002 so the app works
// out of the box. Production: VITE_BACKEND_URL is required — a missing value
// fails loudly instead of silently pointing at localhost.

const DEV_BACKEND_URL = 'http://localhost:5002';

function normalize(url) {
  return url.trim().replace(/\/+$/, '');
}

function resolveApiBaseUrl() {
  const configured = import.meta.env.VITE_BACKEND_URL;

  if (typeof configured === 'string' && configured.trim()) {
    return normalize(configured);
  }

  if (import.meta.env.PROD) {
    const message =
      'Configuration error: VITE_BACKEND_URL is not set. Set it to the deployed backend URL and rebuild the frontend.';
    if (typeof console !== 'undefined' && console.error) {
      console.error(message);
    }
    return null;
  }

  return DEV_BACKEND_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();

export const API_CONFIG_ERROR = API_BASE_URL
  ? null
  : 'VITE_BACKEND_URL is missing. The frontend cannot reach the backend until it is configured.';
