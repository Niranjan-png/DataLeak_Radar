import { AUDIT_ACTIONS, PERMISSIONS, hasPermission } from '@dataleak/shared';
import mongoose from 'mongoose';
import { FindingModel, IncidentModel, MembershipModel } from '../models/index.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { createNotification } from './notification.service.js';

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toFindingSummaryDto(f) {
  return {
    id: f._id.toString(),
    organizationId: f.organizationId.toString(),
    sourceId: f.sourceId?._id ? f.sourceId._id.toString() : f.sourceId?.toString(),
    sourceName: f.sourceId?.name ?? f.sourceName ?? null,
    sourceType: f.sourceId?.type ?? null,
    scanId: f.scanId?.toString(),
    lastScanId: f.lastScanId ? f.lastScanId.toString() : null,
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
    location: f.location ?? null,
    redactedEvidence: f.redactedEvidence,
    assignedToUserId: f.assignedToUserId?._id
      ? f.assignedToUserId._id.toString()
      : (f.assignedToUserId?.toString() ?? null),
    assignedTo: f.assignedToUserId?.email
      ? {
          id: f.assignedToUserId._id.toString(),
          name: f.assignedToUserId.name,
          email: f.assignedToUserId.email,
        }
      : null,
    occurrenceCount: f.occurrenceCount ?? 1,
    firstDetectedAt: f.firstDetectedAt.toISOString(),
    lastDetectedAt: f.lastDetectedAt.toISOString(),
    resolvedAt: f.resolvedAt ? f.resolvedAt.toISOString() : null,
  };
}

function toFindingDetailDto(f) {
  return {
    ...toFindingSummaryDto(f),
    fingerprint: f.fingerprint,
    riskBreakdown: f.riskBreakdown,
    detectionExplanation: f.detectionExplanation,
    remediationSuggestion: f.remediationSuggestion,
    scanHistory: (f.scanIds ?? []).map((s) =>
      s?._id
        ? {
            id: s._id.toString(),
            status: s.status,
            createdAt: s.createdAt?.toISOString() ?? null,
            completedAt: s.completedAt ? s.completedAt.toISOString() : null,
          }
        : { id: s.toString() },
    ),
    activityHistory: (f.activityHistory ?? []).map((entry) => ({
      actorUserId: entry.actorUserId ? entry.actorUserId.toString() : null,
      action: entry.action,
      previousValue: entry.previousValue ?? null,
      newValue: entry.newValue ?? null,
      note: entry.note ?? null,
      createdAt: entry.createdAt ? entry.createdAt.toISOString() : null,
    })),
  };
}

