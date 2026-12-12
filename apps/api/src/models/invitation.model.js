import { INVITATION_STATUSES, ORG_ROLES } from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const invitationSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    role: {
      type: String,
      enum: ORG_ROLES,
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    status: {
      type: String,
      enum: INVITATION_STATUSES,
      default: 'PENDING',
    },
    invitedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    acceptedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

invitationSchema.index({ organizationId: 1, email: 1, status: 1 });
invitationSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
invitationSchema.index({ expiresAt: 1 });

export const InvitationModel =
  mongoose.models.Invitation ?? mongoose.model('Invitation', invitationSchema);
