import { PERMISSIONS } from '@dataleak/shared';
import { Router } from 'express';
import {
  acceptInvitationController,
  createInvitationController,
  createOrganizationController,
  getOrganizationController,
  listInvitationsController,
  listMembersController,
  listOrganizationsController,
  removeMemberController,
  revokeInvitationController,
  updateMemberRoleController,
  updateOrganizationController,
} from '../controllers/organization.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrganization, requirePermissions } from '../middleware/rbac.js';
import { validateRequest } from '../middleware/validate.js';
import {
  acceptInvitationValidator,
  createInvitationValidator,
  createOrganizationValidator,
  organizationByIdValidator,
  removeMemberValidator,
  revokeInvitationValidator,
  updateMemberRoleValidator,
  updateOrganizationValidator,
} from '../validators/organization.validator.js';

export function createOrganizationRouter() {
  const router = Router();

  router.use(requireAuth);

  router.post('/', validateRequest(createOrganizationValidator), createOrganizationController);
  router.get('/', listOrganizationsController);
  router.post(
    '/invitations/accept',
    validateRequest(acceptInvitationValidator),
    acceptInvitationController,
  );

  router.get(
    '/:id',
    validateRequest(organizationByIdValidator),
    requireOrganization({ paramName: 'id' }),
    requirePermissions(PERMISSIONS.ORG_READ),
    getOrganizationController,
  );

  router.patch(
    '/:id',
    validateRequest(updateOrganizationValidator),
    requireOrganization({ paramName: 'id' }),
    requirePermissions(PERMISSIONS.ORG_UPDATE),
    updateOrganizationController,
  );

  router.get(
    '/:id/members',
    validateRequest(organizationByIdValidator),
    requireOrganization({ paramName: 'id' }),
    requirePermissions(PERMISSIONS.ORG_MEMBERS_READ),
    listMembersController,
  );

  router.patch(
    '/:id/members/:memberId',
    validateRequest(updateMemberRoleValidator),
    requireOrganization({ paramName: 'id' }),
    requirePermissions(PERMISSIONS.ORG_MEMBERS_MANAGE),
    updateMemberRoleController,
  );

  router.delete(
    '/:id/members/:memberId',
    validateRequest(removeMemberValidator),
    requireOrganization({ paramName: 'id' }),
    requirePermissions(PERMISSIONS.ORG_MEMBERS_MANAGE),
    removeMemberController,
  );

  router.post(
    '/:id/invitations',
    validateRequest(createInvitationValidator),
    requireOrganization({ paramName: 'id' }),
    requirePermissions(PERMISSIONS.ORG_INVITATIONS_MANAGE),
    createInvitationController,
  );

  router.get(
    '/:id/invitations',
    validateRequest(organizationByIdValidator),
    requireOrganization({ paramName: 'id' }),
    requirePermissions(PERMISSIONS.ORG_INVITATIONS_READ),
    listInvitationsController,
  );

  router.delete(
    '/:id/invitations/:invitationId',
    validateRequest(revokeInvitationValidator),
    requireOrganization({ paramName: 'id' }),
    requirePermissions(PERMISSIONS.ORG_INVITATIONS_MANAGE),
    revokeInvitationController,
  );

  return router;
}
