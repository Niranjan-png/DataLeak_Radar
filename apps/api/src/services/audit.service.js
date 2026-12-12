import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { AuditLogModel } from '../models/index.js';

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
