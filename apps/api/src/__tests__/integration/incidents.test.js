import fs from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { processScanJob } from '../../../../worker/src/processors/scan.processor.js';
import { createApp } from '../../app.js';
import { setScanQueueAdapter } from '../../config/queue.js';
import { AuditLogModel } from '../../models/index.js';
import { getUploadBaseDir } from '../../utils/file-security.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

describe('Phase 5 Integration: Incident Management, Finding Linkage & Audit Trails', () => {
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

  it('supports full incident lifecycle, finding linkage, notes, reopen RBAC, and tenant isolation', async () => {
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Incident Admin',
      email: 'inc-admin@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Incident Org A',
    });
    const adminToken = adminReg.body.data.accessToken;
    const orgAId = adminReg.body.data.activeOrganizationId;

    const orgBReg = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgB Admin',
      email: 'inc-admin-b@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Incident Org B',
    });
    const orgBToken = orgBReg.body.data.accessToken;

    const analystReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Lead Analyst',
      email: 'inc-analyst@example.com',
      password: 'StrongPassword#2026',
    });
    const analystUserId = analystReg.body.data.user.id;
    const analystToken = analystReg.body.data.accessToken;

    const viewerReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Org Viewer',
      email: 'inc-viewer@example.com',
      password: 'StrongPassword#2026',
    });
    const viewerUserId = viewerReg.body.data.user.id;
    const viewerToken = viewerReg.body.data.accessToken;

    const invAnalyst = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'inc-analyst@example.com', role: 'ANALYST' });
    await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ token: invAnalyst.body.data.invitationToken });

    const invViewer = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'inc-viewer@example.com', role: 'VIEWER' });
    await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ token: invViewer.body.data.invitationToken });

    // Upload and scan a synthetic secret file to produce a finding
    const syntheticGithubToken = ['ghp', 'FakeSyntheticToken1234567890abcd'].join('_');
    const upload = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(`GITHUB_TOKEN=${syntheticGithubToken}\n`, 'utf8'), {
        filename: 'ci.txt',
        contentType: 'text/plain',
      });
    const sourceId = upload.body.data.source.id;
    const scan = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sourceIds: [sourceId] });
    await processScanJob({
      scanId: scan.body.data.scan.id,
      organizationId: orgAId,
      sourceIds: [sourceId],
    });

    const findingsList = await request(app)
      .get('/api/v1/findings')
      .set('Authorization', `Bearer ${adminToken}`);
    const findingId = findingsList.body.data.findings[0].id;

    // Viewer cannot create incidents
    const viewerCreate = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${viewerToken}`)
      .set('X-Organization-Id', orgAId)
      .send({
        title: 'Unauthorized Incident',
        description: 'Should fail RBAC check',
        severity: 'HIGH',
      });
    expect(viewerCreate.status).toBe(403);

    // Analyst creates incident linked to finding
    const createRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Organization-Id', orgAId)
      .send({
        title: 'Exposed CI GitHub Token',
        description: 'Synthetic token verified in ci.txt artifact.',
        severity: 'CRITICAL',
        findingIds: [findingId],
        assignedToUserId: analystUserId,
      });
    expect(createRes.status).toBe(201);
    const incidentId = createRes.body.data.incident.id;
    expect(createRes.body.data.incident.findings).toHaveLength(1);

    // Finding detail now reflects CONFIRMED_INCIDENT and relatedIncidents
    const findingDetail = await request(app)
      .get(`/api/v1/findings/${findingId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(findingDetail.body.data.finding.exposureClassification).toBe('CONFIRMED_INCIDENT');
    expect(findingDetail.body.data.finding.relatedIncidents).toHaveLength(1);
    expect(findingDetail.body.data.finding.relatedIncidents[0].id).toBe(incidentId);

    // Assigning incident to VIEWER must be rejected
    const badAssign = await request(app)
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ assignedToUserId: viewerUserId });
    expect(badAssign.status).toBe(400);

    // Add investigation & remediation notes
    const noteRes = await request(app)
      .post(`/api/v1/incidents/${incidentId}/notes`)
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ noteType: 'INVESTIGATION', content: 'Verified token scope in repository config.' });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.data.incident.notes).toHaveLength(1);

    // Transition OPEN -> INVESTIGATING -> RESOLVED -> CLOSED
    await request(app)
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ status: 'INVESTIGATING' });

    const resolveRes = await request(app)
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ status: 'RESOLVED', remediationSummary: 'Token rotated and removed from artifact.' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.incident.resolvedAt).toBeTruthy();

    const closeRes = await request(app)
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ status: 'CLOSED' });
    expect(closeRes.status).toBe(200);

    // Analyst cannot reopen a CLOSED incident, ADMIN can
    const analystReopen = await request(app)
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ status: 'INVESTIGATING' });
    expect(analystReopen.status).toBe(403);

    const adminReopen = await request(app)
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INVESTIGATING', note: 'Follow-up audit requested' });
    expect(adminReopen.status).toBe(200);
    expect(adminReopen.body.data.incident.status).toBe('INVESTIGATING');

    // Cross-tenant isolation
    const crossRead = await request(app)
      .get(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossRead.status).toBe(404);

    const audits = await AuditLogModel.find({ organizationId: orgAId }).lean();
    expect(audits.map((a) => a.action)).toEqual(
      expect.arrayContaining([
        'INCIDENT_CREATED',
        'INCIDENT_NOTE_ADDED',
        'INCIDENT_RESOLVED',
        'INCIDENT_REOPENED',
      ]),
    );
  });
});
