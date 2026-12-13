import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AUDIT_ACTIONS } from '@dataleak/shared';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  AuditLogModel,
  DataSourceModel,
  FindingModel,
  IncidentModel,
  MembershipModel,
  NotificationModel,
  OrganizationModel,
  ScanJobModel,
  UserModel,
} from '../models/index.js';
import { hashPassword, hmacFindingFingerprint } from '../utils/crypto.js';
import { getUploadBaseDir } from '../utils/file-security.js';

const DEMO_ORG_SLUG = 'meridian-fintech-demo';

async function upsertDemoUser({ email, name, password }) {
  let user = await UserModel.findOne({ email });
  if (!user) {
    const passwordHash = await hashPassword(password);
    user = await UserModel.create({
      email,
      name,
      passwordHash,
      status: 'ACTIVE',
      isEmailVerified: true,
    });
  }
  return user;
}

/**
 * Idempotently seeds a complete fictional organization with demo users, sources,
 * scan history, redacted synthetic findings, incidents, notifications, and audit logs.
 */
export async function seedDemoData() {
  const [adminUser, analystUser, devUser] = await Promise.all([
    upsertDemoUser({
      email: 'admin@meridian-demo.example',
      name: 'Meridian Admin',
      password: 'DemoAdmin#2026!',
    }),
    upsertDemoUser({
      email: 'analyst@meridian-demo.example',
      name: 'Meridian Analyst',
      password: 'DemoAnalyst#2026!',
    }),
    upsertDemoUser({
      email: 'developer@meridian-demo.example',
      name: 'Meridian Developer',
      password: 'DemoDeveloper#2026!',
    }),
  ]);

  let org = await OrganizationModel.findOne({ slug: DEMO_ORG_SLUG });
  if (!org) {
    org = await OrganizationModel.create({
      name: 'Meridian FinTech Demo',
      slug: DEMO_ORG_SLUG,
      description: 'Synthetic cybersecurity demonstration workspace for DataLeak Radar.',
      createdByUserId: adminUser._id,
      status: 'ACTIVE',
    });
  }

  const memberships = [
    { userId: adminUser._id, role: 'ADMIN' },
    { userId: analystUser._id, role: 'ANALYST' },
    { userId: devUser._id, role: 'DEVELOPER' },
  ];

  for (const m of memberships) {
    await MembershipModel.findOneAndUpdate(
      { organizationId: org._id, userId: m.userId },
      {
        $setOnInsert: {
          organizationId: org._id,
          userId: m.userId,
          role: m.role,
          status: 'ACTIVE',
          invitedByUserId: adminUser._id,
          joinedAt: new Date(),
        },
      },
      { upsert: true, new: true },
    );
  }

  const existingScan = await ScanJobModel.findOne({ organizationId: org._id });
  if (existingScan) {
    return {
      seeded: false,
      organizationId: org._id.toString(),
      organizationSlug: org.slug,
      users: {
        admin: adminUser.email,
        analyst: analystUser.email,
        developer: devUser.email,
      },
    };
  }

  // Clean up any partial artifacts from an interrupted seed run before inserting complete demo data.
  await Promise.all([
    DataSourceModel.deleteMany({ organizationId: org._id }),
    FindingModel.deleteMany({ organizationId: org._id }),
    IncidentModel.deleteMany({ organizationId: org._id }),
    NotificationModel.deleteMany({ organizationId: org._id }),
    AuditLogModel.deleteMany({ organizationId: org._id }),
  ]);

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 3600000);
  const twoDaysAgo = new Date(now.getTime() - 2 * 86400000);

  const docSourceId = new mongoose.Types.ObjectId();
  const sampleText = [
    'INTERNAL USE ONLY - Q4 Treasury & Billing Review (Synthetic Demo Artifact)',
    '',
    'Treasury Settlement IBAN: DE89370400440532013000',
    'Corporate Procurement Test Card: 4532015112830366',
    'Escalation Contact: payroll.lead@meridian-demo.internal',
    'Staging Vault Override: db_password=DemoVaultPass#9812',
    '',
  ].join('\n');
  const sampleBuffer = Buffer.from(sampleText, 'utf8');
  const orgUploadDir = path.join(getUploadBaseDir(), org._id.toString());
  await fs.mkdir(orgUploadDir, { recursive: true });
  const sampleStoragePath = path.join(orgUploadDir, `${docSourceId.toString()}.txt`);
  await fs.writeFile(sampleStoragePath, sampleBuffer);
  const sampleSha256 = crypto.createHash('sha256').update(sampleBuffer).digest('hex');

  const docSource = await DataSourceModel.create({
    _id: docSourceId,
    organizationId: org._id,
    name: 'q4-treasury-notes.txt',
    type: 'DOCUMENT',
    status: 'READY',
    uploadedByUserId: analystUser._id,
    document: {
      originalName: 'q4-treasury-notes.txt',
      sanitizedName: 'q4-treasury-notes.txt',
      extension: '.txt',
      mimeType: 'text/plain',
      sizeBytes: sampleBuffer.length,
      sha256: sampleSha256,
      storagePath: sampleStoragePath,
    },
    lastScannedAt: oneHourAgo,
    lastScanStatus: 'COMPLETED',
  });

  const repoSource = await DataSourceModel.create({
    organizationId: org._id,
    name: 'meridian-demo/billing-worker',
    type: 'GITHUB',
    status: 'READY',
    uploadedByUserId: adminUser._id,
    github: {
      repoId: 91042001,
      owner: 'meridian-demo',
      repo: 'billing-worker',
      fullName: 'meridian-demo/billing-worker',
      defaultBranch: 'main',
      private: true,
      htmlUrl: 'https://github.com/meridian-demo/billing-worker',
      lastCommitSha: '9f8e7d6c5b4a3210',
    },
    lastScannedAt: now,
    lastScanStatus: 'COMPLETED',
  });

  const scanJob = await ScanJobModel.create({
    organizationId: org._id,
    sourceIds: [docSource._id, repoSource._id],
    triggeredByUserId: adminUser._id,
    status: 'COMPLETED',
    progress: 100,
    currentStage: 'COMPLETED',
    stats: {
      sourcesTotal: 2,
      sourcesProcessed: 2,
      totalLines: 28,
      totalCharacters: 1140,
      totalSegments: 22,
      findingsCount: 4,
    },
    sourceResults: [
      {
        sourceId: docSource._id,
        sourceName: docSource.name,
        status: 'COMPLETED',
        lineCount: 6,
        charCount: 312,
        segmentCount: 5,
        findingsCount: 3,
        error: null,
      },
      {
        sourceId: repoSource._id,
        sourceName: repoSource.name,
        status: 'COMPLETED',
        lineCount: 22,
        charCount: 828,
        segmentCount: 17,
        findingsCount: 1,
        error: null,
      },
    ],
    startedAt: twoDaysAgo,
    completedAt: new Date(twoDaysAgo.getTime() + 1850),
    durationMs: 1850,
  });

  docSource.lastScanId = scanJob._id;
  repoSource.lastScanId = scanJob._id;
  await Promise.all([docSource.save(), repoSource.save()]);

  const syntheticSeeds = [
    {
      sourceId: repoSource._id,
      ruleId: 'CRED-PASSWORD-ASSIGN',
      ruleName: 'Hardcoded Password or Secret Assignment',
      category: 'CREDENTIALS',
      severity: 'CRITICAL',
      confidence: 92,
      riskScore: 91,
      exposureClassification: 'CONFIRMED_INCIDENT',
      status: 'IN_PROGRESS',
      assignedToUserId: devUser._id,
      filePath: 'config/settings.json',
      lineNumber: 7,
      location: 'config/settings.json:7',
      redactedEvidence: '"db_password": "[REDACTED:CREDENTIALS]"',
      detectionExplanation: 'Detected password assignment in repository configuration file.',
      remediationSuggestion:
        'Rotate database credentials and inject secrets via runtime environment variables.',
      fingerprintSeed: 'CRED-PASSWORD-ASSIGN:billing-worker:7',
      firstDetectedAt: twoDaysAgo,
      resolvedAt: null,
    },
    {
      sourceId: docSource._id,
      ruleId: 'FIN-PAYMENT-CARD',
      ruleName: 'Luhn-Validated Payment Card Candidate',
      category: 'FINANCIAL',
      severity: 'HIGH',
      confidence: 88,
      riskScore: 79,
      exposureClassification: 'VERIFIED_EXPOSURE',
      status: 'OPEN',
      assignedToUserId: analystUser._id,
      filePath: 'q4-treasury-notes.txt',
      lineNumber: 4,
      location: 'q4-treasury-notes.txt:4',
      redactedEvidence: 'Corporate Procurement Test Card: [REDACTED:FINANCIAL]',
      detectionExplanation: 'Matched 16-digit PAN candidate passing Luhn checksum validation.',
      remediationSuggestion: 'Mask cardholder numbers and purge unredacted billing exports.',
      fingerprintSeed: 'FIN-PAYMENT-CARD:treasury:4',
      firstDetectedAt: twoDaysAgo,
      resolvedAt: null,
    },
    {
      sourceId: docSource._id,
      ruleId: 'PII-EMAIL',
      ruleName: 'Email Address PII',
      category: 'PII',
      severity: 'MEDIUM',
      confidence: 84,
      riskScore: 54,
      exposureClassification: 'POTENTIALLY_EXPOSED',
      status: 'RESOLVED',
      assignedToUserId: devUser._id,
      filePath: 'q4-treasury-notes.txt',
      lineNumber: 5,
      location: 'q4-treasury-notes.txt:5',
      redactedEvidence: 'Escalation Contact: [REDACTED:PII]',
      detectionExplanation: 'Detected internal corporate email PII indicator.',
      remediationSuggestion:
        'Replace individual email references with generic distribution aliases.',
      fingerprintSeed: 'PII-EMAIL:treasury:5',
      firstDetectedAt: twoDaysAgo,
      resolvedAt: oneHourAgo,
    },
    {
      sourceId: docSource._id,
      ruleId: 'CONF-CLASSIFICATION-MARKER',
      ruleName: 'Confidential Document Marking',
      category: 'CONFIDENTIAL',
      severity: 'LOW',
      confidence: 78,
      riskScore: 36,
      exposureClassification: 'DETECTED',
      status: 'OPEN',
      assignedToUserId: null,
      filePath: 'q4-treasury-notes.txt',
      lineNumber: 1,
      location: 'q4-treasury-notes.txt:1',
      redactedEvidence: 'INTERNAL USE ONLY - Q4 Treasury & Billing Review',
      detectionExplanation: 'Detected internal classification banner marker.',
      remediationSuggestion: 'Confirm document sharing permissions match classification level.',
      fingerprintSeed: 'CONF-CLASSIFICATION-MARKER:treasury:1',
      firstDetectedAt: now,
      resolvedAt: null,
    },
  ];

  const createdFindings = [];
  for (const item of syntheticSeeds) {
    const finding = await FindingModel.create({
      organizationId: org._id,
      sourceId: item.sourceId,
      scanId: scanJob._id,
      lastScanId: scanJob._id,
      scanIds: [scanJob._id],
      ruleId: item.ruleId,
      ruleName: item.ruleName,
      category: item.category,
      severity: item.severity,
      confidence: item.confidence,
      riskScore: item.riskScore,
      riskBreakdown: {
        severityScore: item.severity === 'CRITICAL' ? 40 : item.severity === 'HIGH' ? 30 : 18,
        exposureContextScore: item.severity === 'CRITICAL' || item.severity === 'HIGH' ? 18 : 12,
        confidenceScore: Math.min(25, Math.round(item.confidence * 0.25)),
        impactScore: item.severity === 'CRITICAL' || item.severity === 'HIGH' ? 15 : 10,
        rationale: [
          `Base severity ${item.severity} applied.`,
          `Confidence evaluated at ${item.confidence}%.`,
          'Synthetic demonstration baseline score.',
        ],
      },
      exposureClassification: item.exposureClassification,
      status: item.status,
      fingerprint: hmacFindingFingerprint(
        `${org._id.toString()}:${item.fingerprintSeed}`,
        env.HMAC_KEY,
      ),
      filePath: item.filePath,
      lineNumber: item.lineNumber,
      location: item.location,
      redactedEvidence: item.redactedEvidence,
      detectionExplanation: item.detectionExplanation,
      remediationSuggestion: item.remediationSuggestion,
      assignedToUserId: item.assignedToUserId,
      occurrenceCount: 1,
      firstDetectedAt: item.firstDetectedAt,
      lastDetectedAt: now,
      resolvedAt: item.resolvedAt,
    });
    createdFindings.push(finding);
  }

  const activeIncident = await IncidentModel.create({
    organizationId: org._id,
    title: 'Hardcoded Staging Credential in Billing Worker Config',
    description:
      'Synthetic incident tracking credential remediation in meridian-demo/billing-worker.',
    severity: 'CRITICAL',
    status: 'INVESTIGATING',
    findingIds: [createdFindings[0]._id],
    createdByUserId: analystUser._id,
    assignedToUserId: analystUser._id,
    remediationSummary: 'Secret rotation initiated with engineering owner.',
    notes: [
      {
        authorUserId: analystUser._id,
        noteType: 'INVESTIGATION',
        content: 'Confirmed synthetic repository fixture; assigned remediation task to developer.',
        createdAt: oneHourAgo,
      },
    ],
    timeline: [
      {
        actorUserId: analystUser._id,
        action: 'INCIDENT_CREATED',
        previousValue: null,
        newValue: 'OPEN',
        summary: 'Created investigation incident from critical repository finding.',
        createdAt: twoDaysAgo,
      },
      {
        actorUserId: analystUser._id,
        action: 'STATUS_CHANGED',
        previousValue: 'OPEN',
        newValue: 'INVESTIGATING',
        summary: 'Transitioned incident to active investigation.',
        createdAt: oneHourAgo,
      },
    ],
  });

  await IncidentModel.create({
    organizationId: org._id,
    title: 'Resolved Historical Email Exposure Cleanup',
    description: 'Closed historical remediation drill verifying SLA tracking.',
    severity: 'MEDIUM',
    status: 'RESOLVED',
    findingIds: [createdFindings[2]._id],
    createdByUserId: adminUser._id,
    assignedToUserId: analystUser._id,
    remediationSummary: 'Replaced contact email with distribution alias.',
    resolvedAt: oneHourAgo,
    createdAt: twoDaysAgo,
  });

  await NotificationModel.insertMany([
    {
      organizationId: org._id,
      recipientUserId: null,
      type: 'SCAN_COMPLETED',
      severity: 'LOW',
      title: 'Demo workspace scan completed',
      message: 'Scan completed across 2 sources with 4 redacted synthetic findings.',
      entityType: 'ScanJob',
      entityId: scanJob._id.toString(),
    },
    {
      organizationId: org._id,
      recipientUserId: analystUser._id,
      type: 'INCIDENT_ASSIGNED',
      severity: 'CRITICAL',
      title: 'Incident assigned to you',
      message: `Assigned incident "${activeIncident.title}".`,
      entityType: 'Incident',
      entityId: activeIncident._id.toString(),
    },
  ]);

  await AuditLogModel.insertMany([
    {
      organizationId: org._id,
      actorUserId: adminUser._id,
      actorRole: 'ADMIN',
      action: AUDIT_ACTIONS.ORG_CREATED,
      targetType: 'Organization',
      targetId: org._id.toString(),
      outcome: 'SUCCESS',
      metadata: { slug: DEMO_ORG_SLUG },
      createdAt: twoDaysAgo,
    },
    {
      organizationId: org._id,
      actorUserId: adminUser._id,
      actorRole: 'ADMIN',
      action: AUDIT_ACTIONS.SCAN_COMPLETED,
      targetType: 'ScanJob',
      targetId: scanJob._id.toString(),
      outcome: 'SUCCESS',
      metadata: { findingsCount: 4 },
      createdAt: oneHourAgo,
    },
    {
      organizationId: org._id,
      actorUserId: analystUser._id,
      actorRole: 'ANALYST',
      action: AUDIT_ACTIONS.INCIDENT_CREATED,
      targetType: 'Incident',
      targetId: activeIncident._id.toString(),
      outcome: 'SUCCESS',
      metadata: { severity: 'CRITICAL' },
      createdAt: oneHourAgo,
    },
  ]);

  return {
    seeded: true,
    organizationId: org._id.toString(),
    organizationSlug: org.slug,
    users: {
      admin: adminUser.email,
      analyst: analystUser.email,
      developer: devUser.email,
    },
  };
}

const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  connectDatabase(env.MONGODB_URI)
    .then(() => seedDemoData())
    .then((result) => {
      logger.info({ result }, 'Demo seed completed');
      return disconnectDatabase();
    })
    .catch(async (err) => {
      logger.error({ err }, 'Demo seed failed');
      await disconnectDatabase().catch(() => {});
      process.exitCode = 1;
    });
}
