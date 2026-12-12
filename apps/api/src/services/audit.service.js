import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { AuditLogModel, UserModel } from '../models/index.js';

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|authorization|cookie|credential|apikey|api_key|privatekey|hmac/i;

function sanitizeMetadata(input) {
  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      clean[key] = '[REDACTED]';
      continue;
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      clean[key] = sanitizeMetadata(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Records an immutable security or user audit log event with automated secret redaction.
 * @param {object} input
 */
export async function recordAuditEvent(input) {
  try {
    await AuditLogModel.create({
      organizationId: input.organizationId
        ? new mongoose.Types.ObjectId(input.organizationId)
        : null,
      actorUserId: input.actorUserId ? new mongoose.Types.ObjectId(input.actorUserId) : null,
      actorRole: input.actorRole,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      outcome: input.outcome,
      metadata: sanitizeMetadata(input.metadata ?? {}),
      ipAddress: input.req?.ip?.slice(0, 128) ?? null,
      userAgent: input.req?.header('user-agent')?.slice(0, 512) ?? null,
      requestId: input.req?.requestId ?? null,
    });
  } catch (err) {
    logger.error({ err, action: input.action }, 'Failed to persist audit log event');
  }
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listOrganizationAuditLogs({ organizationId, query }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const filter = { organizationId: orgObjectId };

  if (query.action && query.action !== 'ALL') {
    filter.action = query.action;
  }
  if (query.outcome && query.outcome !== 'ALL') {
    filter.outcome = query.outcome;
  }
  if (query.targetType) {
    filter.targetType = query.targetType;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { action: regex },
      { targetType: regex },
      { targetId: regex },
      { requestId: regex },
    ];
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    AuditLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  const actorIds = [
    ...new Set(logs.map((l) => (l.actorUserId ? l.actorUserId.toString() : null)).filter(Boolean)),
  ];
  const actors =
    actorIds.length > 0
      ? await UserModel.find({ _id: { $in: actorIds } })
          .select('name email')
          .lean()
      : [];
  const actorMap = new Map(
    actors.map((u) => [u._id.toString(), { id: u._id.toString(), name: u.name, email: u.email }]),
  );

  return {
    auditLogs: logs.map((log) => {
      const actorId = log.actorUserId ? log.actorUserId.toString() : null;
      return {
        id: log._id.toString(),
        organizationId: log.organizationId ? log.organizationId.toString() : null,
        actorUserId: actorId,
        actor: actorId
          ? (actorMap.get(actorId) ?? { id: actorId, name: 'User', email: null })
          : null,
        actorRole: log.actorRole ?? null,
        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId ?? null,
        outcome: log.outcome,
        metadata: sanitizeMetadata(log.metadata ?? {}),
        requestId: log.requestId ?? null,
        createdAt: log.createdAt.toISOString(),
      };
    }),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
