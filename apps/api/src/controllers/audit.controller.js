import { listOrganizationAuditLogs } from '../services/audit.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const listAuditLogsController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await listOrganizationAuditLogs({
    organizationId: req.orgContext.organizationId,
    query: req.query,
  });
  sendSuccess(req, res, { auditLogs: result.auditLogs }, 200, result.meta);
});
