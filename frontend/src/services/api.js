import axios from 'axios';
import { API_BASE_URL } from '../config/api';
import {
  isExemptFromExpiryRedirect,
  buildSessionExpiredPath,
  createSingleFlight,
  friendlyMessageFor,
} from '../utils/sessionExpiry';

// Create an axios instance with base URL from environment variable
const api = axios.create({
  baseURL: API_BASE_URL ?? '',
  // Important: we need to send cookies with requests for the session to work
  withCredentials: true,
});

// Registered by AuthProvider: clears auth state and the query cache when
// the session expires, so a 401 wave never leaves stale data on screen.
let sessionExpiredHandler = null;
const handleSessionExpiryOnce = createSingleFlight();

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
  return () => {
    if (sessionExpiredHandler === handler) {
      sessionExpiredHandler = null;
    }
  };
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const config = error?.config;

    if (status === 401 && !isExemptFromExpiryRedirect(config?.method, config?.url)) {
      // Single-flight: 14 parallel 401s cause exactly one clear + redirect.
      if (handleSessionExpiryOnce()) {
        try {
          sessionExpiredHandler?.();
        } catch {
          // Clearing state must never block the redirect.
        }
        const target = buildSessionExpiredPath(
          window.location.pathname,
          window.location.search
        );
        // null on public pages (landing, login, 404): they never redirect.
        if (target) window.location.assign(target);
      }
    }

    if (status === 429) {
      const backendMessage = error?.response?.data?.error;
      const text = backendMessage || friendlyMessageFor(status, null);
      if (text) {
        error.userMessage = text;
        if (typeof error.message === 'string' && error.message.startsWith('Request failed')) {
          error.message = text;
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
