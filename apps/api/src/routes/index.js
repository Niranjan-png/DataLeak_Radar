import { Router } from 'express';
import { createAuthRouter } from './auth.routes.js';
import { createHealthRouter } from './health.routes.js';
import { createOrganizationRouter } from './organization.routes.js';

export function createApiV1Router(authRateLimiter) {
  const router = Router();

  router.use('/health', createHealthRouter());
  router.use('/auth', createAuthRouter(authRateLimiter));
  router.use('/organizations', createOrganizationRouter());

  return router;
}
