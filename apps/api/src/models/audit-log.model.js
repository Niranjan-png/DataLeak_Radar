import { ORG_ROLES } from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const auditLogSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorRole: {
      type: String,
      enum: [...ORG_ROLES, null],
      default: null,
    },
    action: {
      type: String,
      required: true,
      maxlength: 100,
    },
    targetType: {
      type: String,
      required: true,
      maxlength: 80,
    },
    targetId: {
      type: String,
      default: null,
      maxlength: 128,
    },
    outcome: {
      type: String,
      enum: ['SUCCESS', 'FAILURE', 'DENIED'],
      required: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: null,
      maxlength: 128,
    },
    userAgent: {
      type: String,
      default: null,
      maxlength: 512,
    },
    requestId: {
      type: String,
      default: null,
      maxlength: 128,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

auditLogSchema.index({ organizationId: 1, createdAt: -1 });
auditLogSchema.index({ organizationId: 1, action: 1, createdAt: -1 });
auditLogSchema.index({ actorUserId: 1, createdAt: -1 });

export const AuditLogModel = mongoose.models.AuditLog ?? mongoose.model('AuditLog', auditLogSchema);
