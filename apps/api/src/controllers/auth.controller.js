import {
  getAuthenticatedProfile,
  loginUser,
  logoutUserSession,
  refreshUserSession,
  registerUser,
  switchActiveOrganization,
} from '../services/auth.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  setAuthCookies,
  setCsrfCookie,
} from '../utils/cookies.js';
import { generateOpaqueToken } from '../utils/crypto.js';
import { sendSuccess } from '../utils/response.js';

export const getCsrfTokenController = asyncHandler((req, res) => {
  const csrfToken = generateOpaqueToken(24);
  setCsrfCookie(res, csrfToken);
  sendSuccess(req, res, { csrfToken });
});

export const registerController = asyncHandler(async (req, res) => {
  const bundle = await registerUser(req.body, req);
  setAuthCookies(res, bundle.refreshToken, bundle.csrfToken);
  sendSuccess(req, res, bundle.sessionResponse, 201);
});

export const loginController = asyncHandler(async (req, res) => {
  const bundle = await loginUser(req.body, req);
  setAuthCookies(res, bundle.refreshToken, bundle.csrfToken);
  sendSuccess(req, res, bundle.sessionResponse, 200);
});

export const refreshController = asyncHandler(async (req, res) => {
  const cookies = req.cookies;
  const rawRefreshToken =
    typeof cookies?.[REFRESH_COOKIE_NAME] === 'string' ? cookies[REFRESH_COOKIE_NAME] : undefined;

  const bundle = await refreshUserSession(rawRefreshToken, req);
  setAuthCookies(res, bundle.refreshToken, bundle.csrfToken);
  sendSuccess(req, res, bundle.sessionResponse, 200);
});

export const logoutController = asyncHandler(async (req, res) => {
  const cookies = req.cookies;
  const rawRefreshToken =
    typeof cookies?.[REFRESH_COOKIE_NAME] === 'string' ? cookies[REFRESH_COOKIE_NAME] : undefined;

  await logoutUserSession({
    sessionId: req.auth?.sessionId,
    rawRefreshToken,
    req,
  });

  clearAuthCookies(res);
  sendSuccess(req, res, { loggedOut: true }, 200);
});

export const getMeController = asyncHandler(async (req, res) => {
  if (!req.auth) {
    throw AppError.unauthorized();
  }
  const profile = await getAuthenticatedProfile(req.auth.userId, req.auth.activeOrganizationId);
  sendSuccess(req, res, profile, 200);
});

export const switchOrganizationController = asyncHandler(async (req, res) => {
  if (!req.auth) {
    throw AppError.unauthorized();
  }
  const { organizationId } = req.body;
  const result = await switchActiveOrganization({
    userId: req.auth.userId,
    sessionId: req.auth.sessionId,
    organizationId,
    req,
  });
  sendSuccess(req, res, result, 200);
});
