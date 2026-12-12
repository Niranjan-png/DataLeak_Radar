import { AUDIT_ACTIONS, toSlug } from '@dataleak/shared';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  InvitationModel,
  MembershipModel,
  OrganizationModel,
  SessionModel,
  UserModel,
} from '../models/index.js';
import { AppError } from '../utils/app-error.js';
import { generateOpaqueToken, hmacToken } from '../utils/crypto.js';
import { recordAuditEvent } from './audit.service.js';

function toOrganizationDto(org, role) {
  return {
    id: org._id.toString(),
    name: org.name,
    slug: org.slug,
    description: org.description ?? null,
    role,
    createdAt: org.createdAt.toISOString(),
    updatedAt: org.updatedAt.toISOString(),
  };
}

function toInvitationDto(invitation) {
  return {
    id: invitation._id.toString(),
    organizationId: invitation.organizationId.toString(),
    email: invitation.email,
    role: invitation.role,
    status: invitation.status,
    invitedByUserId: invitation.invitedByUserId.toString(),
    expiresAt: invitation.expiresAt.toISOString(),
    createdAt: invitation.createdAt.toISOString(),
  };
}

async function resolveUniqueSlug(name, explicitSlug) {
  if (explicitSlug) {
    const exists = await OrganizationModel.exists({ slug: explicitSlug });
    if (exists) {
      throw AppError.conflict('Organization slug is already in use');
    }
    return explicitSlug;
  }

  const base = toSlug(name) || 'organization';
  if (!(await OrganizationModel.exists({ slug: base }))) {
    return base;
  }

  for (let i = 0; i < 5; i += 1) {
    const candidate = `${base.slice(0, 56)}-${generateOpaqueToken(3)}`;
    if (!(await OrganizationModel.exists({ slug: candidate }))) {
      return candidate;
    }
  }

  return `${base.slice(0, 48)}-${Date.now().toString(36)}`;
}

export async function createOrganization({ userId, sessionId, input, req }) {
  const slug = await resolveUniqueSlug(input.name, input.slug);

  const organization = await OrganizationModel.create({
    name: input.name,
    slug,
    description: input.description ?? null,
    status: 'ACTIVE',
    createdByUserId: new mongoose.Types.ObjectId(userId),
  });

  try {
    await MembershipModel.create({
      organizationId: organization._id,
      userId: new mongoose.Types.ObjectId(userId),
      role: 'ADMIN',
      status: 'ACTIVE',
      invitedByUserId: null,
      joinedAt: new Date(),
    });
  } catch (err) {
    await OrganizationModel.deleteOne({ _id: organization._id });
    throw err;
  }

  await SessionModel.updateOne(
    { _id: sessionId, userId, activeOrganizationId: null },
    { $set: { activeOrganizationId: organization._id } },
  );

  await recordAuditEvent({
    organizationId: organization._id.toString(),
    actorUserId: userId,
    actorRole: 'ADMIN',
    action: AUDIT_ACTIONS.ORG_CREATED,
    targetType: 'Organization',
    targetId: organization._id.toString(),
    outcome: 'SUCCESS',
    metadata: { name: organization.name, slug: organization.slug },
    req,
  });

  return toOrganizationDto(organization, 'ADMIN');
}

export async function listUserOrganizations(userId) {
  const memberships = await MembershipModel.find({
    userId: new mongoose.Types.ObjectId(userId),
    status: 'ACTIVE',
  })
    .populate({
      path: 'organizationId',
      match: { status: 'ACTIVE' },
    })
    .sort({ joinedAt: 1 })
    .lean();

  const organizations = [];
  for (const membership of memberships) {
    if (!membership.organizationId) {
      continue;
    }
    organizations.push(toOrganizationDto(membership.organizationId, membership.role));
  }

  return organizations;
}

export async function getOrganizationById(organizationId, role) {
  const org = await OrganizationModel.findOne({ _id: organizationId, status: 'ACTIVE' }).lean();
  if (!org) {
    throw AppError.notFound('Organization not found');
  }
  return toOrganizationDto(org, role);
}

