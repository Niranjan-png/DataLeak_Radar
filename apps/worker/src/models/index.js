import {
  DATA_SOURCE_STATUSES,
  DATA_SOURCE_TYPES,
  EXPOSURE_CLASSIFICATIONS,
  FINDING_CATEGORIES,
  FINDING_STATUSES,
  NOTIFICATION_SEVERITIES,
  NOTIFICATION_TYPES,
  ORG_ROLES,
  SCAN_STATUSES,
  SEVERITY_LEVELS,
} from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const dataSourceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    type: { type: String, enum: DATA_SOURCE_TYPES, required: true },
    status: { type: String, enum: DATA_SOURCE_STATUSES, default: 'READY' },
    uploadedByUserId: { type: Schema.Types.ObjectId, default: null },
    document: {
      originalName: String,
      sanitizedName: String,
      extension: String,
      mimeType: String,
      sizeBytes: Number,
      sha256: String,
      storagePath: { type: String, select: false },
    },
    github: {
      repoId: Number,
      owner: String,
      repo: String,
      fullName: String,
      defaultBranch: String,
      private: Boolean,
      htmlUrl: String,
      lastCommitSha: String,
    },
    lastScanId: { type: Schema.Types.ObjectId, default: null },
    lastScannedAt: { type: Date, default: null },
    lastScanStatus: { type: String, default: null },
  },
  { timestamps: true, versionKey: false },
);

const scanJobSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true },
    sourceIds: [{ type: Schema.Types.ObjectId, required: true }],
    triggeredByUserId: { type: Schema.Types.ObjectId, required: true },
    bullJobId: { type: String, default: null },
    status: { type: String, enum: SCAN_STATUSES, default: 'QUEUED' },
    progress: { type: Number, default: 0 },
    currentStage: { type: String, default: 'QUEUED' },
    cancelRequested: { type: Boolean, default: false },
    stats: {
      sourcesTotal: { type: Number, default: 0 },
      sourcesProcessed: { type: Number, default: 0 },
      totalLines: { type: Number, default: 0 },
      totalCharacters: { type: Number, default: 0 },
      totalSegments: { type: Number, default: 0 },
      findingsCount: { type: Number, default: 0 },
    },
    sourceResults: {
      type: [
        {
          sourceId: Schema.Types.ObjectId,
          sourceName: String,
          status: String,
          lineCount: Number,
          charCount: Number,
          segmentCount: Number,
          findingsCount: Number,
          error: String,
        },
      ],
      default: [],
    },
    errorMessage: { type: String, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    durationMs: { type: Number, default: null },
  },
  { timestamps: true, versionKey: false },
);

const auditLogSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, default: null },
    actorUserId: { type: Schema.Types.ObjectId, default: null },
    actorRole: { type: String, enum: [...ORG_ROLES, null], default: null },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, default: null },
    outcome: { type: String, enum: ['SUCCESS', 'FAILURE', 'DENIED'], required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

export const DataSourceModel =
  mongoose.models.DataSource ?? mongoose.model('DataSource', dataSourceSchema);
export const ScanJobModel = mongoose.models.ScanJob ?? mongoose.model('ScanJob', scanJobSchema);
export const AuditLogModel = mongoose.models.AuditLog ?? mongoose.model('AuditLog', auditLogSchema);

const githubConnectionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true, unique: true },
    connectedByUserId: { type: Schema.Types.ObjectId, required: true },
    githubUserId: { type: Number, required: true },
    githubLogin: { type: String, required: true },
    avatarUrl: { type: String, default: null },
    scopes: { type: [String], default: [] },
    encryptedAccessToken: { type: String, required: true, select: false },
    status: { type: String, enum: ['CONNECTED', 'DISCONNECTED', 'ERROR'], default: 'CONNECTED' },
    connectedAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

export const GitHubConnectionModel =
  mongoose.models.GitHubConnection ?? mongoose.model('GitHubConnection', githubConnectionSchema);

const findingSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true },
    sourceId: { type: Schema.Types.ObjectId, required: true },
    scanId: { type: Schema.Types.ObjectId, required: true },
    lastScanId: { type: Schema.Types.ObjectId, default: null },
    scanIds: [{ type: Schema.Types.ObjectId }],
    ruleId: { type: String, required: true },
    ruleName: { type: String, required: true },
    category: { type: String, enum: FINDING_CATEGORIES, required: true },
    severity: { type: String, enum: SEVERITY_LEVELS, required: true },
    confidence: { type: Number, required: true },
    riskScore: { type: Number, required: true },
    riskBreakdown: {
      severityScore: Number,
      exposureContextScore: Number,
      confidenceScore: Number,
      impactScore: Number,
      rationale: [String],
    },
    exposureClassification: { type: String, enum: EXPOSURE_CLASSIFICATIONS, default: 'DETECTED' },
    status: { type: String, enum: FINDING_STATUSES, default: 'OPEN' },
    fingerprint: { type: String, required: true },
    filePath: { type: String, required: true },
    lineNumber: { type: Number, default: null },
    location: { type: String, default: null },
    redactedEvidence: { type: String, required: true },
    detectionExplanation: { type: String, required: true },
    remediationSuggestion: { type: String, required: true },
    assignedToUserId: { type: Schema.Types.ObjectId, default: null },
    occurrenceCount: { type: Number, default: 1 },
    firstDetectedAt: { type: Date, default: Date.now },
    lastDetectedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
    activityHistory: {
      type: [
        {
          actorUserId: Schema.Types.ObjectId,
          action: String,
          previousValue: String,
          newValue: String,
          note: String,
          createdAt: Date,
        },
      ],
      default: [],
    },
  },
  { timestamps: true, versionKey: false },
);

findingSchema.index({ organizationId: 1, fingerprint: 1 }, { unique: true });

export const FindingModel = mongoose.models.Finding ?? mongoose.model('Finding', findingSchema);

const notificationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true },
    recipientUserId: { type: Schema.Types.ObjectId, default: null },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    severity: { type: String, enum: NOTIFICATION_SEVERITIES, default: 'INFO' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    entityType: { type: String, default: null },
    entityId: { type: String, default: null },
    readByUserIds: { type: [Schema.Types.ObjectId], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

export const NotificationModel =
  mongoose.models.Notification ?? mongoose.model('Notification', notificationSchema);
