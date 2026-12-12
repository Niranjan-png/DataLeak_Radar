import { EXPOSURE_CLASSIFICATIONS, FINDING_CATEGORIES, SEVERITY_LEVELS } from '@dataleak/shared';
import mongoose from 'mongoose';
import { AuditLogModel, FindingModel, IncidentModel, ScanJobModel } from '../models/index.js';

function formatDayKey(date) {
  return date.toISOString().slice(0, 10);
}

function formatDayLabel(isoDay) {
  const date = new Date(`${isoDay}T00:00:00.000Z`);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export async function getAnalyticsOverview({ organizationId }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);

  const [
    scanAgg,
    findingAgg,
    incidentAgg,
    topSourcesAgg,
    recentEvents,
    resolvedFindingDurations,
    resolvedIncidentDurations,
  ] = await Promise.all([
    ScanJobModel.aggregate([
      { $match: { organizationId: orgObjectId } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    FindingModel.aggregate([
      { $match: { organizationId: orgObjectId } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $eq: ['$status', 'OPEN'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'IN_PROGRESS'] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] } },
          falsePositive: { $sum: { $cond: [{ $eq: ['$status', 'FALSE_POSITIVE'] }, 1, 0] } },
          acceptedRisk: { $sum: { $cond: [{ $eq: ['$status', 'ACCEPTED_RISK'] }, 1, 0] } },
          critical: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$severity', 'CRITICAL'] },
                    { $ne: ['$status', 'FALSE_POSITIVE'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          high: {
            $sum: {
              $cond: [
                {
                  $and: [{ $eq: ['$severity', 'HIGH'] }, { $ne: ['$status', 'FALSE_POSITIVE'] }],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    IncidentModel.aggregate([
      { $match: { organizationId: orgObjectId } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    FindingModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          status: { $ne: 'FALSE_POSITIVE' },
        },
      },
      {
        $group: {
          _id: '$sourceId',
          findingsCount: { $sum: 1 },
          criticalCount: { $sum: { $cond: [{ $eq: ['$severity', 'CRITICAL'] }, 1, 0] } },
          highCount: { $sum: { $cond: [{ $eq: ['$severity', 'HIGH'] }, 1, 0] } },
          avgRiskScore: { $avg: '$riskScore' },
        },
      },
      { $sort: { findingsCount: -1, avgRiskScore: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'datasources',
          localField: '_id',
          foreignField: '_id',
          as: 'sourceDoc',
        },
      },
      { $unwind: { path: '$sourceDoc', preserveNullAndEmptyArrays: true } },
    ]),
    AuditLogModel.find({ organizationId: orgObjectId })
      .sort({ createdAt: -1 })
      .limit(8)
      .select('action outcome targetType targetId actorRole createdAt metadata')
      .lean(),
    FindingModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          status: 'RESOLVED',
          resolvedAt: { $ne: null },
        },
      },
      {
        $project: {
          durationMs: {
            $max: [0, { $subtract: ['$resolvedAt', '$firstDetectedAt'] }],
          },
        },
      },
    ]),
    IncidentModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          status: { $in: ['RESOLVED', 'CLOSED'] },
          resolvedAt: { $ne: null },
        },
      },
      {
        $project: {
          durationMs: {
            $max: [0, { $subtract: ['$resolvedAt', '$createdAt'] }],
          },
        },
      },
    ]),
  ]);

  const scansByStatus = {};
  let totalScans = 0;
  for (const row of scanAgg) {
    scansByStatus[row._id] = row.count;
    totalScans += row.count;
  }

  const findingRow = findingAgg[0] ?? {
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    falsePositive: 0,
    acceptedRisk: 0,
    critical: 0,
    high: 0,
  };

  const actionableFindings = Math.max(0, findingRow.total - findingRow.falsePositive);
  const remediationRatePct =
    actionableFindings > 0
      ? Math.round(((findingRow.resolved + findingRow.acceptedRisk) / actionableFindings) * 100)
      : 0;

  const incidentsByStatus = {};
  let totalIncidents = 0;
  for (const row of incidentAgg) {
    incidentsByStatus[row._id] = row.count;
    totalIncidents += row.count;
  }

  const openIncidents =
    (incidentsByStatus.OPEN ?? 0) +
    (incidentsByStatus.INVESTIGATING ?? 0) +
    (incidentsByStatus.REMEDIATION ?? 0);
  const resolvedIncidents = (incidentsByStatus.RESOLVED ?? 0) + (incidentsByStatus.CLOSED ?? 0);

  const durationsMs = [
    ...resolvedFindingDurations.map((d) => d.durationMs),
    ...resolvedIncidentDurations.map((d) => d.durationMs),
  ];
  const averageRemediationHours =
    durationsMs.length > 0
      ? Math.round((durationsMs.reduce((a, b) => a + b, 0) / durationsMs.length / 3600000) * 10) /
        10
      : null;

  return {
    scans: {
      total: totalScans,
      completed: scansByStatus.COMPLETED ?? 0,
      failed: scansByStatus.FAILED ?? 0,
      queued: scansByStatus.QUEUED ?? 0,
      running: scansByStatus.RUNNING ?? 0,
      cancelled: scansByStatus.CANCELLED ?? 0,
    },
    findings: {
      total: findingRow.total,
      open: findingRow.open,
      inProgress: findingRow.inProgress,
      resolved: findingRow.resolved,
      falsePositive: findingRow.falsePositive,
      acceptedRisk: findingRow.acceptedRisk,
      critical: findingRow.critical,
      high: findingRow.high,
      remediationRatePct,
    },
    incidents: {
      total: totalIncidents,
      open: openIncidents,
      resolved: resolvedIncidents,
      byStatus: {
        OPEN: incidentsByStatus.OPEN ?? 0,
        INVESTIGATING: incidentsByStatus.INVESTIGATING ?? 0,
        REMEDIATION: incidentsByStatus.REMEDIATION ?? 0,
        RESOLVED: incidentsByStatus.RESOLVED ?? 0,
        CLOSED: incidentsByStatus.CLOSED ?? 0,
      },
    },
    averageRemediationHours,
    topSources: topSourcesAgg.map((entry) => ({
      sourceId: entry._id ? entry._id.toString() : null,
      sourceName: entry.sourceDoc?.name ?? 'Deleted Source',
      sourceType: entry.sourceDoc?.type ?? 'UNKNOWN',
      findingsCount: entry.findingsCount,
      criticalCount: entry.criticalCount,
      highCount: entry.highCount,
      avgRiskScore: Math.round(entry.avgRiskScore ?? 0),
    })),
    recentEvents: recentEvents.map((ev) => ({
      id: ev._id.toString(),
      action: ev.action,
      outcome: ev.outcome,
      targetType: ev.targetType,
      targetId: ev.targetId ?? null,
      actorRole: ev.actorRole ?? null,
      createdAt: ev.createdAt.toISOString(),
    })),
  };
}