export async function updateOrganization({ organizationId, actorUserId, actorRole, input, req }) {
  const updates = {};
  if (input.name !== undefined) {
    updates.name = input.name;
  }
  if (input.description !== undefined) {
    updates.description = input.description;
  }

  const updated = await OrganizationModel.findOneAndUpdate(
    { _id: organizationId, status: 'ACTIVE' },
    { $set: updates },
    { new: true, runValidators: true },
  ).lean();

  if (!updated) {
    throw AppError.notFound('Organization not found');
  }

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.ORG_UPDATED,
    targetType: 'Organization',
    targetId: organizationId,
    outcome: 'SUCCESS',
    metadata: { updatedFields: Object.keys(updates) },
    req,
  });

  return toOrganizationDto(updated, actorRole);
}

export async function listOrganizationMembers(organizationId) {
  const memberships = await MembershipModel.find({
    organizationId: new mongoose.Types.ObjectId(organizationId),
  })
    .populate({
      path: 'userId',
      select: 'name email status',
    })
    .sort({ joinedAt: 1 })
    .lean();

  const members = [];
  for (const m of memberships) {
    if (!m.userId) {
      continue;
    }
    members.push({
      id: m._id.toString(),
      organizationId: m.organizationId.toString(),
      userId: m.userId._id.toString(),
      name: m.userId.name,
      email: m.userId.email,
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt.toISOString(),
    });
  }

  return members;
}

export async function updateOrganizationMemberRole({
  organizationId,
  memberId,
  newRole,
  actorUserId,
  actorRole,
  req,
}) {
  const targetMembership = await MembershipModel.findOne({
    _id: memberId,
    organizationId,
  });

  if (!targetMembership) {
    throw AppError.notFound('Organization member not found');
  }

  if (targetMembership.role === 'ADMIN' && newRole !== 'ADMIN') {
    const adminCount = await MembershipModel.countDocuments({
      organizationId,
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    if (adminCount <= 1) {
      throw AppError.badRequest('Cannot demote the last active organization administrator');
    }
  }

  const previousRole = targetMembership.role;
  targetMembership.role = newRole;
  await targetMembership.save();

  const user = await UserModel.findById(targetMembership.userId).select('name email').lean();

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.MEMBER_ROLE_UPDATED,
    targetType: 'Membership',
    targetId: targetMembership._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      targetUserId: targetMembership.userId.toString(),
      previousRole,
      newRole,
    },
    req,
  });

  return {
    id: targetMembership._id.toString(),
    organizationId: targetMembership.organizationId.toString(),
    userId: targetMembership.userId.toString(),
    name: user?.name ?? 'Unknown User',
    email: user?.email ?? '',
    role: targetMembership.role,
    status: targetMembership.status,
    joinedAt: targetMembership.joinedAt.toISOString(),
  };
}

export async function removeOrganizationMember({
  organizationId,
  memberId,
  actorUserId,
  actorRole,
  req,
}) {
  const targetMembership = await MembershipModel.findOne({
    _id: memberId,
    organizationId,
  });

  if (!targetMembership) {
    throw AppError.notFound('Organization member not found');
  }

  if (targetMembership.role === 'ADMIN' && targetMembership.status === 'ACTIVE') {
    const adminCount = await MembershipModel.countDocuments({
      organizationId,
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    if (adminCount <= 1) {
      throw AppError.badRequest('Cannot remove the last active organization administrator');
    }
  }

  await MembershipModel.deleteOne({ _id: targetMembership._id, organizationId });

  await SessionModel.updateMany(
    {
      userId: targetMembership.userId,
      activeOrganizationId: new mongoose.Types.ObjectId(organizationId),
      status: 'ACTIVE',
    },
    { $set: { activeOrganizationId: null } },
  );

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.MEMBER_REMOVED,
    targetType: 'Membership',
    targetId: targetMembership._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      removedUserId: targetMembership.userId.toString(),
      removedRole: targetMembership.role,
    },
    req,
  });
}

