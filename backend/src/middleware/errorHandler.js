import { AppError } from '../utils/AppError.js';

/** 404 for any unmatched route. */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Central error handler. Keeps stack traces out of responses in every
 * environment and maps body-parser / HTTP errors to the correct status.
 */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err && err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body is too large' });
    return;
  }

  if (err instanceof SyntaxError && err.status === 400) {
    res.status(400).json({ error: 'Invalid JSON in request body' });
    return;
  }

  const status = Number(err?.statusCode || err?.status);
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    res.status(status).json({ error: err.expose ? err.message : 'Request failed' });
    return;
  }

  // Unknown / programming errors
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
  });
}
