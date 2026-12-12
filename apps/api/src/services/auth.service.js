import { AUDIT_ACTIONS, toSlug } from '@dataleak/shared';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { MembershipModel, OrganizationModel, SessionModel, UserModel } from '../models/index.js';
import { AppError } from '../utils/app-error.js';
import {
  constantTimeEqualHex,
  generateOpaqueToken,
  hashPassword,
  hmacToken,
  signAccessToken,
  verifyPassword,
} from '../utils/crypto.js';
import { recordAuditEvent } from './audit.service.js';

// Precomputed bcrypt hash used for constant-time rejection when user is not found.
const DUMMY_PASSWORD_HASH = '$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

function toAuthUserDto(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    isEmailVerified: user.isEmailVerified,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

async function generateAvailableOrganizationSlug(name) {
  const base = toSlug(name) || 'organization';
  const existing = await OrganizationModel.exists({ slug: base });
  if (!existing) {
    return base;
  }

  for (let i = 0; i < 5; i += 1) {
    const suffix = generateOpaqueToken(3);
    const candidate = `${base.slice(0, 56)}-${suffix}`;
    const taken = await OrganizationModel.exists({ slug: candidate });
    if (!taken) {
      return candidate;
    }
  }

  return `${base.slice(0, 48)}-${Date.now().toString(36)}`;
}

export async function getUserOrganizationMemberships(userId) {
  const memberships = await MembershipModel.find({
    userId: new mongoose.Types.ObjectId(userId),
    status: 'ACTIVE',
  })
    .populate({
      path: 'organizationId',
      match: { status: 'ACTIVE' },
      select: 'name slug status',
    })
    .sort({ joinedAt: 1 })
    .lean();

  const result = [];
  for (const membership of memberships) {
    if (!membership.organizationId) {
      continue;
    }
    result.push({
      organizationId: membership.organizationId._id.toString(),
      organizationName: membership.organizationId.name,
      organizationSlug: membership.organizationId.slug,
      role: membership.role,
      status: membership.status,
    });
  }

  return result;
}

function computeRefreshExpiry() {
  return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

async function createUserSession({ userId, activeOrganizationId, req }) {
  const sessionId = new mongoose.Types.ObjectId();
  const refreshSecret = generateOpaqueToken(32);
  const csrfToken = generateOpaqueToken(24);
  const refreshTokenHash = hmacToken(refreshSecret);

  await SessionModel.create({
    _id: sessionId,
    userId,
    activeOrganizationId,
    refreshTokenHash,
    status: 'ACTIVE',
    expiresAt: computeRefreshExpiry(),
    userAgent: req?.header('user-agent')?.slice(0, 512) ?? null,
    ipAddress: req?.ip?.slice(0, 128) ?? null,
    lastUsedAt: new Date(),
  });

  return {
    sessionId: sessionId.toString(),
    rawRefreshToken: `${sessionId.toString()}.${refreshSecret}`,
    csrfToken,
  };
}

export async function registerUser(input, req) {
  const existingUser = await UserModel.exists({ email: input.email });
  if (existingUser) {
    throw AppError.conflict('An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    passwordHash,
    isEmailVerified: false,
    status: 'ACTIVE',
    lastLoginAt: new Date(),
  });

  let createdOrgId = null;

  try {
    if (input.organizationName) {
      const slug = await generateAvailableOrganizationSlug(input.organizationName);
      const organization = await OrganizationModel.create({
        name: input.organizationName,
        slug,
        description: null,
        status: 'ACTIVE',
        createdByUserId: user._id,
      });
      createdOrgId = organization._id;

      await MembershipModel.create({
        organizationId: organization._id,
        userId: user._id,
        role: 'ADMIN',
        status: 'ACTIVE',
        invitedByUserId: null,
        joinedAt: new Date(),
      });
    }

    const { sessionId, rawRefreshToken, csrfToken } = await createUserSession({
      userId: user._id,
      activeOrganizationId: createdOrgId,
      req,
    });

    const organizations = await getUserOrganizationMemberships(user._id.toString());
    const activeOrgIdString = createdOrgId ? createdOrgId.toString() : null;
    const { token: accessToken, expiresInSeconds } = signAccessToken({
      sub: user._id.toString(),
      sid: sessionId,
      orgId: activeOrgIdString,
    });

    await recordAuditEvent({
      organizationId: activeOrgIdString,
      actorUserId: user._id.toString(),
      actorRole: activeOrgIdString ? 'ADMIN' : null,
      action: AUDIT_ACTIONS.USER_REGISTERED,
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'SUCCESS',
      metadata: {
        withInitialOrganization: Boolean(input.organizationName),
      },
      req,
    });

    if (activeOrgIdString) {
      await recordAuditEvent({
        organizationId: activeOrgIdString,
        actorUserId: user._id.toString(),
        actorRole: 'ADMIN',
        action: AUDIT_ACTIONS.ORG_CREATED,
        targetType: 'Organization',
        targetId: activeOrgIdString,
        outcome: 'SUCCESS',
        metadata: { name: input.organizationName },
        req,
      });
    }

    return {
      sessionResponse: {
        accessToken,
        expiresInSeconds,
        activeOrganizationId: activeOrgIdString,
        user: toAuthUserDto(user),
        organizations,
      },
      refreshToken: rawRefreshToken,
      csrfToken,
    };
  } catch (err) {
    if (createdOrgId) {
      await MembershipModel.deleteMany({ organizationId: createdOrgId, userId: user._id });
      await OrganizationModel.deleteOne({ _id: createdOrgId });
    }
    await SessionModel.deleteMany({ userId: user._id });
    await UserModel.deleteOne({ _id: user._id });
    throw err;
  }
}

export async function loginUser(input, req) {
  const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');

  if (!user) {
    await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
    await recordAuditEvent({
      organizationId: null,
      actorUserId: null,
      actorRole: null,
      action: AUDIT_ACTIONS.USER_LOGIN_FAILED,
      targetType: 'User',
      targetId: null,
      outcome: 'FAILURE',
      metadata: { reason: 'INVALID_CREDENTIALS' },
      req,
    });
    throw AppError.unauthorized('Invalid email or password');
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches || user.status !== 'ACTIVE') {
    await recordAuditEvent({
      organizationId: null,
      actorUserId: user._id.toString(),
      actorRole: null,
      action: AUDIT_ACTIONS.USER_LOGIN_FAILED,
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'FAILURE',
      metadata: {
        reason: user.status !== 'ACTIVE' ? 'USER_DISABLED' : 'INVALID_CREDENTIALS',
      },
      req,
    });
    throw AppError.unauthorized('Invalid email or password');
  }

  const organizations = await getUserOrganizationMemberships(user._id.toString());

  let activeOrgId = null;
  let activeRole = null;

  if (input.organizationId) {
    const requestedMembership = organizations.find(
      (org) => org.organizationId === input.organizationId,
    );
    if (!requestedMembership) {
      throw AppError.forbidden('You do not have access to the requested organization');
    }
    activeOrgId = requestedMembership.organizationId;
    activeRole = requestedMembership.role;
  } else if (organizations[0]) {
    activeOrgId = organizations[0].organizationId;
    activeRole = organizations[0].role;
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { sessionId, rawRefreshToken, csrfToken } = await createUserSession({
    userId: user._id,
    activeOrganizationId: activeOrgId ? new mongoose.Types.ObjectId(activeOrgId) : null,
    req,
  });

  const { token: accessToken, expiresInSeconds } = signAccessToken({
    sub: user._id.toString(),
    sid: sessionId,
    orgId: activeOrgId,
  });

  await recordAuditEvent({
    organizationId: activeOrgId,
    actorUserId: user._id.toString(),
    actorRole: activeRole,
    action: AUDIT_ACTIONS.USER_LOGIN,
    targetType: 'Session',
    targetId: sessionId,
    outcome: 'SUCCESS',
    metadata: {},
    req,
  });

  return {
    sessionResponse: {
      accessToken,
      expiresInSeconds,
      activeOrganizationId: activeOrgId,
      user: toAuthUserDto(user),
      organizations,
    },
    refreshToken: rawRefreshToken,
    csrfToken,
  };
}

function parseRawRefreshToken(rawToken) {
  if (!rawToken) {
    throw AppError.unauthorized('Refresh token is missing');
  }
  const dotIndex = rawToken.indexOf('.');
  if (dotIndex <= 0 || dotIndex >= rawToken.length - 1) {
    throw AppError.unauthorized('Invalid refresh token format');
  }

  const sessionId = rawToken.slice(0, dotIndex);
  const secret = rawToken.slice(dotIndex + 1);

  if (!mongoose.Types.ObjectId.isValid(sessionId) || secret.length < 16) {
    throw AppError.unauthorized('Invalid refresh token');
  }

  return { sessionId, secret };
}

export async function refreshUserSession(rawRefreshToken, req) {
  const { sessionId, secret } = parseRawRefreshToken(rawRefreshToken);

  const session = await SessionModel.findById(sessionId).select('+refreshTokenHash');
  if (!session || session.status !== 'ACTIVE' || session.expiresAt <= new Date()) {
    throw AppError.unauthorized('Refresh session is invalid or has expired');
  }

  const incomingHash = hmacToken(secret);
  const hashMatches = constantTimeEqualHex(incomingHash, session.refreshTokenHash);

  if (!hashMatches) {
    await SessionModel.updateOne(
      { _id: session._id },
      {
        $set: {
          status: 'REVOKED',
          revokedAt: new Date(),
          revokedReason: 'TOKEN_REUSE_DETECTED',
        },
      },
    );

    await recordAuditEvent({
      organizationId: session.activeOrganizationId ? session.activeOrganizationId.toString() : null,
      actorUserId: session.userId.toString(),
      actorRole: null,
      action: AUDIT_ACTIONS.TOKEN_REUSE_DETECTED,
      targetType: 'Session',
      targetId: session._id.toString(),
      outcome: 'FAILURE',
      metadata: { reason: 'REFRESH_TOKEN_MISMATCH' },
      req,
    });

    throw AppError.unauthorized('Session revoked due to refresh token reuse detection');
  }

  const user = await UserModel.findOne({ _id: session.userId, status: 'ACTIVE' }).lean();
  if (!user) {
    throw AppError.unauthorized('User account is inactive or no longer exists');
  }

  const nextSecret = generateOpaqueToken(32);
  const nextHash = hmacToken(nextSecret);
  const nextExpiry = computeRefreshExpiry();
  const csrfToken = generateOpaqueToken(24);

  const rotatedSession = await SessionModel.findOneAndUpdate(
    {
      _id: session._id,
      status: 'ACTIVE',
      refreshTokenHash: incomingHash,
    },
    {
      $set: {
        refreshTokenHash: nextHash,
        expiresAt: nextExpiry,
        lastUsedAt: new Date(),
        ipAddress: req?.ip?.slice(0, 128) ?? session.ipAddress,
        userAgent: req?.header('user-agent')?.slice(0, 512) ?? session.userAgent,
      },
    },
    { new: true },
  );

  if (!rotatedSession) {
    await SessionModel.updateOne(
      { _id: session._id },
      {
        $set: {
          status: 'REVOKED',
          revokedAt: new Date(),
          revokedReason: 'CONCURRENT_REFRESH_DETECTED',
        },
      },
    );
    throw AppError.unauthorized('Session revoked due to concurrent refresh');
  }

  const organizations = await getUserOrganizationMemberships(user._id.toString());
  let activeOrgId = rotatedSession.activeOrganizationId
    ? rotatedSession.activeOrganizationId.toString()
    : null;

  const activeMembership = activeOrgId
    ? organizations.find((org) => org.organizationId === activeOrgId)
    : undefined;

  if (activeOrgId && !activeMembership) {
    activeOrgId = organizations[0]?.organizationId ?? null;
    await SessionModel.updateOne(
      { _id: rotatedSession._id },
      {
        $set: {
          activeOrganizationId: activeOrgId ? new mongoose.Types.ObjectId(activeOrgId) : null,
        },
      },
    );
  }

  const { token: accessToken, expiresInSeconds } = signAccessToken({
    sub: user._id.toString(),
    sid: rotatedSession._id.toString(),
    orgId: activeOrgId,
  });

  await recordAuditEvent({
    organizationId: activeOrgId,
    actorUserId: user._id.toString(),
    actorRole: activeMembership?.role ?? null,
    action: AUDIT_ACTIONS.TOKEN_REFRESHED,
    targetType: 'Session',
    targetId: rotatedSession._id.toString(),
    outcome: 'SUCCESS',
    metadata: {},
    req,
  });

  return {
    sessionResponse: {
      accessToken,
      expiresInSeconds,
      activeOrganizationId: activeOrgId,
      user: toAuthUserDto(user),
      organizations,
    },
    refreshToken: `${rotatedSession._id.toString()}.${nextSecret}`,
    csrfToken,
  };
}

export async function logoutUserSession({ sessionId, rawRefreshToken, req }) {
  if (sessionId) {
    const session = await SessionModel.findOneAndUpdate(
      { _id: sessionId, status: 'ACTIVE' },
      {
        $set: {
          status: 'REVOKED',
          revokedAt: new Date(),
          revokedReason: 'USER_LOGOUT',
        },
      },
      { new: true },
    );

    if (session) {
      await recordAuditEvent({
        organizationId: session.activeOrganizationId
          ? session.activeOrganizationId.toString()
          : null,
        actorUserId: session.userId.toString(),
        actorRole: null,
        action: AUDIT_ACTIONS.USER_LOGOUT,
        targetType: 'Session',
        targetId: session._id.toString(),
        outcome: 'SUCCESS',
        metadata: {},
        req,
      });
    }
    return;
  }

  if (rawRefreshToken) {
    try {
      const { sessionId: parsedSessionId, secret } = parseRawRefreshToken(rawRefreshToken);
      const session = await SessionModel.findById(parsedSessionId).select('+refreshTokenHash');
      if (
        session &&
        session.status === 'ACTIVE' &&
        constantTimeEqualHex(hmacToken(secret), session.refreshTokenHash)
      ) {
        session.status = 'REVOKED';
        session.revokedAt = new Date();
        session.revokedReason = 'USER_LOGOUT';
        await session.save();

        await recordAuditEvent({
          organizationId: session.activeOrganizationId
            ? session.activeOrganizationId.toString()
            : null,
          actorUserId: session.userId.toString(),
          actorRole: null,
          action: AUDIT_ACTIONS.USER_LOGOUT,
          targetType: 'Session',
          targetId: session._id.toString(),
          outcome: 'SUCCESS',
          metadata: {},
          req,
        });
      }
    } catch {
      // Logout remains idempotent when cookie is malformed or already expired.
    }
  }
}

export async function getAuthenticatedProfile(userId, activeOrganizationId) {
  const user = await UserModel.findOne({ _id: userId, status: 'ACTIVE' }).lean();
  if (!user) {
    throw AppError.unauthorized('User not found or inactive');
  }

  const organizations = await getUserOrganizationMemberships(userId);
  const resolvedActiveOrgId =
    activeOrganizationId && organizations.some((org) => org.organizationId === activeOrganizationId)
      ? activeOrganizationId
      : (organizations[0]?.organizationId ?? null);

  return {
    user: toAuthUserDto(user),
    activeOrganizationId: resolvedActiveOrgId,
    organizations,
  };
}

export async function switchActiveOrganization({ userId, sessionId, organizationId, req }) {
  const [user, organizations] = await Promise.all([
    UserModel.findOne({ _id: userId, status: 'ACTIVE' }).lean(),
    getUserOrganizationMemberships(userId),
  ]);

  if (!user) {
    throw AppError.unauthorized('User not found or inactive');
  }

  const targetMembership = organizations.find((org) => org.organizationId === organizationId);
  if (!targetMembership) {
    throw AppError.forbidden('You do not have access to this organization');
  }

  await SessionModel.updateOne(
    { _id: sessionId, userId, status: 'ACTIVE' },
    { $set: { activeOrganizationId: new mongoose.Types.ObjectId(organizationId) } },
  );

  const { token: accessToken, expiresInSeconds } = signAccessToken({
    sub: userId,
    sid: sessionId,
    orgId: organizationId,
  });

  await recordAuditEvent({
    organizationId,
    actorUserId: userId,
    actorRole: targetMembership.role,
    action: AUDIT_ACTIONS.ORG_SWITCHED,
    targetType: 'Organization',
    targetId: organizationId,
    outcome: 'SUCCESS',
    metadata: {},
    req,
  });

  return {
    accessToken,
    expiresInSeconds,
    activeOrganizationId: organizationId,
    user: toAuthUserDto(user),
    organizations,
  };
}
