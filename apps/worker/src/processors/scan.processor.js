import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUDIT_ACTIONS } from '@dataleak/shared';
import { workerEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { runDetectionPipeline } from '../detection/pipeline.js';
import {
  AuditLogModel,
  DataSourceModel,
  FindingModel,
  NotificationModel,
  ScanJobModel,
} from '../models/index.js';
import { parseDocumentFile } from '../parsers/index.js';
import { fetchGitHubRepositoryFiles } from '../services/github-fetcher.service.js';

const MONOREPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../');

function assertSafeStoragePath(storagePath) {
  const baseDir = path.resolve(MONOREPO_ROOT, workerEnv.UPLOAD_TEMP_DIR);
  const resolved = path.resolve(storagePath);
  const rel = path.relative(baseDir, resolved);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Source storage path resolves outside allowed upload directory');
  }
  return resolved;
}

async function persistDetectedFindings({ findings, organizationId, sourceId, scanId }) {
  const now = new Date();

  for (const item of findings) {
    await FindingModel.findOneAndUpdate(
      {
        organizationId,
        fingerprint: item.fingerprint,
      },
      {
        $setOnInsert: {
          organizationId,
          sourceId,
          scanId,
          ruleId: item.ruleId,
          ruleName: item.ruleName,
          category: item.category,
          severity: item.severity,
          exposureClassification: item.exposureClassification,
          status: 'OPEN',
          fingerprint: item.fingerprint,
          filePath: item.filePath,
          lineNumber: item.lineNumber,
          location: item.location,
          detectionExplanation: item.detectionExplanation,
          remediationSuggestion: item.remediationSuggestion,
          firstDetectedAt: now,
          activityHistory: [
            {
              actorUserId: null,
              action: 'DETECTED',
              previousValue: null,
              newValue: 'OPEN',
              note: `Detected by rule ${item.ruleId} during scan`,
              createdAt: now,
            },
          ],
        },
        $set: {
          lastScanId: scanId,
          lastDetectedAt: now,
          confidence: item.confidence,
          riskScore: item.riskScore,
          riskBreakdown: item.riskBreakdown,
          redactedEvidence: item.redactedEvidence,
        },
        $inc: {
          occurrenceCount: item.occurrenceIncrement ?? 1,
        },
        $addToSet: {
          scanIds: scanId,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );
  }
}

export async function processScanJob({ scanId, organizationId, sourceIds }, deps = {}) {
  const publishEvent = deps.publishEvent ?? (async () => {});
  const onProgress = deps.onProgress ?? (async () => {});
  const startedAt = new Date();

  const scan = await ScanJobModel.findOne({ _id: scanId, organizationId });
  if (!scan) {
    logger.warn({ scanId, organizationId }, 'Scan job not found for worker processing');
    return null;
  }

  if (scan.status === 'CANCELLED' || scan.cancelRequested) {
    scan.status = 'CANCELLED';
    scan.currentStage = 'CANCELLED';
    scan.completedAt = new Date();
    await scan.save();
    return scan;
  }

  scan.status = 'RUNNING';
  scan.progress = 10;
  scan.currentStage = 'INITIALIZING';
  scan.startedAt = startedAt;
  await scan.save();

  await DataSourceModel.updateMany(
    { _id: { $in: sourceIds }, organizationId },
    { $set: { status: 'SCANNING', lastScanId: scan._id, lastScanStatus: 'RUNNING' } },
  );

  await onProgress(10);
  await publishEvent({
    event: 'scan:progress',
    scanId,
    organizationId,
    status: scan.status,
    progress: scan.progress,
    currentStage: scan.currentStage,
    stats: scan.stats,
  });

  const sourceResults = [];
  let totalLines = 0;
  let totalCharacters = 0;
  let totalSegments = 0;
  let totalFindings = 0;
  let totalCriticalFindings = 0;
  let sourcesProcessed = 0;
  let failedCount = 0;

  for (let idx = 0; idx < sourceIds.length; idx += 1) {
    const sourceId = sourceIds[idx];

    const freshScan = await ScanJobModel.findOne({ _id: scanId, organizationId })
      .select('cancelRequested status')
      .lean();
    if (!freshScan || freshScan.cancelRequested || freshScan.status === 'CANCELLED') {
      scan.status = 'CANCELLED';
      scan.currentStage = 'CANCELLED';
      scan.completedAt = new Date();
      scan.durationMs = Date.now() - startedAt.getTime();
      scan.sourceResults = sourceResults;
      scan.stats = {
        sourcesTotal: sourceIds.length,
        sourcesProcessed,
        totalLines,
        totalCharacters,
        totalSegments,
        findingsCount: totalFindings,
      };
      await scan.save();

      await DataSourceModel.updateMany(
        { _id: { $in: sourceIds }, organizationId },
        { $set: { status: 'READY', lastScanStatus: 'CANCELLED' } },
      );

      await publishEvent({
        event: 'scan:cancelled',
        scanId,
        organizationId,
        status: 'CANCELLED',
        progress: scan.progress,
        currentStage: 'CANCELLED',
        stats: scan.stats,
      });

      return scan;
    }

    const source = await DataSourceModel.findOne({ _id: sourceId, organizationId }).select(
      '+document.storagePath',
    );
    if (!source) {
      failedCount += 1;
      sourceResults.push({
        sourceId,
        sourceName: 'Unknown Source',
        status: 'FAILED',
        lineCount: 0,
        charCount: 0,
        segmentCount: 0,
        findingsCount: 0,
        error: 'Data source not found in organization',
      });
      sourcesProcessed += 1;
      continue;
    }

    try {
      scan.currentStage = `PARSING (${source.name})`;
      await scan.save();

      let lineCount = 0;
      let charCount = 0;
      let segmentCount = 0;
      let detectedFindings = [];

      if (source.type === 'DOCUMENT') {
        if (!source.document?.storagePath) {
          throw new Error('Document storage path is missing from data source');
        }

        const safePath = assertSafeStoragePath(source.document.storagePath);
        const parsed = await parseDocumentFile({
          filePath: safePath,
          extension: source.document.extension,
        });

        scan.currentStage = `DETECTING (${source.name})`;
        await scan.save();

        detectedFindings = runDetectionPipeline({
          segments: parsed.segments,
          organizationId,
          sourceName: source.name,
          sourceType: source.type,
          filePath: source.document.sanitizedName || source.name,
          hmacKey: deps.hmacKey,
        });

        lineCount = parsed.lineCount;
        charCount = parsed.charCount;
        segmentCount = parsed.segments.length;
      } else if (source.type === 'GITHUB') {
        if (source.status === 'DISCONNECTED') {
          throw new Error('GitHub repository source is disconnected');
        }
        scan.currentStage = `FETCHING REPOSITORY (${source.name})`;
        await scan.save();

        const repoResult = await fetchGitHubRepositoryFiles({
          organizationId: source.organizationId,
          source,
          fetchFn: deps.githubFetchFn,
        });

        scan.currentStage = `DETECTING (${source.name})`;
        await scan.save();

        const combinedByFingerprint = new Map();
        for (const repoFile of repoResult.files) {
          const fileFindings = runDetectionPipeline({
            segments: repoFile.segments,
            organizationId,
            sourceName: source.name,
            sourceType: source.type,
            filePath: repoFile.filePath,
            hmacKey: deps.hmacKey,
          });
          for (const finding of fileFindings) {
            if (combinedByFingerprint.has(finding.fingerprint)) {
              combinedByFingerprint.get(finding.fingerprint).occurrenceIncrement +=
                finding.occurrenceIncrement;
            } else {
              combinedByFingerprint.set(finding.fingerprint, finding);
            }
          }
        }

        detectedFindings = Array.from(combinedByFingerprint.values());
        lineCount = repoResult.lineCount;
        charCount = repoResult.charCount;
        segmentCount = repoResult.segmentCount;

        if (repoResult.commitSha && source.github) {
          source.github.lastCommitSha = repoResult.commitSha;
        }
      } else {
        throw new Error(`Unsupported source type: ${source.type}`);
      }

      await persistDetectedFindings({
        findings: detectedFindings,
        organizationId: source.organizationId,
        sourceId: source._id,
        scanId: scan._id,
      });

      totalLines += lineCount;
      totalCharacters += charCount;
      totalSegments += segmentCount;
      totalFindings += detectedFindings.length;
      totalCriticalFindings += detectedFindings.filter((f) => f.severity === 'CRITICAL').length;
      sourcesProcessed += 1;

      sourceResults.push({
        sourceId: source._id,
        sourceName: source.name,
        status: 'COMPLETED',
        lineCount,
        charCount,
        segmentCount,
        findingsCount: detectedFindings.length,
        error: null,
      });

      source.status = 'READY';
      source.lastScanId = scan._id;
      source.lastScannedAt = new Date();
      source.lastScanStatus = 'COMPLETED';
      await source.save();
    } catch (err) {
      failedCount += 1;
      sourcesProcessed += 1;
      const errMsg = err instanceof Error ? err.message.slice(0, 500) : 'Parsing failed';

      sourceResults.push({
        sourceId: source._id,
        sourceName: source.name,
        status: 'FAILED',
        lineCount: 0,
        charCount: 0,
        segmentCount: 0,
        findingsCount: 0,
        error: errMsg,
      });

      source.status = 'ERROR';
      source.lastScanId = scan._id;
      source.lastScannedAt = new Date();
      source.lastScanStatus = 'FAILED';
      await source.save();
    }

    const progress = Math.min(90, 15 + Math.round(((idx + 1) / sourceIds.length) * 75));
    scan.progress = progress;
    scan.stats = {
      sourcesTotal: sourceIds.length,
      sourcesProcessed,
      totalLines,
      totalCharacters,
      totalSegments,
      findingsCount: totalFindings,
    };
    scan.sourceResults = sourceResults;
    await scan.save();

    await onProgress(progress);
    await publishEvent({
      event: 'scan:progress',
      scanId,
      organizationId,
      status: scan.status,
      progress,
      currentStage: scan.currentStage,
      stats: scan.stats,
    });
  }

  const allFailed = failedCount > 0 && failedCount === sourceIds.length;
  scan.status = allFailed ? 'FAILED' : 'COMPLETED';
  scan.progress = 100;
  scan.currentStage = allFailed ? 'FAILED' : 'COMPLETED';
  scan.completedAt = new Date();
  scan.durationMs = Date.now() - startedAt.getTime();
  scan.errorMessage = allFailed ? 'All selected data sources failed to parse' : null;
  await scan.save();

  await AuditLogModel.create({
    organizationId,
    actorUserId: scan.triggeredByUserId,
    actorRole: null,
    action: allFailed ? AUDIT_ACTIONS.SCAN_FAILED : AUDIT_ACTIONS.SCAN_COMPLETED,
    targetType: 'ScanJob',
    targetId: scanId,
    outcome: allFailed ? 'FAILURE' : 'SUCCESS',
    metadata: {
      sourcesProcessed,
      failedCount,
      totalLines,
      totalSegments,
      findingsCount: totalFindings,
    },
  });

  await publishEvent({
    event: allFailed ? 'scan:failed' : 'scan:completed',
    scanId,
    organizationId,
    status: scan.status,
    progress: scan.progress,
    currentStage: scan.currentStage,
    stats: scan.stats,
    errorMessage: scan.errorMessage,
  });

  try {
    const scanNotif = await NotificationModel.create({
      organizationId: scan.organizationId,
      recipientUserId: null,
      type: allFailed ? 'SCAN_FAILED' : 'SCAN_COMPLETED',
      severity: allFailed ? 'HIGH' : 'LOW',
      title: allFailed ? 'Scan job failed' : 'Scan job completed',
      message: allFailed
        ? `Scan ${scanId.slice(-8)} failed: all ${sourceIds.length} source(s) could not be scanned.`
        : `Scan ${scanId.slice(-8)} finished across ${sourcesProcessed} source(s) with ${totalFindings} finding(s).`,
      entityType: 'ScanJob',
      entityId: scanId,
    });

    await publishEvent({
      event: 'notification:created',
      organizationId,
      notification: {
        id: scanNotif._id.toString(),
        organizationId,
        recipientUserId: null,
        type: scanNotif.type,
        severity: scanNotif.severity,
        title: scanNotif.title,
        message: scanNotif.message,
        entityType: scanNotif.entityType,
        entityId: scanNotif.entityId,
        isRead: false,
        createdAt: scanNotif.createdAt.toISOString(),
      },
    });

    if (!allFailed && totalCriticalFindings > 0) {
      const critNotif = await NotificationModel.create({
        organizationId: scan.organizationId,
        recipientUserId: null,
        type: 'CRITICAL_FINDINGS_DETECTED',
        severity: 'CRITICAL',
        title: 'Critical sensitive-data findings detected',
        message: `Scan ${scanId.slice(-8)} flagged ${totalCriticalFindings} critical finding(s) requiring analyst triage.`,
        entityType: 'ScanJob',
        entityId: scanId,
      });

      await publishEvent({
        event: 'notification:created',
        organizationId,
        notification: {
          id: critNotif._id.toString(),
          organizationId,
          recipientUserId: null,
          type: critNotif.type,
          severity: critNotif.severity,
          title: critNotif.title,
          message: critNotif.message,
          entityType: critNotif.entityType,
          entityId: critNotif.entityId,
          isRead: false,
          createdAt: critNotif.createdAt.toISOString(),
        },
      });
    }
  } catch (err) {
    logger.warn({ err, scanId }, 'Failed to persist or emit worker scan notification');
  }

  return scan;
}
