import { PERMISSIONS } from '@dataleak/shared';
import { Router } from 'express';
import {
  cancelScanController,
  createScanController,
  getScanController,
  getScanFindingsController,
  getScanProgressController,
  listScansController,
  retryScanController,
} from '../controllers/scan.controller.js';
import { requireAuth } from '../middleware/auth.js';
import {
  requireAnyPermission,
  requireOrganization,
  requirePermissions,
} from '../middleware/rbac.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createScanValidator,
  listScansValidator,
  scanByIdValidator,
} from '../validators/scan.validator.js';

export function createScanRouter() {
  const router = Router();

  router.use(requireAuth, requireOrganization());

  router.post(
    '/',
    requirePermissions(PERMISSIONS.SCANS_START),
    validateRequest(createScanValidator),
    createScanController,
  );

  router.get(
    '/',
    requirePermissions(PERMISSIONS.SCANS_READ),
    validateRequest(listScansValidator),
    listScansController,
  );

  router.get(
    '/:id',
    requirePermissions(PERMISSIONS.SCANS_READ),
    validateRequest(scanByIdValidator),
    getScanController,
  );

  router.get(
    '/:id/progress',
    requirePermissions(PERMISSIONS.SCANS_READ),
    validateRequest(scanByIdValidator),
    getScanProgressController,
  );

  router.post(
    '/:id/cancel',
    requirePermissions(PERMISSIONS.SCANS_CANCEL),
    validateRequest(scanByIdValidator),
    cancelScanController,
  );

  router.post(
    '/:id/retry',
    requirePermissions(PERMISSIONS.SCANS_START),
    validateRequest(scanByIdValidator),
    retryScanController,
  );

  router.get(
    '/:id/findings',
    requireAnyPermission(PERMISSIONS.FINDINGS_READ, PERMISSIONS.FINDINGS_READ_ASSIGNED),
    validateRequest(scanByIdValidator),
    getScanFindingsController,
  );

  return router;
}
