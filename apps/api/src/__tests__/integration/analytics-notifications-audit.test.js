import fs from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { processScanJob } from '../../../../worker/src/processors/scan.processor.js';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { setScanQueueAdapter } from '../../config/queue.js';
import { NotificationModel } from '../../models/index.js';
import { getUploadBaseDir } from '../../utils/file-security.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

describe('Phase 7 Integration: Analytics Aggregations, Real-Time Notifications & Audit Explorer', () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestMongo();
    setScanQueueAdapter({
      enqueue: async (payload) => ({ jobId: `p7-${payload.scanId}` }),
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

  it('computes real analytics metrics from MongoDB, delivers role/user-scoped notifications, and enforces audit RBAC & tenant isolation', async () => {
    // Register Org A Admin, Analyst, Developer and Org B Admin
    const adminAReg = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgA Admin',
      email: 'p7-admin@orga.example',
      password: 'StrongPassword#2026',
      organizationName: 'Analytics Org A',
    });
    const adminAToken = adminAReg.body.data.accessToken;
    const orgAId = adminAReg.body.data.activeOrganizationId;

    const analystAReg = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgA Analyst',
      email: 'p7-analyst@orga.example',
      password: 'StrongPassword#2026',
    });
    const analystAId = analystAReg.body.data.user.id;
    const analystAToken = analystAReg.body.data.accessToken;

    const devAReg = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgA Dev',
      email: 'p7-dev@orga.example',
      password: 'StrongPassword#2026',
    });
    const devAToken = devAReg.body.data.accessToken;

    const invAnalyst = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ email: 'p7-analyst@orga.example', role: 'ANALYST' });
    await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${analystAToken}`)
      .send({ token: invAnalyst.body.data.invitationToken });

    const invDev = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ email: 'p7-dev@orga.example', role: 'DEVELOPER' });
    await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${devAToken}`)
      .send({ token: invDev.body.data.invitationToken });

    const orgBReg = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgB Admin',
      email: 'p7-admin@orgb.example',
      password: 'StrongPassword#2026',
      organizationName: 'Analytics Org B',
    });
    const orgBToken = orgBReg.body.data.accessToken;

    // Upload synthetic credential & PII document into Org A
    const fakeAws = ['AKIA', 'IOSFODNN7EXAMPLX'].join('');
    const fakeGithub = ['ghp', 'AnalyticsTestTokenABC1234567890XYZ'].join('_');
    const docText = [
      `AWS_ACCESS_KEY_ID=${fakeAws}`,
      `GITHUB_TOKEN=${fakeGithub}`,
      'CUSTOMER_EMAIL=bob.taylor@acme-client.example',
    ].join('\n');

    const uploadRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${adminAToken}`)
      .attach('file', Buffer.from(docText, 'utf8'), {
        filename: 'prod-secrets.txt',
        contentType: 'text/plain',
      });
    expect(uploadRes.status).toBe(201);
    const sourceId = uploadRes.body.data.source.id;

    // Start scan -> SCAN_STARTED notification created
    const scanStartRes = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ sourceIds: [sourceId] });
    expect(scanStartRes.status).toBe(201);
    const scanId = scanStartRes.body.data.scan.id;

    // Execute worker -> SCAN_COMPLETED + CRITICAL_FINDINGS_DETECTED notifications created
    const workerEvents = [];
    await processScanJob(
      { scanId, organizationId: orgAId, sourceIds: [sourceId] },
      { hmacKey: env.HMAC_KEY, publishEvent: async (ev) => workerEvents.push(ev) },
    );

    expect(workerEvents.some((e) => e.event === 'notification:created')).toBe(true);

    const findingsRes = await request(app)
      .get('/api/v1/findings')
      .set('Authorization', `Bearer ${adminAToken}`);
    expect(findingsRes.status).toBe(200);
    const findings = findingsRes.body.data.findings;
    expect(findings.length).toBeGreaterThanOrEqual(2);

    // Resolve first finding -> REMEDIATION_COMPLETED notification
    const resolveFindingRes = await request(app)
      .patch(`/api/v1/findings/${findings[0].id}/status`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ status: 'RESOLVED', note: 'Rotated synthetic test secret' });
    expect(resolveFindingRes.status).toBe(200);

    // Create incident assigned to Analyst -> targeted INCIDENT_ASSIGNED notification
    const createIncRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        title: 'Exposed Production Keys in Text Export',
        description: 'Requires analyst validation and rotation verification.',
        severity: 'CRITICAL',
        assignedToUserId: analystAId,
        findingIds: [findings[1].id],
      });
    expect(createIncRes.status).toBe(201);
    const incidentId = createIncRes.body.data.incident.id;

    // Add note -> INCIDENT_UPDATED, then resolve -> REMEDIATION_COMPLETED
    await request(app)
      .post(`/api/v1/incidents/${incidentId}/notes`)
      .set('Authorization', `Bearer ${analystAToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ noteType: 'INVESTIGATION', content: 'Verified rotation audit proof.' });

    const resolveIncRes = await request(app)
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${analystAToken}`)
      .set('X-Organization-Id', orgAId)
      .send({ status: 'RESOLVED', remediationSummary: 'All keys rotated.' });
    expect(resolveIncRes.status).toBe(200);

    // Verify Analytics Overview matches database records accurately
    const overviewRes = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${adminAToken}`);
    expect(overviewRes.status).toBe(200);
    const { overview } = overviewRes.body.data;
    expect(overview.scans.total).toBe(1);
    expect(overview.scans.completed).toBe(1);
    expect(overview.scans.failed).toBe(0);
    expect(overview.findings.total).toBe(findings.length);
    expect(overview.findings.resolved).toBe(1);
    expect(overview.findings.critical).toBeGreaterThanOrEqual(1);
    expect(overview.findings.remediationRatePct).toBe(Math.round((1 / findings.length) * 100));
    expect(overview.incidents.total).toBe(1);
    expect(overview.incidents.resolved).toBe(1);
    expect(overview.incidents.open).toBe(0);
    expect(overview.averageRemediationHours).toBeGreaterThanOrEqual(0);
    expect(overview.topSources).toHaveLength(1);
    expect(overview.topSources[0].sourceName).toBe('prod-secrets.txt');
    expect(overview.recentEvents.length).toBeGreaterThan(0);

    // Verify Trends, Categories, and Severity endpoints
    const [trendsRes, catRes, sevRes] = await Promise.all([
      request(app)
        .get('/api/v1/analytics/trends?days=7')
        .set('Authorization', `Bearer ${adminAToken}`),
      request(app)
        .get('/api/v1/analytics/categories')
        .set('Authorization', `Bearer ${adminAToken}`),
      request(app).get('/api/v1/analytics/severity').set('Authorization', `Bearer ${adminAToken}`),
    ]);
    expect(trendsRes.status).toBe(200);
    expect(trendsRes.body.data.series).toHaveLength(7);
    const totalTrendDetected = trendsRes.body.data.series.reduce(
      (s, d) => s + d.findingsDetected,
      0,
    );
    const totalTrendResolved = trendsRes.body.data.series.reduce(
      (s, d) => s + d.findingsResolved,
      0,
    );
    expect(totalTrendDetected).toBe(findings.length);
    expect(totalTrendResolved).toBe(1);

    expect(catRes.status).toBe(200);
    const credCat = catRes.body.data.categories.find((c) => c.category === 'CREDENTIALS');
    expect(credCat.count).toBeGreaterThanOrEqual(1);

    expect(sevRes.status).toBe(200);
    const critSev = sevRes.body.data.severities.find((s) => s.severity === 'CRITICAL');
    expect(critSev.count).toBeGreaterThanOrEqual(1);

    // Verify Developer cannot read org-wide analytics (analytics:read is ADMIN/ANALYST/VIEWER)
    const devAnalyticsRes = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${devAToken}`)
      .set('X-Organization-Id', orgAId);
    expect(devAnalyticsRes.status).toBe(403);

    // Verify targeted vs broadcast Notifications + per-user read isolation
    const analystNotifsRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${analystAToken}`)
      .set('X-Organization-Id', orgAId);
    expect(analystNotifsRes.status).toBe(200);
    const analystNotifs = analystNotifsRes.body.data.notifications;
    const analystTypes = analystNotifs.map((n) => n.type);
    expect(analystTypes).toEqual(
      expect.arrayContaining([
        'SCAN_STARTED',
        'SCAN_COMPLETED',
        'CRITICAL_FINDINGS_DETECTED',
        'INCIDENT_ASSIGNED',
        'INCIDENT_UPDATED',
        'REMEDIATION_COMPLETED',
      ]),
    );

    const adminNotifsRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${adminAToken}`);
    expect(adminNotifsRes.status).toBe(200);
    // Admin was NOT the assigned analyst, so targeted INCIDENT_ASSIGNED notification is only in Analyst's inbox
    expect(adminNotifsRes.body.data.notifications.some((n) => n.type === 'INCIDENT_ASSIGNED')).toBe(
      false,
    );

    // Mark one notification read as Analyst; Admin unread state on broadcast remains unchanged
    const broadcastNotif = analystNotifs.find((n) => n.recipientUserId === null);
    const markOneRes = await request(app)
      .patch(`/api/v1/notifications/${broadcastNotif.id}/read`)
      .set('Authorization', `Bearer ${analystAToken}`)
      .set('X-Organization-Id', orgAId);
    expect(markOneRes.status).toBe(200);
    expect(markOneRes.body.data.notification.isRead).toBe(true);

    const adminNotifAfterAnalystRead = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${adminAToken}`);
    const adminViewOfSameNotif = adminNotifAfterAnalystRead.body.data.notifications.find(
      (n) => n.id === broadcastNotif.id,
    );
    expect(adminViewOfSameNotif.isRead).toBe(false);

    const markAllRes = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${analystAToken}`)
      .set('X-Organization-Id', orgAId);
    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body.data.unreadCount).toBe(0);

    // Verify Audit Logs API + RBAC + tenant isolation
    const auditAdminRes = await request(app)
      .get('/api/v1/audit-logs?action=SCAN_COMPLETED')
      .set('Authorization', `Bearer ${adminAToken}`);
    expect(auditAdminRes.status).toBe(200);
    expect(auditAdminRes.body.data.auditLogs.length).toBeGreaterThanOrEqual(1);
    expect(auditAdminRes.body.data.auditLogs[0].action).toBe('SCAN_COMPLETED');

    const auditDevRes = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${devAToken}`)
      .set('X-Organization-Id', orgAId);
    expect(auditDevRes.status).toBe(403);

    // Org B multi-tenant isolation checks
    const [orgBOverview, orgBNotifs, orgBAudit] = await Promise.all([
      request(app).get('/api/v1/analytics/overview').set('Authorization', `Bearer ${orgBToken}`),
      request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${orgBToken}`),
      request(app).get('/api/v1/audit-logs').set('Authorization', `Bearer ${orgBToken}`),
    ]);
    expect(orgBOverview.body.data.overview.scans.total).toBe(0);
    expect(orgBOverview.body.data.overview.findings.total).toBe(0);
    expect(orgBNotifs.body.data.notifications).toHaveLength(0);
    expect(
      orgBAudit.body.data.auditLogs.every(
        (l) => l.action === 'USER_REGISTERED' || l.action === 'ORG_CREATED',
      ),
    ).toBe(true);
    expect(
      orgBAudit.body.data.auditLogs.every(
        (l) => l.organizationId === orgBReg.body.data.activeOrganizationId,
      ),
    ).toBe(true);

    // Ensure no raw synthetic secrets were leaked into persisted notifications or audit logs
    const allNotifDocs = await NotificationModel.find({}).lean();
    expect(JSON.stringify(allNotifDocs)).not.toContain(fakeAws);
    expect(JSON.stringify(allNotifDocs)).not.toContain(fakeGithub);
    expect(JSON.stringify(auditAdminRes.body)).not.toContain(fakeAws);
    expect(JSON.stringify(auditAdminRes.body)).not.toContain(fakeGithub);
  });
});
