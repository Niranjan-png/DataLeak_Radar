import {
  acceptOrganizationInvitation,
  createOrganization,
  createOrganizationInvitation,
  getOrganizationById,
  listOrganizationInvitations,
  listOrganizationMembers,
  listUserOrganizations,
  removeOrganizationMember,
  revokeOrganizationInvitation,
  updateOrganization,
  updateOrganizationMemberRole,
} from '../services/organization.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const createOrganizationController = asyncHandler(async (req, res) => {
  if (!req.auth) {
    throw AppError.unauthorized();
  }
  const org = await createOrganization({
    userId: req.auth.userId,
    sessionId: req.auth.sessionId,
    input: req.body,
    req,
  });
  sendSuccess(req, res, { organization: org }, 201);
});

export const listOrganizationsController = asyncHandler(async (req, res) => {
  if (!req.auth) {
    throw AppError.unauthorized();
  }
  const organizations = await listUserOrganizations(req.auth.userId);
  sendSuccess(req, res, { organizations }, 200);
});

export const getOrganizationController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const organization = await getOrganizationById(
    req.orgContext.organizationId,
    req.orgContext.role,
  );
  sendSuccess(req, res, { organization }, 200);
});

export const updateOrganizationController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const organization = await updateOrganization({
    organizationId: req.orgContext.organizationId,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    input: req.body,
    req,
  });
  sendSuccess(req, res, { organization }, 200);
});

export const listMembersController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const members = await listOrganizationMembers(req.orgContext.organizationId);
  sendSuccess(req, res, { members }, 200);
});

export const updateMemberRoleController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const { role } = req.body;
  const memberId = req.params.memberId;
  if (!memberId) {
    throw AppError.badRequest('Member ID is required');
  }

  const member = await updateOrganizationMemberRole({
    organizationId: req.orgContext.organizationId,
    memberId,
    newRole: role,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    req,
  });
  sendSuccess(req, res, { member }, 200);
});

export const removeMemberController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const memberId = req.params.memberId;
  if (!memberId) {
    throw AppError.badRequest('Member ID is required');
  }

  await removeOrganizationMember({
    organizationId: req.orgContext.organizationId,
    memberId,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    req,
  });
  sendSuccess(req, res, { removed: true }, 200);
});

export const createInvitationController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await createOrganizationInvitation({
    organizationId: req.orgContext.organizationId,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    input: req.body,
    req,
  });
  sendSuccess(req, res, result, 201);
});

export const listInvitationsController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const invitations = await listOrganizationInvitations(req.orgContext.organizationId);
  sendSuccess(req, res, { invitations }, 200);
});

export const revokeInvitationController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const invitationId = req.params.invitationId;
  if (!invitationId) {
    throw AppError.badRequest('Invitation ID is required');
  }

  const invitation = await revokeOrganizationInvitation({
    organizationId: req.orgContext.organizationId,
    invitationId,
    actorUserId: req.auth.userId,
    actorRole: req.orgContext.role,
    req,
  });
  sendSuccess(req, res, { invitation }, 200);
});

export const acceptInvitationController = asyncHandler(async (req, res) => {
  if (!req.auth) {
    throw AppError.unauthorized();
  }
  const { token } = req.body;
  const organization = await acceptOrganizationInvitation({
    userId: req.auth.userId,
    userEmail: req.auth.email,
    sessionId: req.auth.sessionId,
    rawToken: token,
    req,
  });
  sendSuccess(req, res, { organization }, 200);
});
