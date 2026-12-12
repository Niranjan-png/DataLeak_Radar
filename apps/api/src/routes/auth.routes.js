import { Router } from 'express';
import {
  getCsrfTokenController,
  getMeController,
  loginController,
  logoutController,
  refreshController,
  registerController,
  switchOrganizationController,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrfForCookieAuth } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';
import {
  loginValidator,
  registerValidator,
  switchOrganizationValidator,
} from '../validators/auth.validator.js';

export function createAuthRouter(authRateLimiter) {
  const router = Router();

  router.get('/csrf', getCsrfTokenController);
  router.post('/register', authRateLimiter, validateRequest(registerValidator), registerController);
  router.post('/login', authRateLimiter, validateRequest(loginValidator), loginController);
  router.post('/refresh', authRateLimiter, verifyCsrfForCookieAuth, refreshController);
  router.post('/logout', verifyCsrfForCookieAuth, logoutController);
  router.get('/me', requireAuth, getMeController);
  router.post(
    '/switch-organization',
    requireAuth,
    validateRequest(switchOrganizationValidator),
    switchOrganizationController,
  );

  return router;
}
