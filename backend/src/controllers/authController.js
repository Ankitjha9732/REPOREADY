import passport from 'passport';
import { toPublicUser } from '../utils/publicUser.js';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

/**
 * Start GitHub OAuth. Redirects to GitHub with the requested scopes.
 * Set selectAccount=true to force GitHub to show the account picker.
 */
export const githubLogin = (req, res) => {
  const selectAccount = req.query.selectAccount === 'true';

  const options = {
    scope: ['user:email', 'repo'],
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
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
      });

      res.json({ success: true, message: 'Logged out successfully' });
    });
  });
};