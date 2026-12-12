import fs from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { processScanJob } from '../../../../worker/src/processors/scan.processor.js';
import { createApp } from '../../app.js';
import { setScanQueueAdapter } from '../../config/queue.js';
import { AuditLogModel, FindingModel } from '../../models/index.js';
import { getUploadBaseDir } from '../../utils/file-security.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

describe('Phase 4 Integration: Detection Persistence, Redaction, Deduplication & Findings RBAC', () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestMongo();
    setScanQueueAdapter({
      enqueue: async (payload) => ({ jobId: `test-${payload.scanId}` }),
      cancel: async () => true,
    });
  });

  beforeEach(async () => {
    await clearTestMongo();
    await fs.rm(getUploadBaseDir(), { recursive: true, force: true });
  });

  afterAll(async () => {
    setScanQueueAdapter(null);
    await fs.rm(getUploadBaseDir(), { recursive: true, force: true });
    await stopTestMongo();
  });

  it('persists redacted findings, deduplicates across rescans, and enforces DEVELOPER & tenant isolation', async () => {
    // 1. Register Org A Admin
    const adminRes = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgA Admin',
      email: 'admin-f@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Findings Org A',
    });
    const adminToken = adminRes.body.data.accessToken;
    const orgAId = adminRes.body.data.activeOrganizationId;

    // 2. Register Org B Admin (cross-tenant actor)
    const orgBRes = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgB Admin',
      email: 'admin-b-f@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Findings Org B',
    });
    const orgBToken = orgBRes.body.data.accessToken;

    // 3. Register and invite Developer & Viewer into Org A
    const devReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Dev Member',
      email: 'dev-f@example.com',
      password: 'StrongPassword#2026',
    });
    const devUserId = devReg.body.data.user.id;
    const devToken = devReg.body.data.accessToken;

    const invDev = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'dev-f@example.com', role: 'DEVELOPER' });
    await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${devToken}`)
      .send({ token: invDev.body.data.invitationToken });

    // 4. Upload synthetic document containing fake credentials + PII + placeholder false positive
    const fakeAws = ['AKIA', 'IOSFODNN7', 'EXAMPLE'].join('');
    const fakeEmail = 'finance.lead@acme-synthetic.org';
    const sampleBody = [
      `AWS_ACCESS_KEY_ID=${fakeAws}`,
      `finance_contact=${fakeEmail}`,
      'API_KEY=changeme_placeholder_token',
    ].join('\n');

    const uploadRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(sampleBody, 'utf8'), {
        filename: 'prod-secrets.txt',
        contentType: 'text/plain',
      });
    const sourceId = uploadRes.body.data.source.id;

    // 5. Run first scan + worker detection
    const scan1Res = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sourceIds: [sourceId] });
    const scan1Id = scan1Res.body.data.scan.id;

    await processScanJob({
      scanId: scan1Id,
      organizationId: orgAId,
      sourceIds: [sourceId],
    });

    const listRes = await request(app)
      .get('/api/v1/findings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.findings).toHaveLength(2);

    // Ensure raw secrets never appear in API responses or MongoDB
    expect(JSON.stringify(listRes.body)).not.toContain(fakeAws);
    const dbFindings = await FindingModel.find({ organizationId: orgAId }).lean();
    expect(JSON.stringify(dbFindings)).not.toContain(fakeAws);

    // Summary endpoint reflects real counts
    const summaryRes = await request(app)
      .get('/api/v1/findings/summary')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.summary.total).toBe(2);
    expect(summaryRes.body.data.summary.bySeverity.CRITICAL).toBe(1);

    // 6. Run second scan -> deduplicates via HMAC fingerprint (still 2 findings, occurrenceCount=2)
    const scan2Res = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sourceIds: [sourceId] });
    await processScanJob({
      scanId: scan2Res.body.data.scan.id,
      organizationId: orgAId,
      sourceIds: [sourceId],
    });

    const afterRescan = await request(app)
      .get('/api/v1/findings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(afterRescan.body.data.findings).toHaveLength(2);
    expect(afterRescan.body.data.findings[0].occurrenceCount).toBe(2);

    // 7. Assign only the AWS finding to Developer
    const awsFinding = afterRescan.body.data.findings.find(
      (f) => f.ruleId === 'CRED-AWS-ACCESS-KEY',
    );
    const emailFinding = afterRescan.body.data.findings.find((f) => f.ruleId === 'PII-EMAIL');

    const assignRes = await request(app)
      .patch(`/api/v1/findings/${awsFinding.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedToUserId: devUserId, note: 'Assign to developer for rotation' });
    expect(assignRes.status).toBe(200);

    // Developer sees ONLY assigned finding
    const devList = await request(app)
      .get('/api/v1/findings')
      .set('Authorization', `Bearer ${devToken}`)
      .set('X-Organization-Id', orgAId);
    expect(devList.status).toBe(200);
    expect(devList.body.data.findings).toHaveLength(1);
    expect(devList.body.data.findings[0].id).toBe(awsFinding.id);

    // Developer cannot inspect unassigned finding
    const devForbiddenGet = await request(app)
      .get(`/api/v1/findings/${emailFinding.id}`)
      .set('Authorization', `Bearer ${devToken}`)
      .set('X-Organization-Id', orgAId);
    expect(devForbiddenGet.status).toBe(403);

    // Developer can submit remediation update (RESOLVED) on assigned finding
    const devResolve = await request(app)
      .patch(`/api/v1/findings/${awsFinding.id}/status`)
      .set('Authorization', `Bearer ${devToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ status: 'RESOLVED', note: 'Rotated key in IAM and updated secret store' });
    expect(devResolve.status).toBe(200);
    expect(devResolve.body.data.finding.status).toBe('RESOLVED');

    // Developer cannot mark false positive
    const devFpAttempt = await request(app)
      .post(`/api/v1/findings/${awsFinding.id}/false-positive`)
      .set('Authorization', `Bearer ${devToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ reason: 'Not authorized' });
    expect(devFpAttempt.status).toBe(403);

    // Admin marks email finding as false positive
    const adminFp = await request(app)
      .post(`/api/v1/findings/${emailFinding.id}/false-positive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Public role-based finance alias intentionally published' });
    expect(adminFp.status).toBe(200);
    expect(adminFp.body.data.finding.status).toBe('FALSE_POSITIVE');

    // Cross-tenant isolation: Org B Admin cannot access Org A findings
    const crossGet = await request(app)
      .get(`/api/v1/findings/${awsFinding.id}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossGet.status).toBe(404);

    const audits = await AuditLogModel.find({ organizationId: orgAId }).lean();
    expect(audits.map((a) => a.action)).toEqual(
      expect.arrayContaining([
        'FINDING_ASSIGNED',
        'FINDING_STATUS_UPDATED',
        'FINDING_MARKED_FALSE_POSITIVE',
      ]),
    );
  });
});
