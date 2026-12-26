import passport from 'passport';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { toPublicUser } from '../utils/publicUser.js';
import { sanitizeReturnPath } from '../utils/returnPath.js';
import { SESSION_COOKIE_NAME, sessionCookieOptions } from '../middleware/session.js';
import { formatSafeError } from '../utils/safeErrorLog.js';

const FRONTEND_URL = env.FRONTEND_URL.replace(/\/+$/, '');
const DEFAULT_LOGIN_REDIRECT = `${FRONTEND_URL}/dashboard`;

const PUBLIC_SCOPE = ['user:email', 'public_repo'];
const PRIVATE_SCOPE = ['user:email', 'repo'];

const LOGIN_ERROR_CODES = new Set(['state', 'denied', 'github', 'session', 'server']);

function loginErrorRedirect(code) {
  const safeCode = LOGIN_ERROR_CODES.has(code) ? code : 'server';
  return `${FRONTEND_URL}/login?error=${safeCode}`;
}

function safeErrorName(error) {
  const name = typeof error?.name === 'string' ? error.name : '';
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ? name : 'Error';
}

function logOAuthFailure(reason, error) {
  const details = error ? `, ${formatSafeError(error)}` : '';
  console.warn(`[auth] GitHub OAuth failed (reason=${reason}${details})`);
}

function classifyPassportError(error) {
  if (error?.authReason === 'token_encryption') {
    return { code: 'server', reason: 'token_encryption' };
  }
  if (error?.authReason === 'user_save') {
    return { code: 'server', reason: 'user_save' };
  }

  const name = safeErrorName(error);
  if (name === 'AuthorizationError') {
    return { code: 'github', reason: 'authorization_error' };
  }
  if (name === 'TokenError') {
    return { code: 'github', reason: 'token_exchange' };
  }
  if (name === 'InternalOAuthError') {
    const message = typeof error?.message === 'string' ? error.message : '';
    if (message === 'Failed to obtain access token') {
      return { code: 'github', reason: 'token_exchange' };
    }
    if (message.startsWith('Failed to fetch user')) {
      return { code: 'github', reason: 'github_profile' };
    }
    return { code: 'github', reason: 'github_error' };
  }

  return { code: 'server', reason: 'internal_error' };
}

function classifyPassportFailure(req, info) {
  if (req?.query?.error === 'access_denied') {
    return { code: 'denied', reason: 'access_denied' };
  }

  const message = typeof info?.message === 'string' ? info.message : '';
  if (/unable to verify authorization request state/i.test(message)) {
    return { code: 'session', reason: 'session_missing_or_unavailable' };
  }
  if (/invalid authorization request state/i.test(message) || /state/i.test(message)) {
    return { code: 'state', reason: 'state_mismatch' };
  }

  return { code: 'github', reason: 'authentication_failed' };
}

/**
 * Start GitHub OAuth. Redirects to GitHub with the requested scopes.
 * Set selectAccount=true to force GitHub to show the account picker.
 * Set scope=private to request access to private repositories (opt-in).
 * An optional same-origin relative `from` path is remembered in the session
 * and used as the post-login redirect target (validated again at the
 * callback; anything unexpected falls back to the dashboard).
 */
export const githubLogin = (req, res, next) => {
  if (env.NODE_ENV === 'production' && mongoose.connection.readyState !== 1) {
    console.error(
      `[auth] Cannot initiate GitHub OAuth: MongoDB connection unavailable (readyState=${mongoose.connection.readyState})`
    );
    res.redirect(loginErrorRedirect('server'));
    return;
  }

  const selectAccount = req.query.selectAccount === 'true';
  const wantPrivate = req.query.scope === 'private';

  const options = {
    scope: wantPrivate ? PRIVATE_SCOPE : PUBLIC_SCOPE,
  };

  if (selectAccount) {
    // Forces GitHub to show the account picker instead of silently using the
    // currently signed-in GitHub browser session.
    options.prompt = 'select_account';
  }

  const returnTo = sanitizeReturnPath(req.query.from);
  if (returnTo && req.session) {
    req.session.returnTo = returnTo;
  }

  // Persist the session (including OAuth state and returnTo) to MongoDB
  // before sending the 302 redirect so the callback always finds the state.
  if (typeof res.redirect === 'function' && typeof req.session?.save === 'function') {
    const originalRedirect = res.redirect.bind(res);
    res.redirect = (...args) => {
      req.session.save((saveErr) => {
        if (saveErr) {
          logOAuthFailure('session_save', saveErr);
          originalRedirect(loginErrorRedirect('session'));
          return;
        }
        originalRedirect(...args);
      });
    };
  }

  passport.authenticate('github', options)(req, res, next);
};

/**
 * GitHub OAuth callback. On success the session is regenerated (session
 * fixation defence, done by passport's req.login) and the browser is
 * redirected to the validated `from` path or the fixed dashboard path.
 * A missing or wrong OAuth state fails verification, so no session is
 * established and the browser is sent to the login error page.
 * No user data is ever passed through the URL.
 */
export const githubCallback = (req, res, next) => {
  passport.authenticate('github', (err, user, info) => {
    if (err) {
      const { code, reason } = classifyPassportError(err);
      logOAuthFailure(reason, err);
      res.redirect(loginErrorRedirect(code));
      return;
    }
    if (!user) {
      const { code, reason } = classifyPassportFailure(req, info);
      logOAuthFailure(reason);
      res.redirect(loginErrorRedirect(code));
      return;
    }

    // Capture before req.login: login regenerates the session, which drops
    // any data stored on the pre-login session.
    const returnTo = sanitizeReturnPath(req.session?.returnTo);

    req.login(user, (loginErr) => {
      if (loginErr) {
        logOAuthFailure('login_session', loginErr);
        res.redirect(loginErrorRedirect('session'));
        return;
      }
      const target = returnTo ? `${FRONTEND_URL}${returnTo}` : DEFAULT_LOGIN_REDIRECT;
      if (typeof req.session?.save === 'function') {
        req.session.save((saveErr) => {
          if (saveErr) {
            logOAuthFailure('login_session_save', saveErr);
            res.redirect(loginErrorRedirect('session'));
            return;
          }
          res.redirect(target);
        });
        return;
      }
      res.redirect(target);
    });
  })(req, res, next);
};

/**
 * GET /api/auth/me - return the currently authenticated user (from session).
 */
export const getCurrentUser = (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  res.json({ user: toPublicUser(req.user) });
};

/**
 * POST /api/auth/logout - destroy the session server-side and clear the
 * session cookie so the old cookie can no longer be replayed.
 */
export const logout = (req, res, next) => {
  req.logout((logoutErr) => {
    if (logoutErr) {
      next(logoutErr);
      return;
    }

    // Destroy the session (invalidates the session cookie)
    req.session.destroy((sessionErr) => {
      if (sessionErr) {
        next(sessionErr);
        return;
      }

      // Clear the session cookie with the same flags used when it was set
      res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions());

      res.json({ success: true, message: 'Logged out successfully' });
    });
  });
};
