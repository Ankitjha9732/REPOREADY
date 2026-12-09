import passport from 'passport';
import { env } from '../config/env.js';
import { toPublicUser } from '../utils/publicUser.js';

const FRONTEND_URL = env.FRONTEND_URL;

const PUBLIC_SCOPE = ['user:email', 'public_repo'];
const PRIVATE_SCOPE = ['user:email', 'repo'];

/**
 * Start GitHub OAuth. Redirects to GitHub with the requested scopes.
 * Set selectAccount=true to force GitHub to show the account picker.
 * Set scope=private to request access to private repositories (opt-in).
 */
export const githubLogin = (req, res) => {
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

  passport.authenticate('github', options)(req, res);
};

/**
 * GitHub OAuth callback. On success the profile is stored in the session
 * (via passport.serializeUser) and the browser is redirected to the frontend.
 * No user data is ever passed through the URL.
 */
export const githubCallback = passport.authenticate('github', {
  successRedirect: `${FRONTEND_URL}/dashboard`,
  failureRedirect: `${FRONTEND_URL}/login?error=oauth`,
});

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
 * POST /api/auth/logout - destroy the session and return JSON success.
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
      res.clearCookie('connect.sid', {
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
