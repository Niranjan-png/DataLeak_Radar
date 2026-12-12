import { PERMISSIONS, hasPermission } from '@dataleak/shared';
import {
  cancelOrganizationScan,
  createAndEnqueueScan,
  getOrganizationScanById,
  getOrganizationScanFindings,
  getOrganizationScanProgress,
  listOrganizationScans,
  retryOrganizationScan,
} from '../services/scan.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const createScanController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const scan = await createAndEnqueueScan({
    organizationId: req.orgContext.organizationId,
    userId: req.auth.userId,
    role: req.orgContext.role,
    sourceIds: req.body.sourceIds,
    req,
  });
  sendSuccess(req, res, { scan }, 201);
});

export const listScansController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await listOrganizationScans({
    organizationId: req.orgContext.organizationId,
    query: req.query,
  });
  sendSuccess(req, res, { scans: result.scans }, 200, result.meta);
});

export const getScanController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const scan = await getOrganizationScanById({
    organizationId: req.orgContext.organizationId,
    scanId: req.params.id,
  });
  sendSuccess(req, res, { scan }, 200);
});

export const getScanProgressController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const progress = await getOrganizationScanProgress({
    organizationId: req.orgContext.organizationId,
    scanId: req.params.id,
  });
  sendSuccess(req, res, { progress }, 200);
});

export const cancelScanController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const scan = await cancelOrganizationScan({
    organizationId: req.orgContext.organizationId,
    scanId: req.params.id,
    userId: req.auth.userId,
    role: req.orgContext.role,
    req,
  });
  sendSuccess(req, res, { scan }, 200);
});

export const retryScanController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const scan = await retryOrganizationScan({
    organizationId: req.orgContext.organizationId,
    scanId: req.params.id,
    userId: req.auth.userId,
    role: req.orgContext.role,
    req,
  });
  sendSuccess(req, res, { scan }, 201);
});

export const getScanFindingsController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const canReadAll = hasPermission(req.orgContext.role, PERMISSIONS.FINDINGS_READ);
  const result = await getOrganizationScanFindings({
    organizationId: req.orgContext.organizationId,
    scanId: req.params.id,
    query: req.query,
    assignedUserIdOnly: canReadAll ? undefined : req.auth.userId,
  });
  sendSuccess(req, res, { findings: result.findings }, 200, result.meta);
});
