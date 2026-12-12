import { PERMISSIONS, hasPermission } from '@dataleak/shared';
import {
  getFindingsSummary,
  getOrganizationFindingById,
  listOrganizationFindings,
  markOrganizationFindingFalsePositive,
  updateOrganizationFinding,
} from '../services/finding.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const listFindingsController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const canReadAll = hasPermission(req.orgContext.role, PERMISSIONS.FINDINGS_READ);
  const result = await listOrganizationFindings({
    organizationId: req.orgContext.organizationId,
    query: req.query,
    assignedUserIdOnly: canReadAll ? undefined : req.auth.userId,
  });
  sendSuccess(req, res, { findings: result.findings }, 200, result.meta);
});

export const getFindingsSummaryController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const canReadAll = hasPermission(req.orgContext.role, PERMISSIONS.FINDINGS_READ);
  const summary = await getFindingsSummary({
    organizationId: req.orgContext.organizationId,
    assignedUserIdOnly: canReadAll ? undefined : req.auth.userId,
  });
  sendSuccess(req, res, { summary }, 200);
});

export const getFindingByIdController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const canReadAll = hasPermission(req.orgContext.role, PERMISSIONS.FINDINGS_READ);
  const finding = await getOrganizationFindingById({
    organizationId: req.orgContext.organizationId,
    findingId: req.params.id,
    assignedUserIdOnly: canReadAll ? undefined : req.auth.userId,
  });
  sendSuccess(req, res, { finding }, 200);
});

export const updateFindingStatusController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const finding = await updateOrganizationFinding({
    organizationId: req.orgContext.organizationId,
    findingId: req.params.id,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    input: req.body,
    req,
  });
  sendSuccess(req, res, { finding }, 200);
});

export const markFalsePositiveController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const finding = await markOrganizationFindingFalsePositive({
    organizationId: req.orgContext.organizationId,
    findingId: req.params.id,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    reason: req.body.reason,
    req,
  });
  sendSuccess(req, res, { finding }, 200);
});
