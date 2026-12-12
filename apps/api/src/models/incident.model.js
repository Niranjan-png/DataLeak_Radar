import { INCIDENT_STATUSES, SEVERITY_LEVELS } from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const incidentNoteSchema = new Schema(
  {
    authorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    noteType: { type: String, enum: ['INVESTIGATION', 'REMEDIATION'], required: true },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const incidentTimelineSchema = new Schema(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true, maxlength: 80 },
    previousValue: { type: String, default: null, maxlength: 160 },
    newValue: { type: String, default: null, maxlength: 160 },
    summary: { type: String, required: true, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const incidentSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    severity: {
      type: String,
      enum: SEVERITY_LEVELS,
      required: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'OPEN',
    },
    findingIds: [{ type: Schema.Types.ObjectId, ref: 'Finding' }],
    createdByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedToUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    remediationSummary: {
      type: String,
      default: null,
      trim: true,
      maxlength: 2000,
    },
    notes: {
      type: [incidentNoteSchema],
      default: [],
    },
    timeline: {
      type: [incidentTimelineSchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

incidentSchema.index({ organizationId: 1, createdAt: -1 });
incidentSchema.index({ organizationId: 1, status: 1, severity: 1 });
incidentSchema.index({ organizationId: 1, assignedToUserId: 1, status: 1 });
incidentSchema.index({ organizationId: 1, findingIds: 1 });

export const IncidentModel = mongoose.models.Incident ?? mongoose.model('Incident', incidentSchema);
