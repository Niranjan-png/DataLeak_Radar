import { env } from '../config/env.js';

export const REFRESH_COOKIE_NAME = 'dlr_refresh_token';
export const CSRF_COOKIE_NAME = 'dlr_csrf_token';

function baseCookieOptions() {
  return {
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function setAuthCookies(res, refreshToken, csrfToken) {
  const maxAgeMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: `${env.API_PREFIX}/auth`,
    maxAge: maxAgeMs,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseCookieOptions(),
    httpOnly: false,
    path: '/',
    maxAge: maxAgeMs,
  });
}

export function setCsrfCookie(res, csrfToken) {
  const maxAgeMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseCookieOptions(),
    httpOnly: false,
    path: '/',
    maxAge: maxAgeMs,
  });
}

export function clearAuthCookies(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: `${env.API_PREFIX}/auth`,
  });

  res.clearCookie(CSRF_COOKIE_NAME, {
    ...baseCookieOptions(),
    httpOnly: false,
    path: '/',
  });
}
