import pino from 'pino';
import { workerEnv } from '../config/env.js';

export const logger = pino({
  name: 'dataleak-radar-worker',
  level: workerEnv.LOG_LEVEL ?? (workerEnv.NODE_ENV === 'test' ? 'silent' : 'info'),
  redact: {
    paths: ['*.password', '*.token', '*.secret', '*.hmacKey', '*.storagePath'],
    censor: '[REDACTED]',
  },
});
