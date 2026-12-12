import fs from 'node:fs/promises';
import JSZip from 'jszip';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { processScanJob } from '../../../../worker/src/processors/scan.processor.js';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { setScanQueueAdapter } from '../../config/queue.js';
import { getUploadBaseDir } from '../../utils/file-security.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

describe('Phase 8 Security & Multi-Tenant Isolation Verification', () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestMongo();
    setScanQueueAdapter({
      enqueue: async (payload) => ({ jobId: `sec-${payload.scanId}` }),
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

  it('rejects unauthenticated and forged-token requests across all protected endpoints', async () => {
    const endpoints = [
      ['get', '/api/v1/sources'],
      ['get', '/api/v1/scans'],
      ['get', '/api/v1/findings'],
      ['get', '/api/v1/incidents'],
      ['get', '/api/v1/analytics/overview'],
      ['get', '/api/v1/notifications'],
      ['get', '/api/v1/audit-logs'],
    ];

    for (const [method, endpoint] of endpoints) {
      const noTokenRes = await request(app)[method](endpoint);
      expect(noTokenRes.status).toBe(401);

      const forgedRes = await request(app)
        [method](endpoint)
        .set('Authorization', 'Bearer invalid.jwt.signature');
      expect(forgedRes.status).toBe(401);
    }
  });

  it('blocks malicious uploads (disguised binary, zip path traversal, oversized payload, archive bomb)', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Sec Admin',
      email: 'sec-admin@meridian.example',
      password: 'StrongPassword#2026',
      organizationName: 'Meridian Security',
    });
    const token = reg.body.data.accessToken;

    // 1. Disguised Windows PE/MZ binary uploaded with .txt extension
    const mzBinary = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const disguisedRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', mzBinary, { filename: 'notes.txt', contentType: 'text/plain' });
    expect(disguisedRes.status).toBe(400);

    // 2. Unsupported extension (.exe)
    const unsupportedRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('echo test', 'utf8'), {
        filename: 'payload.exe',
        contentType: 'application/octet-stream',
      });
    expect(unsupportedRes.status).toBe(400);

    // 3. ZIP archive containing path-traversal entry uploaded as .docx
    const traversalZip = new JSZip();
    traversalZip.file('[Content_Types].xml', '<Types/>');
    traversalZip.file('../../etc/passwd', 'root:x:0:0:');
    const traversalBuf = await traversalZip.generateAsync({ type: 'nodebuffer' });
    const traversalRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', traversalBuf, {
        filename: 'traversal.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    expect(traversalRes.status).toBe(400);

    // 4. Archive bomb (> MAX_UNCOMPRESSED_SIZE_MB = 10 MB in test env) compressed tightly into .xlsx
    const bombZip = new JSZip();
    bombZip.file('[Content_Types].xml', '<Types/>');
    bombZip.file('xl/sharedStrings.xml', 'A'.repeat(12 * 1024 * 1024));
    const bombBuf = await bombZip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
    });
    const bombRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', bombBuf, {
        filename: 'bomb.xlsx',
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    expect(bombRes.status).toBe(400);
  });

  it('neutralizes NoSQL injection payloads and prevents cross-tenant horizontal access', async () => {
    const tenantAReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Tenant A Admin',
      email: 'tenanta@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Tenant Alpha',
    });
    const tokenA = tenantAReg.body.data.accessToken;
    const orgAId = tenantAReg.body.data.activeOrganizationId;

    const tenantBReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Tenant B Admin',
      email: 'tenantb@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Tenant Beta',
    });
    const tokenB = tenantBReg.body.data.accessToken;

    // NoSQL operator injection attempt during login
    const sqliLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $ne: '' }, password: { $gt: '' } });
    expect(sqliLoginRes.status).toBe(400);

    // Seed Tenant A source -> scan -> finding -> incident
    const fakeKey = ['AKIA', 'IOSFODNN7', 'EXAMPLR'].join('');
    const uploadRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from(`AWS_ACCESS_KEY_ID=${fakeKey}\n`, 'utf8'), {
        filename: 'alpha-keys.txt',
        contentType: 'text/plain',
      });
    const sourceId = uploadRes.body.data.source.id;

    const scanRes = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ sourceIds: [sourceId] });
    const scanId = scanRes.body.data.scan.id;

    await processScanJob(
      { scanId, organizationId: orgAId, sourceIds: [sourceId] },
      { hmacKey: env.HMAC_KEY },
    );

    const findingsA = await request(app)
      .get('/api/v1/findings')
      .set('Authorization', `Bearer ${tokenA}`);
    const findingId = findingsA.body.data.findings[0].id;

    const incidentRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Alpha Secret Exposure',
        description: 'Tenant A confidential incident.',
        severity: 'CRITICAL',
        findingIds: [findingId],
      });
    const incidentId = incidentRes.body.data.incident.id;

    const notifsA = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokenA}`);
    const notifId = notifsA.body.data.notifications[0].id;

    // Tenant B must be blocked from accessing Tenant A's org header or any resource ID
    const spoofHeaderRes = await request(app)
      .get('/api/v1/findings')
      .set('Authorization', `Bearer ${tokenB}`)
      .set('X-Organization-Id', orgAId);
    expect(spoofHeaderRes.status).toBe(403);

    const crossTenantChecks = [
      ['get', `/api/v1/organizations/${orgAId}`, 403],
      ['get', `/api/v1/sources/${sourceId}`, 404],
      ['get', `/api/v1/sources/${sourceId}/scans`, 404],
      ['get', `/api/v1/scans/${scanId}`, 404],
      ['get', `/api/v1/scans/${scanId}/findings`, 404],
      ['get', `/api/v1/findings/${findingId}`, 404],
      ['get', `/api/v1/incidents/${incidentId}`, 404],
      ['patch', `/api/v1/notifications/${notifId}/read`, 404],
    ];

    for (const [method, url, expectedStatus] of crossTenantChecks) {
      const res = await request(app)[method](url).set('Authorization', `Bearer ${tokenB}`);
      expect(res.status).toBe(expectedStatus);
    }
  });
});
