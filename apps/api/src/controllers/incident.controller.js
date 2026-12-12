import {
  addOrganizationIncidentNote,
  createOrganizationIncident,
  getOrganizationIncidentById,
  listOrganizationIncidents,
  updateOrganizationIncident,
} from '../services/incident.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const createIncidentController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const incident = await createOrganizationIncident({
    organizationId: req.orgContext.organizationId,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    input: req.body,
    req,
  });
  sendSuccess(req, res, { incident }, 201);
});

export const listIncidentsController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await listOrganizationIncidents({
    organizationId: req.orgContext.organizationId,
    query: req.query,
  });
  sendSuccess(req, res, { incidents: result.incidents }, 200, result.meta);
});

export const getIncidentByIdController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const incident = await getOrganizationIncidentById({
    organizationId: req.orgContext.organizationId,
    incidentId: req.params.id,
  });
  sendSuccess(req, res, { incident }, 200);
});

export const updateIncidentController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const incident = await updateOrganizationIncident({
    organizationId: req.orgContext.organizationId,
    incidentId: req.params.id,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    input: req.body,
    req,
  });
  sendSuccess(req, res, { incident }, 200);
});

export const addIncidentNoteController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const incident = await addOrganizationIncidentNote({
    organizationId: req.orgContext.organizationId,
    incidentId: req.params.id,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    input: req.body,
    req,
  });
  sendSuccess(req, res, { incident }, 201);
});
