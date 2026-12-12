import fs from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { processScanJob } from '../../../../worker/src/processors/scan.processor.js';
import { createApp } from '../../app.js';
import { setScanQueueAdapter } from '../../config/queue.js';
import { AuditLogModel, DataSourceModel, ScanJobModel } from '../../models/index.js';
import { getUploadBaseDir } from '../../utils/file-security.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

describe('Phase 3 E2E: API Upload -> Worker Parsing -> Scan Completion & Cancellation', () => {
  const app = createApp();
  const emittedEvents = [];

  beforeAll(async () => {
    await startTestMongo();
    setScanQueueAdapter({
      enqueue: async (payload) => ({ jobId: `test-${payload.scanId}` }),
      cancel: async () => true,
    });
  });

  beforeEach(async () => {
    emittedEvents.length = 0;
    await clearTestMongo();
    await fs.rm(getUploadBaseDir(), { recursive: true, force: true });
  });

  afterAll(async () => {
    setScanQueueAdapter(null);
    await fs.rm(getUploadBaseDir(), { recursive: true, force: true });
    await stopTestMongo();
  });

  it('executes processScanJob across uploaded files, persists parse statistics, and emits progress events', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Pipeline Admin',
      email: 'pipeline@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Pipeline Org',
    });
    const token = reg.body.data.accessToken;
    const orgId = reg.body.data.activeOrganizationId;

    const txtUpload = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('alpha=1\nbeta=2\ngamma=3\n', 'utf8'), {
        filename: 'env-sample.txt',
        contentType: 'text/plain',
      });
    const jsonUpload = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from(JSON.stringify({ app: { region: 'us-east-1' } }), 'utf8'), {
        filename: 'settings.json',
        contentType: 'application/json',
      });

    const sourceIds = [txtUpload.body.data.source.id, jsonUpload.body.data.source.id];

    const scanRes = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${token}`)
      .send({ sourceIds });
    expect(scanRes.status).toBe(201);
    const scanId = scanRes.body.data.scan.id;

    await processScanJob(
      { scanId, organizationId: orgId, sourceIds },
      {
        publishEvent: async (evt) => {
          emittedEvents.push(evt);
        },
      },
    );

    const updatedScan = await ScanJobModel.findById(scanId).lean();
    expect(updatedScan.status).toBe('COMPLETED');
    expect(updatedScan.progress).toBe(100);
    expect(updatedScan.stats.sourcesProcessed).toBe(2);
    expect(updatedScan.stats.totalSegments).toBe(4);
    expect(updatedScan.sourceResults).toHaveLength(2);

    const updatedSource = await DataSourceModel.findById(sourceIds[0]).lean();
    expect(updatedSource.status).toBe('READY');
    expect(updatedSource.lastScanStatus).toBe('COMPLETED');

    expect(emittedEvents.some((e) => e.event === 'scan:progress')).toBe(true);
    expect(emittedEvents.some((e) => e.event === 'scan:completed')).toBe(true);

    const completedAudit = await AuditLogModel.findOne({
      organizationId: orgId,
      action: 'SCAN_COMPLETED',
    }).lean();
    expect(completedAudit).not.toBeNull();
  });

  it('halts worker processing cleanly when cancelRequested is flagged', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Cancel Admin',
      email: 'cancel-worker@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Cancel Org',
    });
    const token = reg.body.data.accessToken;
    const orgId = reg.body.data.activeOrganizationId;

    const upload = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('line1\nline2\n', 'utf8'), {
        filename: 'cancel.txt',
        contentType: 'text/plain',
      });
    const sourceId = upload.body.data.source.id;

    const scanRes = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${token}`)
      .send({ sourceIds: [sourceId] });
    const scanId = scanRes.body.data.scan.id;

    await ScanJobModel.updateOne({ _id: scanId }, { $set: { cancelRequested: true } });

    await processScanJob(
      { scanId, organizationId: orgId, sourceIds: [sourceId] },
      { publishEvent: async (evt) => emittedEvents.push(evt) },
    );

    const updatedScan = await ScanJobModel.findById(scanId).lean();
    expect(updatedScan.status).toBe('CANCELLED');
  });
});
