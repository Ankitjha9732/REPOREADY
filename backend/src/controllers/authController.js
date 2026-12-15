import passport from 'passport';
import { env } from '../config/env.js';
import { toPublicUser } from '../utils/publicUser.js';
import { sanitizeReturnPath } from '../utils/returnPath.js';
import { SESSION_COOKIE_NAME } from '../middleware/session.js';

const FRONTEND_URL = env.FRONTEND_URL.replace(/\/+$/, '');
const DEFAULT_LOGIN_REDIRECT = `${FRONTEND_URL}/dashboard`;
const OAUTH_FAILURE_REDIRECT = `${FRONTEND_URL}/login?error=oauth`;

const PUBLIC_SCOPE = ['user:email', 'public_repo'];
const PRIVATE_SCOPE = ['user:email', 'repo'];

/**
 * Start GitHub OAuth. Redirects to GitHub with the requested scopes.
 * Set selectAccount=true to force GitHub to show the account picker.
 * Set scope=private to request access to private repositories (opt-in).
 * An optional same-origin relative `from` path is remembered in the session
 * and used as the post-login redirect target (validated again at the
 * callback; anything unexpected falls back to the dashboard).
 */
export const githubLogin = (req, res, next) => {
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
  if (returnTo) {
    req.session.returnTo = returnTo;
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
  passport.authenticate('github', (err, user) => {
    if (err) {
      next(err);
      return;
    }
    if (!user) {
      res.redirect(OAUTH_FAILURE_REDIRECT);
      return;
    }

    // Capture before req.login: login regenerates the session, which drops
    // any data stored on the pre-login session.
    const returnTo = sanitizeReturnPath(req.session?.returnTo);

    req.login(user, (loginErr) => {
      if (loginErr) {
        next(loginErr);
        return;
      }
      res.redirect(returnTo ? `${FRONTEND_URL}${returnTo}` : DEFAULT_LOGIN_REDIRECT);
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

      // Clear the session cookie
      res.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        sameSite: env.COOKIE_SAMESITE,
        secure: env.NODE_ENV === 'production',
        path: '/',
        domain: env.COOKIE_DOMAIN,
      });

      res.json({ success: true, message: 'Logged out successfully' });
    });
  });
};
