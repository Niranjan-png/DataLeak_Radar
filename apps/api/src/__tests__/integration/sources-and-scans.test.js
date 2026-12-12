import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { setScanQueueAdapter } from '../../config/queue.js';
import { AuditLogModel, DataSourceModel, ScanJobModel } from '../../models/index.js';
import { getUploadBaseDir } from '../../utils/file-security.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

function buildMinimalPdfBuffer(text = 'Synthetic Test Content') {
  const escaped = text.replace(/([()\\])/g, '\\$1');
  const stream = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const pdf =
    `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n` +
    `2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n` +
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n` +
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, 'ascii')} >>\nstream\n${stream}\nendstream\nendobj\n` +
    `trailer\n<< /Root 1 0 R >>\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}

async function buildMinimalDocxBuffer(text = 'Synthetic DOCX') {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<Types/>');
  zip.file(
    'word/document.xml',
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('Phase 3 API: Secure Uploads, File Validation & Scan Lifecycle', () => {
  const app = createApp();
  const enqueuedJobs = [];
  const cancelledJobIds = [];

  beforeAll(async () => {
    await startTestMongo();
    setScanQueueAdapter({
      enqueue: async (payload) => {
        enqueuedJobs.push(payload);
        return { jobId: `mock-job-${payload.scanId}` };
      },
      cancel: async (jobId) => {
        cancelledJobIds.push(jobId);
        return true;
      },
    });
  });

  beforeEach(async () => {
    enqueuedJobs.length = 0;
    cancelledJobIds.length = 0;
    await clearTestMongo();
    await fs.rm(getUploadBaseDir(), { recursive: true, force: true });
  });

  afterAll(async () => {
    setScanQueueAdapter(null);
    await fs.rm(getUploadBaseDir(), { recursive: true, force: true });
    await stopTestMongo();
  });

  async function registerOrgAdmin(email, orgName) {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Admin User',
      email,
      password: 'StrongPassword#2026',
      organizationName: orgName,
    });
    return {
      token: res.body.data.accessToken,
      orgId: res.body.data.activeOrganizationId,
    };
  }

  it('validates supported uploads, blocks disguised/unsafe files, and cleans up files on delete', async () => {
    const { token, orgId } = await registerOrgAdmin('upload-admin@example.com', 'Upload Org');

    // Valid TXT upload
    const txtRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('sample=ok\nline2=ok\n', 'utf8'), {
        filename: '../../etc/passwd/../../config.txt',
        contentType: 'text/plain',
      });
    expect(txtRes.status).toBe(201);
    expect(txtRes.body.data.source.document.sanitizedName).toBe('config.txt');
    expect(txtRes.body.data.source.document.storagePath).toBeUndefined();

    const sourceId = txtRes.body.data.source.id;
    const storedRecord = await DataSourceModel.findById(sourceId).select('+document.storagePath');
    const diskPath = storedRecord.document.storagePath;
    expect(path.isAbsolute(diskPath)).toBe(true);
    await expect(fs.access(diskPath)).resolves.toBeUndefined();

    // Valid PDF & DOCX uploads
    const pdfRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', buildMinimalPdfBuffer('Demo PDF'), {
        filename: 'report.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfRes.status).toBe(201);

    const docxRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', await buildMinimalDocxBuffer('Demo DOCX'), {
        filename: 'policy.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    expect(docxRes.status).toBe(201);

    // Reject unsupported extension
    const exeRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('MZbinary', 'utf8'), {
        filename: 'malware.exe',
        contentType: 'application/octet-stream',
      });
    expect(exeRes.status).toBe(400);

    // Reject binary ELF/PE disguised as .txt
    const disguisedRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02]), {
        filename: 'fake.txt',
        contentType: 'text/plain',
      });
    expect(disguisedRes.status).toBe(400);

    // Reject malformed JSON
    const badJsonRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('{ invalid json', 'utf8'), {
        filename: 'broken.json',
        contentType: 'application/json',
      });
    expect(badJsonRes.status).toBe(400);

    // Reject ZIP with path traversal disguised as DOCX
    const evilZip = new JSZip();
    evilZip.file('../escape.txt', 'escape');
    const evilZipBuf = await evilZip.generateAsync({ type: 'nodebuffer' });
    const badZipRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', evilZipBuf, {
        filename: 'evil.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    expect(badZipRes.status).toBe(400);

    // Reject oversized file (> 5 MB test limit)
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024, 'a');
    const oversizedRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', oversizedBuffer, {
        filename: 'huge.txt',
        contentType: 'text/plain',
      });
    expect(oversizedRes.status).toBe(413);

    // Delete removes DB record and file on disk
    const delRes = await request(app)
      .delete(`/api/v1/sources/${sourceId}`)
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', orgId);
    expect(delRes.status).toBe(200);
    await expect(fs.access(diskPath)).rejects.toThrow();
  });

  it('enforces multi-tenant isolation, RBAC, and full scan queue/cancel/retry lifecycle', async () => {
    const orgA = await registerOrgAdmin('org-a@example.com', 'Tenant A');
    const orgB = await registerOrgAdmin('org-b@example.com', 'Tenant B');

    // Invite a VIEWER to Tenant A
    const viewerReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Viewer A',
      email: 'viewer-a@example.com',
      password: 'StrongPassword#2026',
    });
    const inviteRes = await request(app)
      .post(`/api/v1/organizations/${orgA.orgId}/invitations`)
      .set('Authorization', `Bearer ${orgA.token}`)
      .send({ email: 'viewer-a@example.com', role: 'VIEWER' });
    await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${viewerReg.body.data.accessToken}`)
      .send({ token: inviteRes.body.data.invitationToken });

    // Viewer cannot upload or start scans
    const viewerUpload = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${viewerReg.body.data.accessToken}`)
      .set('X-Organization-Id', orgA.orgId)
      .attach('file', Buffer.from('hello', 'utf8'), {
        filename: 'viewer.txt',
        contentType: 'text/plain',
      });
    expect(viewerUpload.status).toBe(403);

    // Admin A uploads valid CSV
    const uploadRes = await request(app)
      .post('/api/v1/sources/upload')
      .set('Authorization', `Bearer ${orgA.token}`)
      .attach('file', Buffer.from('k,v\na,1\n', 'utf8'), {
        filename: 'data.csv',
        contentType: 'text/csv',
      });
    const sourceAId = uploadRes.body.data.source.id;

    // Cross-tenant isolation: Org B cannot read Org A's source or scan it
    const crossRead = await request(app)
      .get(`/api/v1/sources/${sourceAId}`)
      .set('Authorization', `Bearer ${orgB.token}`);
    expect(crossRead.status).toBe(404);

    const crossScan = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${orgB.token}`)
      .send({ sourceIds: [sourceAId] });
    expect(crossScan.status).toBe(404);

    // Start scan for Org A
    const startRes = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${orgA.token}`)
      .send({ sourceIds: [sourceAId] });
    expect(startRes.status).toBe(201);
    expect(startRes.body.data.scan.status).toBe('QUEUED');
    expect(enqueuedJobs).toHaveLength(1);
    const scanId = startRes.body.data.scan.id;

    // Deleting source while scan is QUEUED must be blocked (409)
    const blockedDelete = await request(app)
      .delete(`/api/v1/sources/${sourceAId}`)
      .set('Authorization', `Bearer ${orgA.token}`);
    expect(blockedDelete.status).toBe(409);

    // Progress & findings endpoints work
    const progressRes = await request(app)
      .get(`/api/v1/scans/${scanId}/progress`)
      .set('Authorization', `Bearer ${orgA.token}`);
    expect(progressRes.status).toBe(200);
    expect(progressRes.body.data.progress.status).toBe('QUEUED');

    const findingsRes = await request(app)
      .get(`/api/v1/scans/${scanId}/findings`)
      .set('Authorization', `Bearer ${orgA.token}`);
    expect(findingsRes.status).toBe(200);
    expect(findingsRes.body.data.findings).toEqual([]);

    // Cancel queued scan
    const cancelRes = await request(app)
      .post(`/api/v1/scans/${scanId}/cancel`)
      .set('Authorization', `Bearer ${orgA.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.scan.status).toBe('CANCELLED');
    expect(cancelledJobIds).toHaveLength(1);

    // Retry cancelled scan
    const retryRes = await request(app)
      .post(`/api/v1/scans/${scanId}/retry`)
      .set('Authorization', `Bearer ${orgA.token}`);
    expect(retryRes.status).toBe(201);
    expect(retryRes.body.data.scan.status).toBe('QUEUED');
    expect(enqueuedJobs).toHaveLength(2);

    const audits = await AuditLogModel.find({ organizationId: orgA.orgId }).lean();
    expect(audits.map((a) => a.action)).toEqual(
      expect.arrayContaining(['SOURCE_UPLOADED', 'SCAN_STARTED', 'SCAN_CANCELLED', 'SCAN_RETRIED']),
    );
    expect(await ScanJobModel.countDocuments({ organizationId: orgA.orgId })).toBe(2);
  });
});
