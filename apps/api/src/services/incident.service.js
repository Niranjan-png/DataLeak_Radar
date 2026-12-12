import { AUDIT_ACTIONS } from '@dataleak/shared';
import mongoose from 'mongoose';
import { FindingModel, IncidentModel, MembershipModel } from '../models/index.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { createNotification } from './notification.service.js';

const ALLOWED_TRANSITIONS = {
  OPEN: ['INVESTIGATING', 'REMEDIATION', 'RESOLVED', 'CLOSED'],
  INVESTIGATING: ['OPEN', 'REMEDIATION', 'RESOLVED', 'CLOSED'],
  REMEDIATION: ['INVESTIGATING', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['INVESTIGATING', 'REMEDIATION', 'CLOSED'],
  CLOSED: ['INVESTIGATING'],
};

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toIncidentSummaryDto(inc) {
  return {
    id: inc._id.toString(),
    organizationId: inc.organizationId.toString(),
    title: inc.title,
    description: inc.description,
    severity: inc.severity,
    status: inc.status,
    findingIds: (inc.findingIds ?? []).map((f) => (f?._id ? f._id.toString() : f.toString())),
    findingsCount: (inc.findingIds ?? []).length,
    createdByUserId: inc.createdByUserId?._id
      ? inc.createdByUserId._id.toString()
      : inc.createdByUserId?.toString(),
    assignedToUserId: inc.assignedToUserId?._id
      ? inc.assignedToUserId._id.toString()
      : (inc.assignedToUserId?.toString() ?? null),
    assignedTo: inc.assignedToUserId?.email
      ? {
          id: inc.assignedToUserId._id.toString(),
          name: inc.assignedToUserId.name,
          email: inc.assignedToUserId.email,
        }
      : null,
    remediationSummary: inc.remediationSummary ?? null,
    notesCount: (inc.notes ?? []).length,
    resolvedAt: inc.resolvedAt ? inc.resolvedAt.toISOString() : null,
    closedAt: inc.closedAt ? inc.closedAt.toISOString() : null,
    createdAt: inc.createdAt.toISOString(),
    updatedAt: inc.updatedAt.toISOString(),
  };
}

function toIncidentDetailDto(inc) {
  return {
    ...toIncidentSummaryDto(inc),
    findings: (inc.findingIds ?? [])
      .filter((f) => f && f._id && f.ruleId)
      .map((f) => ({
        id: f._id.toString(),
        ruleId: f.ruleId,
        ruleName: f.ruleName,
        category: f.category,
        severity: f.severity,
        riskScore: f.riskScore,
        status: f.status,
        exposureClassification: f.exposureClassification,
        filePath: f.filePath,
        lineNumber: f.lineNumber ?? null,
        redactedEvidence: f.redactedEvidence,
      })),
    notes: (inc.notes ?? []).map((n) => ({
      id: n._id?.toString(),
      noteType: n.noteType,
      content: n.content,
      authorUserId: n.authorUserId?._id
        ? n.authorUserId._id.toString()
        : n.authorUserId?.toString(),
      author: n.authorUserId?.email
        ? {
            id: n.authorUserId._id.toString(),
            name: n.authorUserId.name,
            email: n.authorUserId.email,
          }
        : null,
      createdAt: n.createdAt ? n.createdAt.toISOString() : null,
    })),
    timeline: (inc.timeline ?? []).map((entry) => ({
      actorUserId: entry.actorUserId ? entry.actorUserId.toString() : null,
      action: entry.action,
      previousValue: entry.previousValue ?? null,
      newValue: entry.newValue ?? null,
      summary: entry.summary,
      createdAt: entry.createdAt ? entry.createdAt.toISOString() : null,
    })),
  };
}

async function verifyOrgFindingsAndPromote({
  organizationId,
  findingIds,
  actorUserId,
  incidentTitle,
}) {
  if (!findingIds || findingIds.length === 0) {
    return [];
  }
  const objectIds = findingIds.map((id) => new mongoose.Types.ObjectId(id));
  const findings = await FindingModel.find({
    _id: { $in: objectIds },
    organizationId: new mongoose.Types.ObjectId(organizationId),
  });

  if (findings.length !== objectIds.length) {
    throw AppError.notFound('One or more selected findings do not exist in this organization');
  }

  const now = new Date();
  for (const finding of findings) {
    const prev = finding.exposureClassification;
    if (prev !== 'CONFIRMED_INCIDENT') {
      finding.exposureClassification = 'CONFIRMED_INCIDENT';
    }
    finding.activityHistory.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action: 'LINKED_TO_INCIDENT',
      previousValue: prev,
      newValue: 'CONFIRMED_INCIDENT',
      note: `Linked to incident: ${incidentTitle}`,
      createdAt: now,
    });
    await finding.save();
  }

  return objectIds;
}

