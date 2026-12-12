import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/app-error.js';
import { sendError } from '../utils/response.js';

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err, requestId: req.requestId }, 'Operational server error');
    }
    sendError(req, res, err.statusCode, {
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
    sendError(req, res, 400, {
      code: 'VALIDATION_ERROR',
      message: 'Malformed JSON request body',
    });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((validationErr) => ({
      field: validationErr.path,
      message: validationErr.message,
    }));
    sendError(req, res, 400, {
      code: 'VALIDATION_ERROR',
      message: 'Database validation failed',
      details,
    });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    sendError(req, res, 400, {
      code: 'VALIDATION_ERROR',
      message: `Invalid identifier for field ${err.path}`,
    });
    return;
  }

  if (typeof err === 'object' && err !== null && err.code === 11000) {
    const fields = Object.keys(err.keyPattern ?? {});
    const message =
      fields.length > 0
        ? `A record with this ${fields.join(', ')} already exists`
        : 'Duplicate record conflict';
    sendError(req, res, 409, {
      code: 'CONFLICT',
      message,
    });
    return;
  }

  logger.error(
    { err, requestId: req.requestId, method: req.method, path: req.originalUrl },
    'Unhandled unexpected error',
  );

  sendError(req, res, 500, {
    code: 'INTERNAL_ERROR',
    message: 'An unexpected internal error occurred',
  });
}