export async function listOrganizationFindings({ organizationId, query, assignedUserIdOnly }) {
  const filter = {
    organizationId: new mongoose.Types.ObjectId(organizationId),
  };

  if (assignedUserIdOnly) {
    filter.assignedToUserId = new mongoose.Types.ObjectId(assignedUserIdOnly);
  }
  if (query.category) filter.category = query.category;
  if (query.severity) filter.severity = query.severity;
  if (query.status) filter.status = query.status;
  if (query.exposureClassification) {
    filter.exposureClassification = query.exposureClassification;
  }
  if (query.sourceId) {
    filter.sourceId = new mongoose.Types.ObjectId(query.sourceId);
  }
  if (query.scanId) {
    filter.scanIds = new mongoose.Types.ObjectId(query.scanId);
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { ruleId: regex },
      { ruleName: regex },
      { filePath: regex },
      { redactedEvidence: regex },
    ];
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  if (query.sortBy === 'severity') {
    const [aggResult, total] = await Promise.all([
      FindingModel.aggregate([
        { $match: filter },
        {
          $addFields: {
            severityRank: {
              $switch: {
                branches: [
                  { case: { $eq: ['$severity', 'CRITICAL'] }, then: 4 },
                  { case: { $eq: ['$severity', 'HIGH'] }, then: 3 },
                  { case: { $eq: ['$severity', 'MEDIUM'] }, then: 2 },
                  { case: { $eq: ['$severity', 'LOW'] }, then: 1 },
                ],
                default: 0,
              },
            },
          },
        },
        { $sort: { severityRank: sortDirection, riskScore: -1, lastDetectedAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $lookup: {
            from: 'datasources',
            localField: 'sourceId',
            foreignField: '_id',
            as: 'sourceDoc',
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'assignedToUserId',
            foreignField: '_id',
            as: 'assigneeDoc',
          },
        },
      ]),
      FindingModel.countDocuments(filter),
    ]);

    const mapped = aggResult.map((doc) =>
      toFindingSummaryDto({
        ...doc,
        sourceId: doc.sourceDoc?.[0] ?? doc.sourceId,
        assignedToUserId: doc.assigneeDoc?.[0] ?? doc.assignedToUserId,
      }),
    );

    return {
      findings: mapped,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  const sortField = query.sortBy ?? 'riskScore';
  const [findings, total] = await Promise.all([
    FindingModel.find(filter)
      .populate({ path: 'sourceId', select: 'name type' })
      .populate({ path: 'assignedToUserId', select: 'name email' })
      .sort({ [sortField]: sortDirection, lastDetectedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FindingModel.countDocuments(filter),
  ]);

  return {
    findings: findings.map(toFindingSummaryDto),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getFindingsSummary({ organizationId, assignedUserIdOnly }) {
  const match = {
    organizationId: new mongoose.Types.ObjectId(organizationId),
    ...(assignedUserIdOnly
      ? { assignedToUserId: new mongoose.Types.ObjectId(assignedUserIdOnly) }
      : {}),
  };

  const [facet] = await FindingModel.aggregate([
    { $match: match },
    {
      $facet: {
        totalCount: [{ $count: 'count' }],
        bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
        byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byClassification: [{ $group: { _id: '$exposureClassification', count: { $sum: 1 } } }],
      },
    },
  ]);

  const toMap = (rows = []) => {
    const out = {};
    for (const row of rows) {
      if (row._id) out[row._id] = row.count;
    }
    return out;
  };

  return {
    total: facet?.totalCount?.[0]?.count ?? 0,
    bySeverity: toMap(facet?.bySeverity),
    byCategory: toMap(facet?.byCategory),
    byStatus: toMap(facet?.byStatus),
    byExposureClassification: toMap(facet?.byClassification),
  };
}

export async function getOrganizationFindingById({
  organizationId,
  findingId,
  assignedUserIdOnly,
}) {
  const finding = await FindingModel.findOne({
    _id: findingId,
    organizationId,
  })
    .populate({ path: 'sourceId', select: 'name type document.extension document.sanitizedName' })
    .populate({ path: 'assignedToUserId', select: 'name email' })
    .populate({ path: 'scanIds', select: 'status createdAt completedAt' })
    .lean();

  if (!finding) {
    throw AppError.notFound('Finding not found');
  }

  if (
    assignedUserIdOnly &&
    finding.assignedToUserId?._id?.toString() !== assignedUserIdOnly &&
    finding.assignedToUserId?.toString() !== assignedUserIdOnly
  ) {
    throw AppError.forbidden('You only have access to findings assigned to you');
  }

  const relatedIncidents = await IncidentModel.find({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    findingIds: finding._id,
  })
    .select('title status severity createdAt')
    .sort({ createdAt: -1 })
    .lean();

  return {
    ...toFindingDetailDto(finding),
    relatedIncidents: relatedIncidents.map((inc) => ({
      id: inc._id.toString(),
      title: inc.title,
      status: inc.status,
      severity: inc.severity,
      createdAt: inc.createdAt.toISOString(),
    })),
  };
}

export async function updateOrganizationFinding({
  organizationId,
  findingId,
  actorUserId,
  actorRole,
  input,
  req,
}) {
  const finding = await FindingModel.findOne({ _id: findingId, organizationId });
  if (!finding) {
    throw AppError.notFound('Finding not found');
  }

  const canTriage = hasPermission(actorRole, PERMISSIONS.FINDINGS_TRIAGE);
  const canAssign = hasPermission(actorRole, PERMISSIONS.FINDINGS_ASSIGN);

  if (actorRole === 'DEVELOPER') {
    if (finding.assignedToUserId?.toString() !== actorUserId) {
      throw AppError.forbidden('Developers can only update findings assigned to them');
    }
    if (input.assignedToUserId !== undefined || input.exposureClassification !== undefined) {
      throw AppError.forbidden(
        'Assigning findings or changing classification requires ANALYST or ADMIN',
      );
    }
    if (input.status && input.status !== 'IN_PROGRESS' && input.status !== 'RESOLVED') {
      throw AppError.forbidden(
        'Developers may only submit IN_PROGRESS or RESOLVED remediation updates',
      );
    }
  }

  if (input.exposureClassification !== undefined && !canTriage) {
    throw AppError.forbidden('Insufficient permissions to update exposure classification');
  }

  if (input.assignedToUserId !== undefined && !canAssign) {
    throw AppError.forbidden('Insufficient permissions to assign findings');
  }

  if ((input.status === 'FALSE_POSITIVE' || input.status === 'ACCEPTED_RISK') && !canTriage) {
    throw AppError.forbidden('Marking false positive or accepted risk requires ANALYST or ADMIN');
  }

  const now = new Date();

  if (input.assignedToUserId !== undefined) {
    if (input.assignedToUserId !== null) {
      const memberExists = await MembershipModel.exists({
        organizationId,
        userId: input.assignedToUserId,
        status: 'ACTIVE',
      });
      if (!memberExists) {
        throw AppError.badRequest('Assignee must be an active member of this organization');
      }
    }

    const prevAssignee = finding.assignedToUserId ? finding.assignedToUserId.toString() : null;
    finding.assignedToUserId = input.assignedToUserId
      ? new mongoose.Types.ObjectId(input.assignedToUserId)
      : null;

    finding.activityHistory.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action: 'ASSIGNED',
      previousValue: prevAssignee,
      newValue: input.assignedToUserId,
      note: input.note ?? null,
      createdAt: now,
    });

    await recordAuditEvent({
      organizationId,
      actorUserId,
      actorRole,
      action: AUDIT_ACTIONS.FINDING_ASSIGNED,
      targetType: 'Finding',
      targetId: finding._id.toString(),
      outcome: 'SUCCESS',
      metadata: { assignedToUserId: input.assignedToUserId },
      req,
    });
  }

  let becameResolved = false;
  if (input.status !== undefined && input.status !== finding.status) {
    const prevStatus = finding.status;
    finding.status = input.status;
    finding.resolvedAt = input.status === 'RESOLVED' ? now : null;
    becameResolved = input.status === 'RESOLVED' && prevStatus !== 'RESOLVED';

    finding.activityHistory.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action: 'STATUS_UPDATED',
      previousValue: prevStatus,
      newValue: input.status,
      note: input.note ?? null,
      createdAt: now,
    });
  }

  if (
    input.exposureClassification !== undefined &&
    input.exposureClassification !== finding.exposureClassification
  ) {
    const prevClass = finding.exposureClassification;
    finding.exposureClassification = input.exposureClassification;

    finding.activityHistory.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action: 'CLASSIFICATION_UPDATED',
      previousValue: prevClass,
      newValue: input.exposureClassification,
      note: input.note ?? null,
      createdAt: now,
    });
  }

  await finding.save();

  if (becameResolved) {
    await createNotification({
      organizationId,
      type: 'REMEDIATION_COMPLETED',
      severity: 'LOW',
      title: 'Finding remediation completed',
      message: `Finding ${finding.ruleId} (${finding.filePath}) was marked RESOLVED.`,
      entityType: 'Finding',
      entityId: finding._id.toString(),
    });
  }

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.FINDING_STATUS_UPDATED,
    targetType: 'Finding',
    targetId: finding._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      status: finding.status,
      exposureClassification: finding.exposureClassification,
    },
    req,
  });

  return getOrganizationFindingById({
    organizationId,
    findingId: finding._id.toString(),
  });
}

export async function markOrganizationFindingFalsePositive({
  organizationId,
  findingId,
  actorUserId,
  actorRole,
  reason,
  req,
}) {
  const finding = await FindingModel.findOne({ _id: findingId, organizationId });
  if (!finding) {
    throw AppError.notFound('Finding not found');
  }

  const prevStatus = finding.status;
  finding.status = 'FALSE_POSITIVE';
  finding.resolvedAt = null;
  finding.activityHistory.push({
    actorUserId: new mongoose.Types.ObjectId(actorUserId),
    action: 'MARKED_FALSE_POSITIVE',
    previousValue: prevStatus,
    newValue: 'FALSE_POSITIVE',
    note: reason,
    createdAt: new Date(),
  });

  await finding.save();

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.FINDING_MARKED_FALSE_POSITIVE,
    targetType: 'Finding',
    targetId: finding._id.toString(),
    outcome: 'SUCCESS',
    metadata: { ruleId: finding.ruleId },
    req,
  });

  return getOrganizationFindingById({
    organizationId,
    findingId: finding._id.toString(),
  });
}
