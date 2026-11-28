import { AppError } from '../utils/AppError.js';

/** 404 for any unmatched route. */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Central error handler. Keeps stack traces out of production responses.
 */
export function errorHandler(err, _req, res, _next) {
  const error = err instanceof AppError ? err : null;

  if (error) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }

  // Unknown / programming errors
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
  });
}