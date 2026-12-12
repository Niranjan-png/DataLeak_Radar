import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { sendError } from '../utils/response.js';

export function createRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs ?? env.RATE_LIMIT_WINDOW_MS,
    max: options.max ?? env.RATE_LIMIT_MAX,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      sendError(req, res, 429, {
        code: 'RATE_LIMITED',
        message: options.message ?? 'Too many requests, please try again later',
      });
    },
  });
}
