import {
  deleteOrganizationSource,
  getOrganizationSourceById,
  listOrganizationSources,
  listSourceScanHistory,
  uploadDocumentSource,
} from '../services/source.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const listSourcesController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await listOrganizationSources({
    organizationId: req.orgContext.organizationId,
    query: req.query,
  });
  sendSuccess(req, res, { sources: result.sources }, 200, result.meta);
});

export const uploadSourceController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const source = await uploadDocumentSource({
    organizationId: req.orgContext.organizationId,
    userId: req.auth.userId,
    role: req.orgContext.role,
    file: req.file,
    name: req.body?.name,
    req,
  });
  sendSuccess(req, res, { source }, 201);
});

export const getSourceController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const source = await getOrganizationSourceById({
    organizationId: req.orgContext.organizationId,
    sourceId: req.params.id,
  });
  sendSuccess(req, res, { source }, 200);
});

export const getSourceScansController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const scans = await listSourceScanHistory({
    organizationId: req.orgContext.organizationId,
    sourceId: req.params.id,
  });
  sendSuccess(req, res, { scans }, 200);
});

export const deleteSourceController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  await deleteOrganizationSource({
    organizationId: req.orgContext.organizationId,
    sourceId: req.params.id,
    userId: req.auth.userId,
    role: req.orgContext.role,
    req,
  });
  sendSuccess(req, res, { deleted: true }, 200);
});
