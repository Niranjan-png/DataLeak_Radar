import { PERMISSIONS } from '@dataleak/shared';
import { Router } from 'express';
import {
  analyticsCategoriesController,
  analyticsOverviewController,
  analyticsSeverityController,
  analyticsTrendsController,
} from '../controllers/analytics.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrganization, requirePermissions } from '../middleware/rbac.js';
import { validateRequest } from '../middleware/validate.js';
import { analyticsTrendsValidator } from '../validators/analytics.validator.js';

export function createAnalyticsRouter() {
  const router = Router();

  router.use(requireAuth, requireOrganization(), requirePermissions(PERMISSIONS.ANALYTICS_READ));

  router.get('/overview', analyticsOverviewController);
  router.get('/trends', validateRequest(analyticsTrendsValidator), analyticsTrendsController);
  router.get('/categories', analyticsCategoriesController);
  router.get('/severity', analyticsSeverityController);

  return router;
}
