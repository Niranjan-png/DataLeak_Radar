import { NOTIFICATION_SEVERITIES, NOTIFICATION_TYPES } from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const notificationSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    severity: {
      type: String,
      enum: NOTIFICATION_SEVERITIES,
      default: 'INFO',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    entityType: {
      type: String,
      enum: ['ScanJob', 'Finding', 'Incident', 'DataSource', null],
      default: null,
    },
    entityId: {
      type: String,
      default: null,
      maxlength: 128,
    },
    readByUserIds: {
      type: [Schema.Types.ObjectId],
      default: [],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

notificationSchema.index({ organizationId: 1, createdAt: -1 });
notificationSchema.index({ organizationId: 1, recipientUserId: 1, createdAt: -1 });

export const NotificationModel =
  mongoose.models.Notification ?? mongoose.model('Notification', notificationSchema);
