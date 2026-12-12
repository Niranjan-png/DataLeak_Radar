import { DATA_SOURCE_STATUSES, DATA_SOURCE_TYPES } from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const documentMetadataSchema = new Schema(
  {
    originalName: { type: String, required: true, maxlength: 255 },
    sanitizedName: { type: String, required: true, maxlength: 255 },
    extension: { type: String, required: true, maxlength: 16 },
    mimeType: { type: String, required: true, maxlength: 160 },
    sizeBytes: { type: Number, required: true, min: 1 },
    sha256: { type: String, required: true, maxlength: 64 },
    storagePath: { type: String, required: true, select: false },
  },
  { _id: false },
);

const dataSourceSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    type: {
      type: String,
      enum: DATA_SOURCE_TYPES,
      required: true,
    },
    status: {
      type: String,
      enum: DATA_SOURCE_STATUSES,
      default: 'READY',
    },
    uploadedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    document: {
      type: documentMetadataSchema,
      default: null,
    },
    github: {
      type: new Schema(
        {
          repoId: { type: Number, required: true },
          owner: { type: String, required: true, trim: true, maxlength: 120 },
          repo: { type: String, required: true, trim: true, maxlength: 120 },
          fullName: { type: String, required: true, trim: true, maxlength: 245 },
          defaultBranch: { type: String, required: true, trim: true, maxlength: 120 },
          private: { type: Boolean, default: true },
          htmlUrl: { type: String, default: null, maxlength: 500 },
          lastCommitSha: { type: String, default: null, maxlength: 80 },
        },
        { _id: false },
      ),
      default: null,
    },
    lastScanId: {
      type: Schema.Types.ObjectId,
      ref: 'ScanJob',
      default: null,
    },
    lastScannedAt: {
      type: Date,
      default: null,
    },
    lastScanStatus: {
      type: String,
      default: null,
      maxlength: 32,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

dataSourceSchema.index({ organizationId: 1, createdAt: -1 });
dataSourceSchema.index({ organizationId: 1, type: 1, status: 1 });
dataSourceSchema.index({ organizationId: 1, 'document.sha256': 1 });
dataSourceSchema.index({ organizationId: 1, 'github.repoId': 1 });
dataSourceSchema.index({ organizationId: 1, 'github.fullName': 1 });

export const DataSourceModel =
  mongoose.models.DataSource ?? mongoose.model('DataSource', dataSourceSchema);