async function verifyAnalystAssignee(organizationId, userId) {
  if (!userId) return null;
  const membership = await MembershipModel.findOne({
    organizationId,
    userId,
    status: 'ACTIVE',
  }).lean();

  if (!membership) {
    throw AppError.badRequest('Assigned user must be an active member of this organization');
  }
  if (membership.role !== 'ADMIN' && membership.role !== 'ANALYST') {
    throw AppError.badRequest('Incidents may only be assigned to ADMIN or ANALYST members');
  }
  return new mongoose.Types.ObjectId(userId);
}

export async function createOrganizationIncident({
  organizationId,
  actorUserId,
  actorRole,
  input,
  req,
}) {
  const assigneeId = await verifyAnalystAssignee(organizationId, input.assignedToUserId ?? null);
  const linkedFindingIds = await verifyOrgFindingsAndPromote({
    organizationId,
    findingIds: input.findingIds ?? [],
    actorUserId,
    incidentTitle: input.title,
  });

  const now = new Date();
  const incident = await IncidentModel.create({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    title: input.title,
    description: input.description,
    severity: input.severity,
    status: 'OPEN',
    findingIds: linkedFindingIds,
    createdByUserId: new mongoose.Types.ObjectId(actorUserId),
    assignedToUserId: assigneeId,
    timeline: [
      {
        actorUserId: new mongoose.Types.ObjectId(actorUserId),
        action: 'INCIDENT_CREATED',
        previousValue: null,
        newValue: 'OPEN',
        summary: `Incident created (${input.severity}) with ${linkedFindingIds.length} linked finding(s).`,
        createdAt: now,
      },
    ],
  });

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.INCIDENT_CREATED,
    targetType: 'Incident',
    targetId: incident._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      severity: incident.severity,
      linkedFindingsCount: linkedFindingIds.length,
    },
    req,
  });

  if (assigneeId) {
    await createNotification({
      organizationId,
      recipientUserId: assigneeId.toString(),
      type: 'INCIDENT_ASSIGNED',
      severity: incident.severity,
      title: 'Incident assigned to you',
      message: `You were assigned incident "${incident.title}" (${incident.severity}).`,
      entityType: 'Incident',
      entityId: incident._id.toString(),
    });
  }

  return getOrganizationIncidentById({ organizationId, incidentId: incident._id.toString() });
}

