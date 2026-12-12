import { PERMISSIONS } from '@dataleak/shared';
import { Router } from 'express';
import {
  getFindingByIdController,
  getFindingsSummaryController,
  listFindingsController,
  markFalsePositiveController,
  updateFindingStatusController,
} from '../controllers/finding.controller.js';
import { requireAuth } from '../middleware/auth.js';
import {
  requireAnyPermission,
  requireOrganization,
  requirePermissions,
} from '../middleware/rbac.js';
import { validateRequest } from '../middleware/validate.js';
import {
  findingByIdValidator,
  listFindingsValidator,
  markFalsePositiveValidator,
  updateFindingStatusValidator,
} from '../validators/finding.validator.js';

export function createFindingRouter() {
  const router = Router();

  router.use(requireAuth, requireOrganization());

  router.get(
    '/summary',
    requireAnyPermission(PERMISSIONS.FINDINGS_READ, PERMISSIONS.FINDINGS_READ_ASSIGNED),
    getFindingsSummaryController,
  );

  router.get(
    '/',
    requireAnyPermission(PERMISSIONS.FINDINGS_READ, PERMISSIONS.FINDINGS_READ_ASSIGNED),
    validateRequest(listFindingsValidator),
    listFindingsController,
  );

  router.get(
    '/:id',
    requireAnyPermission(PERMISSIONS.FINDINGS_READ, PERMISSIONS.FINDINGS_READ_ASSIGNED),
    validateRequest(findingByIdValidator),
    getFindingByIdController,
  );

  router.patch(
    '/:id/status',
    requireAnyPermission(PERMISSIONS.FINDINGS_REMEDIATE, PERMISSIONS.FINDINGS_TRIAGE),
    validateRequest(updateFindingStatusValidator),
    updateFindingStatusController,
  );

  router.post(
    '/:id/false-positive',
    requirePermissions(PERMISSIONS.FINDINGS_TRIAGE),
    validateRequest(markFalsePositiveValidator),
    markFalsePositiveController,
  );

  return router;
}
