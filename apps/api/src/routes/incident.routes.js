import { PERMISSIONS } from '@dataleak/shared';
import { Router } from 'express';
import {
  addIncidentNoteController,
  createIncidentController,
  getIncidentByIdController,
  listIncidentsController,
  updateIncidentController,
} from '../controllers/incident.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrganization, requirePermissions } from '../middleware/rbac.js';
import { validateRequest } from '../middleware/validate.js';
import {
  addIncidentNoteValidator,
  createIncidentValidator,
  incidentByIdValidator,
  listIncidentsValidator,
  updateIncidentValidator,
} from '../validators/incident.validator.js';

export function createIncidentRouter() {
  const router = Router();

  router.use(requireAuth, requireOrganization());

  router.post(
    '/',
    requirePermissions(PERMISSIONS.INCIDENTS_CREATE),
    validateRequest(createIncidentValidator),
    createIncidentController,
  );

  router.get(
    '/',
    requirePermissions(PERMISSIONS.INCIDENTS_READ),
    validateRequest(listIncidentsValidator),
    listIncidentsController,
  );

  router.get(
    '/:id',
    requirePermissions(PERMISSIONS.INCIDENTS_READ),
    validateRequest(incidentByIdValidator),
    getIncidentByIdController,
  );

  router.patch(
    '/:id',
    requirePermissions(PERMISSIONS.INCIDENTS_MANAGE),
    validateRequest(updateIncidentValidator),
    updateIncidentController,
  );

  router.post(
    '/:id/notes',
    requirePermissions(PERMISSIONS.INCIDENTS_MANAGE),
    validateRequest(addIncidentNoteValidator),
    addIncidentNoteController,
  );

  return router;
}