export async function listOrganizationIncidents({ organizationId, query }) {
  const filter = {
    organizationId: new mongoose.Types.ObjectId(organizationId),
  };

  if (query.status) filter.status = query.status;
  if (query.severity) filter.severity = query.severity;
  if (query.assignedToUserId) {
    filter.assignedToUserId = new mongoose.Types.ObjectId(query.assignedToUserId);
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const [incidents, total] = await Promise.all([
    IncidentModel.find(filter)
      .populate({ path: 'assignedToUserId', select: 'name email' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    IncidentModel.countDocuments(filter),
  ]);

  return {
    incidents: incidents.map(toIncidentSummaryDto),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getOrganizationIncidentById({ organizationId, incidentId }) {
  const incident = await IncidentModel.findOne({ _id: incidentId, organizationId })
    .populate({ path: 'assignedToUserId', select: 'name email' })
    .populate({
      path: 'findingIds',
      select:
        'ruleId ruleName category severity riskScore status exposureClassification filePath lineNumber redactedEvidence',
    })
    .populate({ path: 'notes.authorUserId', select: 'name email' })
    .lean();

  if (!incident) {
    throw AppError.notFound('Incident not found');
  }

  return toIncidentDetailDto(incident);
}

export async function updateOrganizationIncident({
  organizationId,
  incidentId,
  actorUserId,
  actorRole,
  input,
  req,
}) {
  const incident = await IncidentModel.findOne({ _id: incidentId, organizationId });
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }

  const now = new Date();
  let auditAction = AUDIT_ACTIONS.INCIDENT_UPDATED;

  if (input.status !== undefined && input.status !== incident.status) {
    const currentStatus = incident.status;
    const allowedNext = ALLOWED_TRANSITIONS[currentStatus] ?? [];
    if (!allowedNext.includes(input.status)) {
      throw AppError.badRequest(
        `Invalid incident status transition from ${currentStatus} to ${input.status}`,
      );
    }

    if (currentStatus === 'CLOSED' && actorRole !== 'ADMIN') {
      throw AppError.forbidden('Only organization administrators may reopen a CLOSED incident');
    }

    if (currentStatus === 'RESOLVED' || currentStatus === 'CLOSED') {
      auditAction = AUDIT_ACTIONS.INCIDENT_REOPENED;
      incident.resolvedAt = null;
      incident.closedAt = null;
    } else if (input.status === 'RESOLVED') {
      auditAction = AUDIT_ACTIONS.INCIDENT_RESOLVED;
      incident.resolvedAt = now;
    } else if (input.status === 'CLOSED') {
      incident.closedAt = now;
      if (!incident.resolvedAt) incident.resolvedAt = now;
    }

    incident.timeline.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action:
        auditAction === AUDIT_ACTIONS.INCIDENT_REOPENED ? 'INCIDENT_REOPENED' : 'STATUS_CHANGED',
      previousValue: currentStatus,
      newValue: input.status,
      summary: input.note?.trim() || `Status changed from ${currentStatus} to ${input.status}.`,
      createdAt: now,
    });
    incident.status = input.status;
  }

  if (input.title !== undefined) {
    incident.title = input.title;
  }
  if (input.description !== undefined) {
    incident.description = input.description;
  }
  if (input.severity !== undefined && input.severity !== incident.severity) {
    const prev = incident.severity;
    incident.severity = input.severity;
    incident.timeline.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action: 'SEVERITY_UPDATED',
      previousValue: prev,
      newValue: input.severity,
      summary: `Severity changed from ${prev} to ${input.severity}.`,
      createdAt: now,
    });
  }

  let assignedTargetUserId = null;
  if (input.assignedToUserId !== undefined) {
    const prevAssignee = incident.assignedToUserId ? incident.assignedToUserId.toString() : null;
    const nextAssignee = await verifyAnalystAssignee(organizationId, input.assignedToUserId);
    incident.assignedToUserId = nextAssignee;
    if (nextAssignee && nextAssignee.toString() !== prevAssignee) {
      assignedTargetUserId = nextAssignee.toString();
    }
    incident.timeline.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action: 'ANALYST_ASSIGNED',
      previousValue: prevAssignee,
      newValue: input.assignedToUserId,
      summary: input.assignedToUserId
        ? 'Assigned analyst to incident.'
        : 'Cleared incident assignee.',
      createdAt: now,
    });
  }

  if (input.remediationSummary !== undefined) {
    incident.remediationSummary = input.remediationSummary;
    incident.timeline.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action: 'REMEDIATION_UPDATED',
      previousValue: null,
      newValue: null,
      summary: 'Updated incident remediation summary.',
      createdAt: now,
    });
  }

  if (input.addFindingIds?.length) {
    const addedIds = await verifyOrgFindingsAndPromote({
      organizationId,
      findingIds: input.addFindingIds,
      actorUserId,
      incidentTitle: incident.title,
    });
    const existingSet = new Set(incident.findingIds.map((id) => id.toString()));
    for (const idObj of addedIds) {
      if (!existingSet.has(idObj.toString())) {
        incident.findingIds.push(idObj);
      }
    }
    incident.timeline.push({
      actorUserId: new mongoose.Types.ObjectId(actorUserId),
      action: 'FINDINGS_LINKED',
      previousValue: null,
      newValue: String(addedIds.length),
      summary: `Linked ${addedIds.length} finding(s) to incident.`,
      createdAt: now,
    });
  }

  if (input.removeFindingIds?.length) {
    const removeSet = new Set(input.removeFindingIds);
    const beforeCount = incident.findingIds.length;
    incident.findingIds = incident.findingIds.filter((id) => !removeSet.has(id.toString()));
    if (incident.findingIds.length !== beforeCount) {
      incident.timeline.push({
        actorUserId: new mongoose.Types.ObjectId(actorUserId),
        action: 'FINDINGS_UNLINKED',
        previousValue: String(beforeCount),
        newValue: String(incident.findingIds.length),
        summary: 'Removed finding link(s) from incident.',
        createdAt: now,
      });
    }
  }

  await incident.save();

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: auditAction,
    targetType: 'Incident',
    targetId: incident._id.toString(),
    outcome: 'SUCCESS',
    metadata: { status: incident.status, severity: incident.severity },
    req,
  });

  if (assignedTargetUserId) {
    await createNotification({
      organizationId,
      recipientUserId: assignedTargetUserId,
      type: 'INCIDENT_ASSIGNED',
      severity: incident.severity,
      title: 'Incident assigned to you',
      message: `You were assigned incident "${incident.title}" (${incident.status}).`,
      entityType: 'Incident',
      entityId: incident._id.toString(),
    });
  }

  if (auditAction === AUDIT_ACTIONS.INCIDENT_RESOLVED) {
    await createNotification({
      organizationId,
      type: 'REMEDIATION_COMPLETED',
      severity: 'LOW',
      title: 'Incident resolved',
      message: `Incident "${incident.title}" was marked RESOLVED.`,
      entityType: 'Incident',
      entityId: incident._id.toString(),
    });
  } else {
    await createNotification({
      organizationId,
      type: 'INCIDENT_UPDATED',
      severity: incident.severity,
      title: 'Incident updated',
      message: `Incident "${incident.title}" updated (${incident.status}).`,
      entityType: 'Incident',
      entityId: incident._id.toString(),
    });
  }

  return getOrganizationIncidentById({ organizationId, incidentId: incident._id.toString() });
}

