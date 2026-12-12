import {
  EXPOSURE_CLASSIFICATIONS,
  FINDING_CATEGORIES,
  FINDING_STATUSES,
  SEVERITY_LEVELS,
} from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const activityEntrySchema = new Schema(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true, maxlength: 80 },
    previousValue: { type: String, default: null, maxlength: 120 },
    newValue: { type: String, default: null, maxlength: 120 },
    note: { type: String, default: null, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const riskBreakdownSchema = new Schema(
  {
    severityScore: { type: Number, required: true, min: 0, max: 40 },
    exposureContextScore: { type: Number, required: true, min: 0, max: 20 },
    confidenceScore: { type: Number, required: true, min: 0, max: 25 },
    impactScore: { type: Number, required: true, min: 0, max: 15 },
    rationale: { type: [String], default: [] },
  },
  { _id: false },
);

const findingSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    sourceId: {
      type: Schema.Types.ObjectId,
      ref: 'DataSource',
      required: true,
    },
    scanId: {
      type: Schema.Types.ObjectId,
      ref: 'ScanJob',
      required: true,
    },
    lastScanId: {
      type: Schema.Types.ObjectId,
      ref: 'ScanJob',
      default: null,
    },
    scanIds: [{ type: Schema.Types.ObjectId, ref: 'ScanJob' }],
    ruleId: { type: String, required: true, maxlength: 80 },
    ruleName: { type: String, required: true, maxlength: 160 },
    category: { type: String, enum: FINDING_CATEGORIES, required: true },
    severity: { type: String, enum: SEVERITY_LEVELS, required: true },
    confidence: { type: Number, required: true, min: 0, max: 100 },
    riskScore: { type: Number, required: true, min: 0, max: 100 },
    riskBreakdown: { type: riskBreakdownSchema, required: true },
    exposureClassification: {
      type: String,
      enum: EXPOSURE_CLASSIFICATIONS,
      default: 'DETECTED',
    },
    status: {
      type: String,
      enum: FINDING_STATUSES,
      default: 'OPEN',
    },
    fingerprint: { type: String, required: true, maxlength: 128 },
    filePath: { type: String, required: true, maxlength: 500 },
    lineNumber: { type: Number, default: null },
    location: { type: String, default: null, maxlength: 200 },
    redactedEvidence: { type: String, required: true, maxlength: 500 },
    detectionExplanation: { type: String, required: true, maxlength: 1000 },
    remediationSuggestion: { type: String, required: true, maxlength: 1500 },
    assignedToUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    occurrenceCount: { type: Number, default: 1, min: 1 },
    firstDetectedAt: { type: Date, default: Date.now },
    lastDetectedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
    activityHistory: { type: [activityEntrySchema], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

findingSchema.index({ organizationId: 1, fingerprint: 1 }, { unique: true });
findingSchema.index({ organizationId: 1, status: 1, riskScore: -1 });
findingSchema.index({ organizationId: 1, severity: 1, category: 1 });
findingSchema.index({ organizationId: 1, assignedToUserId: 1, status: 1 });
findingSchema.index({ organizationId: 1, scanIds: 1 });
findingSchema.index({ organizationId: 1, sourceId: 1 });

export const FindingModel = mongoose.models.Finding ?? mongoose.model('Finding', findingSchema);
