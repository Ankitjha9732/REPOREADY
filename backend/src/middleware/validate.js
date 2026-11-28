import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

/**
 * Validates parsed request params against a Zod schema.
 * Throws a 400 AppError when validation fails.
 */
export function validateParams(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      const issues = result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');
      throw AppError.badRequest(`Invalid request parameters — ${issues}`);
    }
    req.params = result.data;
    next();
  };
}

export { z };