export async function addOrganizationIncidentNote({
  organizationId,
  incidentId,
  actorUserId,
  actorRole,
  input,
  req,
}) {
  const incident = await IncidentModel.findOne({ _id: incidentId, organizationId });
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }

  const now = new Date();
  incident.notes.push({
    authorUserId: new mongoose.Types.ObjectId(actorUserId),
    noteType: input.noteType,
    content: input.content,
    createdAt: now,
  });

  incident.timeline.push({
    actorUserId: new mongoose.Types.ObjectId(actorUserId),
    action:
      input.noteType === 'REMEDIATION' ? 'REMEDIATION_NOTE_ADDED' : 'INVESTIGATION_NOTE_ADDED',
    previousValue: null,
    newValue: input.noteType,
    summary: `Added ${input.noteType.toLowerCase()} note.`,
    createdAt: now,
  });

  await incident.save();

  await recordAuditEvent({
    organizationId,
    actorUserId,
    actorRole,
    action: AUDIT_ACTIONS.INCIDENT_NOTE_ADDED,
    targetType: 'Incident',
    targetId: incident._id.toString(),
    outcome: 'SUCCESS',
    metadata: { noteType: input.noteType },
    req,
  });

  await createNotification({
    organizationId,
    type: 'INCIDENT_UPDATED',
    severity: incident.severity,
    title: 'Incident note added',
    message: `New ${input.noteType.toLowerCase()} note recorded on "${incident.title}".`,
    entityType: 'Incident',
    entityId: incident._id.toString(),
  });

  return getOrganizationIncidentById({ organizationId, incidentId: incident._id.toString() });
}