export async function getAnalyticsTrends({ organizationId, days = 14 }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const now = new Date();
  const startUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1)),
  );

  const buckets = new Map();
  for (let i = 0; i < days; i += 1) {
    const dayDate = new Date(startUtc.getTime() + i * 86400000);
    const key = formatDayKey(dayDate);
    buckets.set(key, {
      date: key,
      label: formatDayLabel(key),
      findingsDetected: 0,
      findingsResolved: 0,
      avgRiskScore: 0,
      scansCompleted: 0,
      incidentsOpened: 0,
    });
  }

  const [detectedAgg, resolvedAgg, scansAgg, incidentsAgg] = await Promise.all([
    FindingModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          firstDetectedAt: { $gte: startUtc },
          status: { $ne: 'FALSE_POSITIVE' },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$firstDetectedAt', timezone: 'UTC' } },
          count: { $sum: 1 },
          avgRiskScore: { $avg: '$riskScore' },
        },
      },
    ]),
    FindingModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          status: 'RESOLVED',
          resolvedAt: { $gte: startUtc },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt', timezone: 'UTC' } },
          count: { $sum: 1 },
        },
      },
    ]),
    ScanJobModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          status: 'COMPLETED',
          completedAt: { $gte: startUtc },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt', timezone: 'UTC' } },
          count: { $sum: 1 },
        },
      },
    ]),
    IncidentModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          createdAt: { $gte: startUtc },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  for (const row of detectedAgg) {
    const bucket = buckets.get(row._id);
    if (bucket) {
      bucket.findingsDetected = row.count;
      bucket.avgRiskScore = Math.round(row.avgRiskScore ?? 0);
    }
  }
  for (const row of resolvedAgg) {
    const bucket = buckets.get(row._id);
    if (bucket) {
      bucket.findingsResolved = row.count;
    }
  }
  for (const row of scansAgg) {
    const bucket = buckets.get(row._id);
    if (bucket) {
      bucket.scansCompleted = row.count;
    }
  }
  for (const row of incidentsAgg) {
    const bucket = buckets.get(row._id);
    if (bucket) {
      bucket.incidentsOpened = row.count;
    }
  }

  return {
    days,
    series: Array.from(buckets.values()),
  };
}

export async function getAnalyticsByCategory({ organizationId }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const rows = await FindingModel.aggregate([
    {
      $match: {
        organizationId: orgObjectId,
        status: { $ne: 'FALSE_POSITIVE' },
      },
    },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
        openCount: { $sum: { $cond: [{ $eq: ['$status', 'OPEN'] }, 1, 0] } },
        criticalCount: { $sum: { $cond: [{ $eq: ['$severity', 'CRITICAL'] }, 1, 0] } },
        avgRiskScore: { $avg: '$riskScore' },
      },
    },
  ]);

  const byKey = new Map(rows.map((r) => [r._id, r]));
  return {
    categories: FINDING_CATEGORIES.map((category) => {
      const match = byKey.get(category);
      return {
        category,
        count: match?.count ?? 0,
        openCount: match?.openCount ?? 0,
        criticalCount: match?.criticalCount ?? 0,
        avgRiskScore: Math.round(match?.avgRiskScore ?? 0),
      };
    }),
  };
}

export async function getAnalyticsBySeverity({ organizationId }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const [severityRows, exposureRows] = await Promise.all([
    FindingModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          status: { $ne: 'FALSE_POSITIVE' },
        },
      },
      {
        $group: {
          _id: '$severity',
          count: { $sum: 1 },
          openCount: { $sum: { $cond: [{ $eq: ['$status', 'OPEN'] }, 1, 0] } },
          avgRiskScore: { $avg: '$riskScore' },
        },
      },
    ]),
    FindingModel.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          status: { $ne: 'FALSE_POSITIVE' },
        },
      },
      {
        $group: {
          _id: '$exposureClassification',
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const sevMap = new Map(severityRows.map((r) => [r._id, r]));
  const expMap = new Map(exposureRows.map((r) => [r._id, r]));

  return {
    severities: SEVERITY_LEVELS.map((severity) => {
      const match = sevMap.get(severity);
      return {
        severity,
        count: match?.count ?? 0,
        openCount: match?.openCount ?? 0,
        avgRiskScore: Math.round(match?.avgRiskScore ?? 0),
      };
    }),
    exposures: EXPOSURE_CLASSIFICATIONS.map((classification) => ({
      classification,
      count: expMap.get(classification)?.count ?? 0,
    })),
  };
}
