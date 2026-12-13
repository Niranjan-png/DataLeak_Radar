import fs from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedDemoData } from '../../scripts/seed-demo.js';
import { getUploadBaseDir } from '../../utils/file-security.js';
import {
  AuditLogModel,
  DataSourceModel,
  FindingModel,
  IncidentModel,
  NotificationModel,
  ScanJobModel,
} from '../../models/index.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

describe('Phase 8 Demo Seed Script Verification', () => {
  beforeAll(async () => {
    await startTestMongo();
  });

  beforeEach(async () => {
    await clearTestMongo();
    await fs.rm(getUploadBaseDir(), { recursive: true, force: true });
  });

  afterAll(async () => {
    await fs.rm(getUploadBaseDir(), { recursive: true, force: true });
    await stopTestMongo();
  });

  it('idempotently seeds fictional organization, roles, sources, scan history, redacted findings, incidents, notifications, and audit logs', async () => {
    const firstRun = await seedDemoData();
    expect(firstRun.seeded).toBe(true);
    expect(firstRun.users.admin).toBe('admin@meridian-demo.example');
    expect(firstRun.users.analyst).toBe('analyst@meridian-demo.example');
    expect(firstRun.users.developer).toBe('developer@meridian-demo.example');

    const secondRun = await seedDemoData();
    expect(secondRun.seeded).toBe(false);
    expect(secondRun.organizationId).toBe(firstRun.organizationId);

    const [sourcesCount, scansCount, findingsCount, incidentsCount, notifCount, auditCount] =
      await Promise.all([
        DataSourceModel.countDocuments({ organizationId: firstRun.organizationId }),
        ScanJobModel.countDocuments({ organizationId: firstRun.organizationId }),
        FindingModel.countDocuments({ organizationId: firstRun.organizationId }),
        IncidentModel.countDocuments({ organizationId: firstRun.organizationId }),
        NotificationModel.countDocuments({ organizationId: firstRun.organizationId }),
        AuditLogModel.countDocuments({ organizationId: firstRun.organizationId }),
      ]);

    expect(sourcesCount).toBe(2);
    expect(scansCount).toBe(1);
    expect(findingsCount).toBe(4);
    expect(incidentsCount).toBe(2);
    expect(notifCount).toBe(2);
    expect(auditCount).toBe(3);

    const findings = await FindingModel.find({ organizationId: firstRun.organizationId }).lean();
    for (const finding of findings) {
      expect(finding.redactedEvidence).not.toContain('DemoRepoPassword#6420');
      expect(finding.redactedEvidence).not.toContain('4532015112830366');
    }
  });
});
