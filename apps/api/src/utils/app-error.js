export class AppError extends Error {
  /**
   * @param {{ statusCode: number, code: string, message: string, details?: Array<{ field: string, message: string }>, isOperational?: boolean }} params
   */
  constructor({ statusCode, code, message, details, isOperational = true }) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message, details) {
    return new AppError({ statusCode: 400, code: 'VALIDATION_ERROR', message, details });
  }

  static unauthorized(message = 'Authentication required') {
    return new AppError({ statusCode: 401, code: 'UNAUTHORIZED', message });
  }

  static forbidden(message = 'You do not have permission to perform this action') {
    return new AppError({ statusCode: 403, code: 'FORBIDDEN', message });
  }

  static notFound(message = 'Resource not found') {
    return new AppError({ statusCode: 404, code: 'NOT_FOUND', message });
  }

  static conflict(message) {
    return new AppError({ statusCode: 409, code: 'CONFLICT', message });
  }

  static csrfFailed(message = 'Invalid or missing CSRF token') {
    return new AppError({ statusCode: 403, code: 'CSRF_VALIDATION_FAILED', message });
  }
}
