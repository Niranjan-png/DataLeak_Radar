import { Router } from 'express';
import { createAnalyticsRouter } from './analytics.routes.js';
import { createAuditRouter } from './audit.routes.js';
import { createAuthRouter } from './auth.routes.js';
import { createFindingRouter } from './finding.routes.js';
import { createHealthRouter } from './health.routes.js';
import { createIncidentRouter } from './incident.routes.js';
import { createNotificationRouter } from './notification.routes.js';
import { createOrganizationRouter } from './organization.routes.js';
import { createScanRouter } from './scan.routes.js';
import { createSourceRouter } from './source.routes.js';

export function createApiV1Router(authRateLimiter) {
  const router = Router();

  router.use('/health', createHealthRouter());
  router.use('/auth', createAuthRouter(authRateLimiter));
  router.use('/organizations', createOrganizationRouter());
  router.use('/sources', createSourceRouter());
  router.use('/scans', createScanRouter());
  router.use('/findings', createFindingRouter());
  router.use('/incidents', createIncidentRouter());
  router.use('/analytics', createAnalyticsRouter());
  router.use('/audit-logs', createAuditRouter());
  router.use('/notifications', createNotificationRouter());

  return router;
}
