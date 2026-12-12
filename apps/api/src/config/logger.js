import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  name: 'dataleak-radar-api',
  level: env.LOG_LEVEL ?? (env.NODE_ENV === 'test' ? 'silent' : 'info'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-csrf-token"]',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.refreshToken',
      '*.accessToken',
      '*.secret',
      '*.hmacKey',
    ],
    censor: '[REDACTED]',
  },
});
