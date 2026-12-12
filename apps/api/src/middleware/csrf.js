import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';
import { CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../utils/cookies.js';

function safeStringEqual(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyCsrfForCookieAuth(req, _res, next) {
  const origin = req.header('origin');
  if (origin && !env.CORS_ORIGINS.includes(origin)) {
    next(AppError.csrfFailed('Origin not allowed'));
    return;
  }

  const cookies = req.cookies;
  const hasRefreshCookie = typeof cookies?.[REFRESH_COOKIE_NAME] === 'string';

  if (!hasRefreshCookie) {
    next();
    return;
  }

  const csrfCookie = cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.header('x-csrf-token');

  if (
    typeof csrfCookie !== 'string' ||
    typeof csrfHeader !== 'string' ||
    !safeStringEqual(csrfCookie, csrfHeader)
  ) {
    next(AppError.csrfFailed());
    return;
  }

  next();
}
