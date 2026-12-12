import { PERMISSIONS } from '@dataleak/shared';
import { Router } from 'express';
import { listAuditLogsController } from '../controllers/audit.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrganization, requirePermissions } from '../middleware/rbac.js';
import { validateRequest } from '../middleware/validate.js';
import { listAuditLogsValidator } from '../validators/audit.validator.js';

export function createAuditRouter() {
  const router = Router();

  router.use(requireAuth, requireOrganization(), requirePermissions(PERMISSIONS.AUDIT_READ));

  router.get('/', validateRequest(listAuditLogsValidator), listAuditLogsController);

  return router;
}
