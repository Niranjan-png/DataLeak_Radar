import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { createRateLimiter } from './middleware/rate-limiter.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { requestLoggerMiddleware } from './middleware/request-logger.js';
import { sanitizeRequestMiddleware } from './middleware/sanitize.js';
import { createApiV1Router } from './routes/index.js';
import { AppError } from './utils/app-error.js';

export function createApp(options = {}) {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(AppError.forbidden('Origin is not permitted by CORS policy'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Organization-Id',
        'X-CSRF-Token',
        'X-Request-Id',
      ],
    }),
  );

  app.use(
    express.json({
      limit: '512kb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser(env.COOKIE_SECRET));
  app.use(sanitizeRequestMiddleware);

  const apiRateLimiter = createRateLimiter({
    windowMs: options.rateLimitWindowMs ?? env.RATE_LIMIT_WINDOW_MS,
    max: options.apiRateLimitMax ?? (env.NODE_ENV === 'test' ? 1000 : env.RATE_LIMIT_MAX),
  });

  const authRateLimiter = createRateLimiter({
    windowMs: options.rateLimitWindowMs ?? env.RATE_LIMIT_WINDOW_MS,
    max: options.authRateLimitMax ?? (env.NODE_ENV === 'test' ? 1000 : env.AUTH_RATE_LIMIT_MAX),
    message: 'Too many authentication requests, please try again later',
  });

  app.use(env.API_PREFIX, apiRateLimiter, createApiV1Router(authRateLimiter));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
