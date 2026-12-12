import { AUDIT_ACTIONS } from '@dataleak/shared';
import mongoose from 'mongoose';
import { DataSourceModel, ScanJobModel } from '../models/index.js';
import { AppError } from '../utils/app-error.js';
import {
  persistValidatedUpload,
  safeUnlink,
  validateUploadedFile,
} from '../utils/file-security.js';
import { recordAuditEvent } from './audit.service.js';

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toDataSourceDto(source) {
  return {
    id: source._id.toString(),
    organizationId: source.organizationId.toString(),
    name: source.name,
    type: source.type,
    status: source.status,
    uploadedByUserId: source.uploadedByUserId ? source.uploadedByUserId.toString() : null,
    document: source.document
      ? {
          originalName: source.document.originalName,
          sanitizedName: source.document.sanitizedName,
          extension: source.document.extension,
          mimeType: source.document.mimeType,
          sizeBytes: source.document.sizeBytes,
          sha256: source.document.sha256,
        }
      : null,
    github: source.github
      ? {
          repoId: source.github.repoId,
          owner: source.github.owner,
          repo: source.github.repo,
          fullName: source.github.fullName,
          defaultBranch: source.github.defaultBranch,
          private: Boolean(source.github.private),
          htmlUrl: source.github.htmlUrl ?? null,
          lastCommitSha: source.github.lastCommitSha ?? null,
        }
      : null,
    lastScanId: source.lastScanId ? source.lastScanId.toString() : null,
    lastScannedAt: source.lastScannedAt ? source.lastScannedAt.toISOString() : null,
    lastScanStatus: source.lastScanStatus ?? null,
    createdAt: source.createdAt.toISOString(),
    updatedAt: source.updatedAt.toISOString(),
  };
}

export async function uploadDocumentSource({ organizationId, userId, role, file, name, req }) {
  if (!file) {
    throw AppError.badRequest('No file provided in multipart field "file"');
  }

  let storedPath = null;
  try {
    const validated = await validateUploadedFile({
      filePath: file.path,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    });

    const sourceId = new mongoose.Types.ObjectId();
    storedPath = await persistValidatedUpload({
      stagingPath: file.path,
      organizationId,
      sourceId,
      extension: validated.extension,
    });

    const displayName =
      typeof name === 'string' && name.trim().length > 0
        ? name.trim().slice(0, 200)
        : validated.sanitizedName;

    const source = await DataSourceModel.create({
      _id: sourceId,
      organizationId: new mongoose.Types.ObjectId(organizationId),
      name: displayName,
      type: 'DOCUMENT',
      status: 'READY',
      uploadedByUserId: new mongoose.Types.ObjectId(userId),
      document: {
        originalName: file.originalname.slice(0, 255),
        sanitizedName: validated.sanitizedName,
        extension: validated.extension,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
        sha256: validated.sha256,
        storagePath: storedPath,
      },
    });

    await recordAuditEvent({
      organizationId,
      actorUserId: userId,
      actorRole: role,
      action: AUDIT_ACTIONS.SOURCE_UPLOADED,
      targetType: 'DataSource',
      targetId: source._id.toString(),
      outcome: 'SUCCESS',
      metadata: {
        name: source.name,
        extension: validated.extension,
        sizeBytes: validated.sizeBytes,
        sha256: validated.sha256,
      },
      req,
    });

    return toDataSourceDto(source);
  } catch (err) {
    await safeUnlink(file.path);
    await safeUnlink(storedPath);
    throw err;
  }
}

export async function listOrganizationSources({ organizationId, query }) {
  const filter = {
    organizationId: new mongoose.Types.ObjectId(organizationId),
  };

  if (query.type) {
    filter.type = query.type;
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { name: regex },
      { 'document.sanitizedName': regex },
      { 'github.fullName': regex },
    ];
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const [sources, total] = await Promise.all([
    DataSourceModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    DataSourceModel.countDocuments(filter),
  ]);

  return {
    sources: sources.map(toDataSourceDto),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getOrganizationSourceById({ organizationId, sourceId }) {
  const source = await DataSourceModel.findOne({
    _id: sourceId,
    organizationId,
  }).lean();

  if (!source) {
    throw AppError.notFound('Data source not found');
  }

  return toDataSourceDto(source);
}

export async function listSourceScanHistory({ organizationId, sourceId, limit = 15 }) {
  const source = await DataSourceModel.findOne({
    _id: sourceId,
    organizationId,
  })
    .select('_id')
    .lean();

  if (!source) {
    throw AppError.notFound('Data source not found');
  }

  const scans = await ScanJobModel.find({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    sourceIds: new mongoose.Types.ObjectId(sourceId),
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return scans.map((scan) => ({
    id: scan._id.toString(),
    status: scan.status,
    progress: scan.progress,
    currentStage: scan.currentStage,
    findingsCount:
      scan.sourceResults?.find((r) => r.sourceId.toString() === sourceId)?.findingsCount ??
      scan.stats?.findingsCount ??
      0,
    startedAt: scan.startedAt ? scan.startedAt.toISOString() : null,
    completedAt: scan.completedAt ? scan.completedAt.toISOString() : null,
    durationMs: scan.durationMs ?? null,
    createdAt: scan.createdAt.toISOString(),
  }));
}

export async function deleteOrganizationSource({ organizationId, sourceId, userId, role, req }) {
  const source = await DataSourceModel.findOne({
    _id: sourceId,
    organizationId,
  }).select('+document.storagePath');

  if (!source) {
    throw AppError.notFound('Data source not found');
  }

  const activeScanExists = await ScanJobModel.exists({
    organizationId,
    sourceIds: source._id,
    status: { $in: ['QUEUED', 'RUNNING'] },
  });

  if (activeScanExists) {
    throw AppError.conflict(
      'Cannot delete a data source while an active scan is queued or running',
    );
  }

  const storagePath = source.document?.storagePath ?? null;
  await DataSourceModel.deleteOne({ _id: source._id, organizationId });
  await safeUnlink(storagePath);

  await recordAuditEvent({
    organizationId,
    actorUserId: userId,
    actorRole: role,
    action: AUDIT_ACTIONS.SOURCE_DELETED,
    targetType: 'DataSource',
    targetId: source._id.toString(),
    outcome: 'SUCCESS',
    metadata: { name: source.name, type: source.type },
    req,
  });
}
