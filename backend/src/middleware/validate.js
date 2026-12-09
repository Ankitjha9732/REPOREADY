import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

function formatIssues(error) {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'value'}: ${issue.message}`)
    .join(', ');
}

function runValidator(getTarget, schema, assign, label) {
  return (req, _res, next) => {
    const result = schema.safeParse(getTarget(req));
    if (!result.success) {
      next(AppError.badRequest(`Invalid ${label} — ${formatIssues(result.error)}`));
      return;
    }
    assign(req, result.data);
    next();
  };
}

/** Validates parsed request params against a Zod schema. */
export function validateParams(schema) {
  return runValidator(
    (req) => req.params,
    schema,
    (req, data) => {
      req.params = data;
    },
    'request parameters'
  );
}

/** Validates the parsed request body against a Zod schema. */
export function validateBody(schema) {
  return runValidator(
    (req) => req.body ?? {},
    schema,
    (req, data) => {
      req.body = data;
    },
    'request body'
  );
}

/** Validates the parsed query string against a Zod schema. */
export function validateQuery(schema) {
  return runValidator(
    (req) => req.query ?? {},
    schema,
    (req, data) => {
      req.query = data;
    },
    'query parameters'
  );
}

export { z };