export async function createOrganizationInvitation({
  organizationId,
  actorUserId,
  actorRole,
  input,
  req,
}) {
  const normalizedEmail = input.email.toLowerCase();

  const existingUser = await UserModel.findOne({ email: normalizedEmail }).select('_id').lean();
  if (existingUser) {
    const existingMembership = await MembershipModel.exists({
      organizationId,
      userId: existingUser._id,
    });
    if (existingMembership) {
      throw AppError.conflict('User is already a member of this organization');
    }
  }

  const existingPending = await InvitationModel.exists({
    organizationId,
    email: normalizedEmail,
    status: 'PENDING',
    expiresAt: { $gt: new Date() },
  });

  if (existingPending) {
    throw AppError.conflict('An active pending invitation already exists for this email');
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hmacToken(rawToken);
  const expiresAt = new Date(Date.now() + env.INVITATION_TTL_HOURS * 60 * 60 * 1000);

  const invitation = await InvitationModel.create({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    email: normalizedEmail,
    role: input.role,
    tokenHash,
    status: 'PENDING',
    invitedByUserId: new mongoose.Types.ObjectId(actorUserId),
    expiresAt,
  });

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.MEMBER_INVITED,
    targetType: 'Invitation',
    targetId: invitation._id.toString(),
    outcome: 'SUCCESS',
    metadata: { invitedEmail: normalizedEmail, assignedRole: input.role },
    req,
  });

  return {
    invitation: toInvitationDto(invitation),
    invitationToken: rawToken,
  };
}

export async function listOrganizationInvitations(organizationId) {
  const invitations = await InvitationModel.find({
    organizationId: new mongoose.Types.ObjectId(organizationId),
  })
    .sort({ createdAt: -1 })
    .lean();

  return invitations.map(toInvitationDto);
}

export async function revokeOrganizationInvitation({
  organizationId,
  invitationId,
  actorUserId,
  actorRole,
  req,
}) {
  const invitation = await InvitationModel.findOneAndUpdate(
    {
      _id: invitationId,
      organizationId,
      status: 'PENDING',
    },
    { $set: { status: 'REVOKED' } },
    { new: true },
  ).lean();

  if (!invitation) {
    throw AppError.notFound('Pending invitation not found');
  }

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.INVITATION_REVOKED,
    targetType: 'Invitation',
    targetId: invitation._id.toString(),
    outcome: 'SUCCESS',
    metadata: { email: invitation.email },
    req,
  });

  return toInvitationDto(invitation);
}

export async function acceptOrganizationInvitation({
  userId,
  userEmail,
  sessionId,
  rawToken,
  req,
}) {
  const tokenHash = hmacToken(rawToken);
  const invitation = await InvitationModel.findOne({ tokenHash });

  if (!invitation || invitation.status !== 'PENDING') {
    throw AppError.notFound('Invitation is invalid or no longer pending');
  }

  if (invitation.expiresAt <= new Date()) {
    invitation.status = 'EXPIRED';
    await invitation.save();
    throw AppError.badRequest('Invitation has expired');
  }

  if (invitation.email !== userEmail.toLowerCase()) {
    throw AppError.forbidden('This invitation was issued for a different email address');
  }

  const organization = await OrganizationModel.findOne({
    _id: invitation.organizationId,
    status: 'ACTIVE',
  }).lean();

  if (!organization) {
    throw AppError.notFound('Organization not found or inactive');
  }

  const alreadyMember = await MembershipModel.exists({
    organizationId: invitation.organizationId,
    userId,
  });
  if (alreadyMember) {
    throw AppError.conflict('You are already a member of this organization');
  }

  const claimedInvitation = await InvitationModel.findOneAndUpdate(
    { _id: invitation._id, status: 'PENDING' },
    {
      $set: {
        status: 'ACCEPTED',
        acceptedByUserId: new mongoose.Types.ObjectId(userId),
        acceptedAt: new Date(),
      },
    },
    { new: true },
  );

  if (!claimedInvitation) {
    throw AppError.conflict('Invitation has already been processed');
  }

  await MembershipModel.create({
    organizationId: organization._id,
    userId: new mongoose.Types.ObjectId(userId),
    role: invitation.role,
    status: 'ACTIVE',
    invitedByUserId: invitation.invitedByUserId,
    joinedAt: new Date(),
  });

  await SessionModel.updateOne(
    { _id: sessionId, userId, activeOrganizationId: null },
    { $set: { activeOrganizationId: organization._id } },
  );

  await recordAuditEvent({
    organizationId: organization._id.toString(),
    actorUserId: userId,
    actorRole: invitation.role,
    action: AUDIT_ACTIONS.INVITATION_ACCEPTED,
    targetType: 'Invitation',
    targetId: invitation._id.toString(),
    outcome: 'SUCCESS',
    metadata: { assignedRole: invitation.role },
    req,
  });

  return toOrganizationDto(organization, invitation.role);
}
