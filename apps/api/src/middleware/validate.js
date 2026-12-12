import { AppError } from '../utils/app-error.js';

function formatZodIssues(prefix, error) {
  return error.issues.map((issue) => ({
    field: [prefix, ...issue.path.map(String)].filter(Boolean).join('.'),
    message: issue.message,
  }));
}

export function validateRequest(schemas) {
  return (req, _res, next) => {
    const details = [];

    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params);
      if (!parsed.success) {
        details.push(...formatZodIssues('params', parsed.error));
      } else {
        req.params = parsed.data;
      }
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query);
      if (!parsed.success) {
        details.push(...formatZodIssues('query', parsed.error));
      } else {
        Object.assign(req.query, parsed.data);
      }
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body);
      if (!parsed.success) {
        details.push(...formatZodIssues('body', parsed.error));
      } else {
        req.body = parsed.data;
      }
    }

    if (details.length > 0) {
      next(AppError.badRequest('Request validation failed', details));
      return;
    }

    next();
  };
}
