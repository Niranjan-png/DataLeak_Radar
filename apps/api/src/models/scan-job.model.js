import { SCAN_STATUSES } from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const scanSourceResultSchema = new Schema(
  {
    sourceId: { type: Schema.Types.ObjectId, ref: 'DataSource', required: true },
    sourceName: { type: String, required: true, maxlength: 200 },
    status: { type: String, enum: ['COMPLETED', 'FAILED', 'CANCELLED'], required: true },
    lineCount: { type: Number, default: 0, min: 0 },
    charCount: { type: Number, default: 0, min: 0 },
    segmentCount: { type: Number, default: 0, min: 0 },
    findingsCount: { type: Number, default: 0, min: 0 },
    error: { type: String, default: null, maxlength: 500 },
  },
  { _id: false },
);

const scanJobSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    sourceIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'DataSource',
        required: true,
      },
    ],
    triggeredByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    bullJobId: {
      type: String,
      default: null,
      maxlength: 128,
    },
    status: {
      type: String,
      enum: SCAN_STATUSES,
      default: 'QUEUED',
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    currentStage: {
      type: String,
      default: 'QUEUED',
      maxlength: 80,
    },
    cancelRequested: {
      type: Boolean,
      default: false,
    },
    stats: {
      sourcesTotal: { type: Number, default: 0, min: 0 },
      sourcesProcessed: { type: Number, default: 0, min: 0 },
      totalLines: { type: Number, default: 0, min: 0 },
      totalCharacters: { type: Number, default: 0, min: 0 },
      totalSegments: { type: Number, default: 0, min: 0 },
      findingsCount: { type: Number, default: 0, min: 0 },
    },
    sourceResults: {
      type: [scanSourceResultSchema],
      default: [],
    },
    errorMessage: {
      type: String,
      default: null,
      maxlength: 500,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    durationMs: {
      type: Number,
      default: null,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

scanJobSchema.index({ organizationId: 1, createdAt: -1 });
scanJobSchema.index({ organizationId: 1, status: 1, createdAt: -1 });

export const ScanJobModel = mongoose.models.ScanJob ?? mongoose.model('ScanJob', scanJobSchema);
