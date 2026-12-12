import { AUDIT_ACTIONS } from '@dataleak/shared';
import mongoose from 'mongoose';
import { cancelQueuedBullJob, enqueueScanJob } from '../config/queue.js';
import { emitScanEventToRooms } from '../config/socket.js';
import { DataSourceModel, FindingModel, ScanJobModel } from '../models/index.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { createNotification } from './notification.service.js';

export function toScanJobDto(scan) {
  return {
    id: scan._id.toString(),
    organizationId: scan.organizationId.toString(),
    sourceIds: (scan.sourceIds ?? []).map((id) => id.toString()),
    triggeredByUserId: scan.triggeredByUserId.toString(),
    status: scan.status,
    progress: scan.progress,
    currentStage: scan.currentStage,
    cancelRequested: Boolean(scan.cancelRequested),
    stats: scan.stats ?? {
      sourcesTotal: 0,
      sourcesProcessed: 0,
      totalLines: 0,
      totalCharacters: 0,
      totalSegments: 0,
      findingsCount: 0,
    },
    sourceResults: (scan.sourceResults ?? []).map((r) => ({
      sourceId: r.sourceId.toString(),
      sourceName: r.sourceName,
      status: r.status,
      lineCount: r.lineCount ?? 0,
      charCount: r.charCount ?? 0,
      segmentCount: r.segmentCount ?? 0,
      findingsCount: r.findingsCount ?? 0,
      error: r.error ?? null,
    })),
    errorMessage: scan.errorMessage ?? null,
    startedAt: scan.startedAt ? scan.startedAt.toISOString() : null,
    completedAt: scan.completedAt ? scan.completedAt.toISOString() : null,
    durationMs: scan.durationMs ?? null,
    createdAt: scan.createdAt.toISOString(),
    updatedAt: scan.updatedAt.toISOString(),
  };
}

export async function createAndEnqueueScan({
  organizationId,
  userId,
  role,
  sourceIds,
  auditAction = AUDIT_ACTIONS.SCAN_STARTED,
  req,
}) {
  const objectSourceIds = sourceIds.map((id) => new mongoose.Types.ObjectId(id));
  const sources = await DataSourceModel.find({
    _id: { $in: objectSourceIds },
    organizationId: new mongoose.Types.ObjectId(organizationId),
  }).lean();

  if (sources.length !== objectSourceIds.length) {
    throw AppError.notFound('One or more selected data sources do not exist in this organization');
  }

  if (sources.some((s) => s.status === 'DISCONNECTED')) {
    throw AppError.badRequest(
      'Cannot start scan on a disconnected source. Reconnect the repository first.',
    );
  }

  const scan = await ScanJobModel.create({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    sourceIds: objectSourceIds,
    triggeredByUserId: new mongoose.Types.ObjectId(userId),
    status: 'QUEUED',
    progress: 0,
    currentStage: 'QUEUED',
    stats: {
      sourcesTotal: sources.length,
      sourcesProcessed: 0,
      totalLines: 0,
      totalCharacters: 0,
      totalSegments: 0,
      findingsCount: 0,
    },
  });

  try {
    const { jobId } = await enqueueScanJob({
      scanId: scan._id.toString(),
      organizationId,
      sourceIds,
    });

    scan.bullJobId = jobId;
    await scan.save();
  } catch {
    scan.status = 'FAILED';
    scan.currentStage = 'ENQUEUE_FAILED';
    scan.errorMessage = 'Scan queue is unavailable (ensure Redis is running)';
    scan.completedAt = new Date();
    await scan.save();

    throw new AppError({
      statusCode: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Scan queue is currently unavailable; verify Redis connectivity',
    });
  }

  await DataSourceModel.updateMany(
    { _id: { $in: objectSourceIds }, organizationId },
    { $set: { status: 'SCANNING', lastScanId: scan._id, lastScanStatus: 'QUEUED' } },
  );

  await recordAuditEvent({
    organizationId,
    actorUserId: userId,
    actorRole: role,
    action: auditAction,
    targetType: 'ScanJob',
    targetId: scan._id.toString(),
    outcome: 'SUCCESS',
    metadata: { sourcesCount: sources.length },
    req,
  });

  const dto = toScanJobDto(scan);
  emitScanEventToRooms({
    event: 'scan:queued',
    scanId: dto.id,
    organizationId,
    status: dto.status,
    progress: dto.progress,
    currentStage: dto.currentStage,
    stats: dto.stats,
  });

  await createNotification({
    organizationId,
    type: 'SCAN_STARTED',
    severity: 'INFO',
    title: 'Scan started',
    message: `Queued scan ${dto.id.slice(-8)} across ${sources.length} data source(s).`,
    entityType: 'ScanJob',
    entityId: dto.id,
  });

  return dto;
}

