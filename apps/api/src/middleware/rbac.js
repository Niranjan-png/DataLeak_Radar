import {
  AUDIT_ACTIONS,
  OBJECT_ID_REGEX,
  hasAllPermissions,
  hasAnyPermission,
} from '@dataleak/shared';
import { MembershipModel, OrganizationModel } from '../models/index.js';
import { recordAuditEvent } from '../services/audit.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

/**
 * Verifies tenant isolation and loads the caller's active membership for the target organization.
 * @param {{ paramName?: string }} [options]
 */
export function requireOrganization(options = {}) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.auth) {
      throw AppError.unauthorized('Authentication required');
    }

    const rawOrganizationId = options.paramName
      ? req.params[options.paramName]
      : (req.header('x-organization-id') ?? req.auth.activeOrganizationId ?? undefined);

    if (!rawOrganizationId) {
      throw AppError.badRequest('Organization context is required (provide X-Organization-Id)');
    }

    if (!OBJECT_ID_REGEX.test(rawOrganizationId)) {
      throw AppError.badRequest('Invalid organization identifier');
    }

    const [organization, membership] = await Promise.all([
      OrganizationModel.findOne({ _id: rawOrganizationId, status: 'ACTIVE' }).lean(),
      MembershipModel.findOne({
        organizationId: rawOrganizationId,
        userId: req.auth.userId,
        status: 'ACTIVE',
      }).lean(),
    ]);

    if (!organization || !membership) {
      await recordAuditEvent({
        organizationId: organization ? organization._id.toString() : null,
        actorUserId: req.auth.userId,
        actorRole: null,
        action: AUDIT_ACTIONS.RBAC_DENIED,
        targetType: 'Organization',
        targetId: rawOrganizationId,
        outcome: 'DENIED',
        metadata: {
          reason: 'NO_ACTIVE_MEMBERSHIP',
          method: req.method,
          path: req.originalUrl,
        },
        req,
      });

      throw AppError.forbidden('You do not have access to this organization');
    }

    req.orgContext = {
      organizationId: organization._id.toString(),
      organizationName: organization.name,
      organizationSlug: organization.slug,
      membershipId: membership._id.toString(),
      role: membership.role,
    };

    next();
  });
}

export function requirePermissions(...permissions) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.auth) {
      throw AppError.unauthorized('Authentication required');
    }
    if (!req.orgContext) {
      throw AppError.forbidden('Organization context is required');
    }

    if (!hasAllPermissions(req.orgContext.role, permissions)) {
      await recordAuditEvent({
        organizationId: req.orgContext.organizationId,
        actorUserId: req.auth.userId,
        actorRole: req.orgContext.role,
        action: AUDIT_ACTIONS.RBAC_DENIED,
        targetType: 'Route',
        targetId: req.originalUrl,
        outcome: 'DENIED',
        metadata: {
          requiredPermissions: permissions,
          role: req.orgContext.role,
          method: req.method,
        },
        req,
      });

      throw AppError.forbidden('Insufficient permissions for this action');
    }

    next();
  });
}

export function requireAnyPermission(...permissions) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.auth) {
      throw AppError.unauthorized('Authentication required');
    }
    if (!req.orgContext) {
      throw AppError.forbidden('Organization context is required');
    }

    if (!hasAnyPermission(req.orgContext.role, permissions)) {
      await recordAuditEvent({
        organizationId: req.orgContext.organizationId,
        actorUserId: req.auth.userId,
        actorRole: req.orgContext.role,
        action: AUDIT_ACTIONS.RBAC_DENIED,
        targetType: 'Route',
        targetId: req.originalUrl,
        outcome: 'DENIED',
        metadata: {
          anyOfPermissions: permissions,
          role: req.orgContext.role,
          method: req.method,
        },
        req,
      });

      throw AppError.forbidden('Insufficient permissions for this action');
    }

    next();
  });
}
