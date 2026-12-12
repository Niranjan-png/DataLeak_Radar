import {
  acceptInvitationSchema,
  createInvitationSchema,
  createOrganizationSchema,
  organizationIdParamSchema,
  organizationInvitationParamsSchema,
  organizationMemberParamsSchema,
  updateMemberRoleSchema,
  updateOrganizationSchema,
} from '@dataleak/shared';

export const createOrganizationValidator = {
  body: createOrganizationSchema,
};

export const organizationByIdValidator = {
  params: organizationIdParamSchema,
};

export const updateOrganizationValidator = {
  params: organizationIdParamSchema,
  body: updateOrganizationSchema,
};

export const createInvitationValidator = {
  params: organizationIdParamSchema,
  body: createInvitationSchema,
};

export const acceptInvitationValidator = {
  body: acceptInvitationSchema,
};

export const revokeInvitationValidator = {
  params: organizationInvitationParamsSchema,
};

export const updateMemberRoleValidator = {
  params: organizationMemberParamsSchema,
  body: updateMemberRoleSchema,
};

export const removeMemberValidator = {
  params: organizationMemberParamsSchema,
};