export async function listOrganizationScans({ organizationId, query }) {
  const filter = {
    organizationId: new mongoose.Types.ObjectId(organizationId),
  };

  if (query.status) {
    filter.status = query.status;
  }
  if (query.sourceId) {
    filter.sourceIds = new mongoose.Types.ObjectId(query.sourceId);
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const [scans, total] = await Promise.all([
    ScanJobModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ScanJobModel.countDocuments(filter),
  ]);

  return {
    scans: scans.map(toScanJobDto),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getOrganizationScanById({ organizationId, scanId }) {
  const scan = await ScanJobModel.findOne({ _id: scanId, organizationId }).lean();
  if (!scan) {
    throw AppError.notFound('Scan job not found');
  }
  return toScanJobDto(scan);
}

export async function getOrganizationScanProgress({ organizationId, scanId }) {
  const scan = await ScanJobModel.findOne({ _id: scanId, organizationId }).lean();
  if (!scan) {
    throw AppError.notFound('Scan job not found');
  }

  return {
    id: scan._id.toString(),
    organizationId: scan.organizationId.toString(),
    status: scan.status,
    progress: scan.progress,
    currentStage: scan.currentStage,
    cancelRequested: Boolean(scan.cancelRequested),
    stats: scan.stats,
    errorMessage: scan.errorMessage ?? null,
    startedAt: scan.startedAt ? scan.startedAt.toISOString() : null,
    completedAt: scan.completedAt ? scan.completedAt.toISOString() : null,
  };
}

export async function cancelOrganizationScan({ organizationId, scanId, userId, role, req }) {
  const scan = await ScanJobModel.findOne({ _id: scanId, organizationId });
  if (!scan) {
    throw AppError.notFound('Scan job not found');
  }

  if (scan.status !== 'QUEUED' && scan.status !== 'RUNNING') {
    throw AppError.badRequest(`Cannot cancel a scan in ${scan.status} status`);
  }

  if (scan.status === 'QUEUED') {
    await cancelQueuedBullJob(scan.bullJobId);
    scan.status = 'CANCELLED';
    scan.currentStage = 'CANCELLED';
    scan.cancelRequested = true;
    scan.completedAt = new Date();
    scan.durationMs = 0;
    await scan.save();

    await DataSourceModel.updateMany(
      { _id: { $in: scan.sourceIds }, organizationId, lastScanId: scan._id },
      { $set: { status: 'READY', lastScanStatus: 'CANCELLED' } },
    );
  } else {
    scan.cancelRequested = true;
    scan.currentStage = 'CANCELLING';
    await scan.save();
  }

  await recordAuditEvent({
    organizationId,
    actorUserId: userId,
    actorRole: role,
    action: AUDIT_ACTIONS.SCAN_CANCELLED,
    targetType: 'ScanJob',
    targetId: scan._id.toString(),
    outcome: 'SUCCESS',
    metadata: { resultingStatus: scan.status },
    req,
  });

  const dto = toScanJobDto(scan);
  emitScanEventToRooms({
    event: dto.status === 'CANCELLED' ? 'scan:cancelled' : 'scan:progress',
    scanId: dto.id,
    organizationId,
    status: dto.status,
    progress: dto.progress,
    currentStage: dto.currentStage,
    stats: dto.stats,
  });

  return dto;
}

export async function retryOrganizationScan({ organizationId, scanId, userId, role, req }) {
  const existing = await ScanJobModel.findOne({ _id: scanId, organizationId }).lean();
  if (!existing) {
    throw AppError.notFound('Scan job not found');
  }

  if (existing.status !== 'FAILED' && existing.status !== 'CANCELLED') {
    throw AppError.badRequest('Only FAILED or CANCELLED scans can be retried');
  }

  return createAndEnqueueScan({
    organizationId,
    userId,
    role,
    sourceIds: existing.sourceIds.map((id) => id.toString()),
    auditAction: AUDIT_ACTIONS.SCAN_RETRIED,
    req,
  });
}

export async function getOrganizationScanFindings({
  organizationId,
  scanId,
  query,
  assignedUserIdOnly,
}) {
  const scanExists = await ScanJobModel.exists({ _id: scanId, organizationId });
  if (!scanExists) {
    throw AppError.notFound('Scan job not found');
  }

  const filter = {
    organizationId: new mongoose.Types.ObjectId(organizationId),
    scanIds: new mongoose.Types.ObjectId(scanId),
    ...(assignedUserIdOnly
      ? { assignedToUserId: new mongoose.Types.ObjectId(assignedUserIdOnly) }
      : {}),
  };

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const [findings, total] = await Promise.all([
    FindingModel.find(filter)
      .sort({ riskScore: -1, lastDetectedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FindingModel.countDocuments(filter),
  ]);

  return {
    findings: findings.map((f) => ({
      id: f._id.toString(),
      ruleId: f.ruleId,
      ruleName: f.ruleName,
      category: f.category,
      severity: f.severity,
      confidence: f.confidence,
      riskScore: f.riskScore,
      exposureClassification: f.exposureClassification,
      status: f.status,
      filePath: f.filePath,
      lineNumber: f.lineNumber ?? null,
      redactedEvidence: f.redactedEvidence,
      firstDetectedAt: f.firstDetectedAt.toISOString(),
      lastDetectedAt: f.lastDetectedAt.toISOString(),
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
