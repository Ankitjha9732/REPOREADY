import { AppError } from '../utils/AppError.js';

/**
 * Guards routes that require an authenticated session.
 * `req.user` is populated by passport.session() → deserializeUser().
 */
export function requireAuth(req, _res, next) {
  if (!req.user) {
    next(AppError.unauthorized());
    return;
  }
  next();
}