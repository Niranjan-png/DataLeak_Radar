import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { processScanJob } from '../../../../worker/src/processors/scan.processor.js';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { setScanQueueAdapter } from '../../config/queue.js';
import {
  AuditLogModel,
  DataSourceModel,
  FindingModel,
  GitHubConnectionModel,
  ScanJobModel,
} from '../../models/index.js';
import { setGitHubFetchImplementation } from '../../services/github.service.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

function signWebhookPayload(rawPayload, secret) {
  const digest = crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');
  return `sha256=${digest}`;
}

describe('Phase 6 API & Worker Integration: GitHub OAuth, Repositories, Scanning & Webhooks', () => {
  const app = createApp();
  const enqueuedJobs = [];
  const originalGitHubConfig = {
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
    webhookSecret: env.GITHUB_WEBHOOK_SECRET,
  };

  beforeAll(async () => {
    await startTestMongo();
    setScanQueueAdapter({
      enqueue: async (payload) => {
        enqueuedJobs.push(payload);
        return { jobId: `gh-job-${payload.scanId}` };
      },
      cancel: async () => true,
    });
  });

  beforeEach(async () => {
    enqueuedJobs.length = 0;
    env.GITHUB_CLIENT_ID = originalGitHubConfig.clientId;
    env.GITHUB_CLIENT_SECRET = originalGitHubConfig.clientSecret;
    env.GITHUB_WEBHOOK_SECRET = originalGitHubConfig.webhookSecret;
    setGitHubFetchImplementation(null);
    await clearTestMongo();
  });

  afterEach(() => {
    setGitHubFetchImplementation(null);
  });

  afterAll(async () => {
    env.GITHUB_CLIENT_ID = originalGitHubConfig.clientId;
    env.GITHUB_CLIENT_SECRET = originalGitHubConfig.clientSecret;
    env.GITHUB_WEBHOOK_SECRET = originalGitHubConfig.webhookSecret;
    setScanQueueAdapter(null);
    await stopTestMongo();
  });

  async function registerOrgAdmin(email, orgName) {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: `${orgName} Admin`,
        email,
        password: 'StrongPassword#2026',
        organizationName: orgName,
      });
    return {
      token: reg.body.data.accessToken,
      orgId: reg.body.data.activeOrganizationId,
      userId: reg.body.data.user.id,
    };
  }

  it('honestly reports unconfigured GitHub state when OAuth env keys are absent', async () => {
    const admin = await registerOrgAdmin('unconfigured@acme.example', 'Unconfigured Org');

    const statusRes = await request(app)
      .get('/api/v1/sources/github/status')
      .set('Authorization', `Bearer ${admin.token}`);

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.configured).toBe(false);
    expect(statusRes.body.data.connected).toBe(false);

    const connectRes = await request(app)
      .post('/api/v1/sources/github/connect')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ redirectPath: '/sources' });

    expect(connectRes.status).toBe(503);
    expect(connectRes.body.error.code).toBe('GITHUB_NOT_CONFIGURED');
  });

  it('completes OAuth flow with encrypted token storage, repository authorization, cross-tenant isolation, repo scanning, webhook verification, and disconnect', async () => {
    env.GITHUB_CLIENT_ID = 'test-gh-client-id';
    env.GITHUB_CLIENT_SECRET = 'test-gh-client-secret';
    env.GITHUB_WEBHOOK_SECRET = 'test-gh-webhook-secret-123456';

    const syntheticRepoToken = ['ghp', 'SyntheticRepoLeakToken9876543210ABC'].join('_');
    const syntheticOAuthSecret = [
      'gho',
      'secret',
      'oauth',
      'token',
      'must',
      'never',
      'leak',
      '999',
    ].join('_');
    const orgAAdmin = await registerOrgAdmin('orga@acme.example', 'Org Alpha');
    const orgBAdmin = await registerOrgAdmin('orgb@beta.example', 'Org Beta');

    const repoConfigSource = [
      '# Synthetic environment sample',
      'PORT=8080',
      `SERVICE_TOKEN=${syntheticRepoToken}`,
    ].join('\n');

    setGitHubFetchImplementation(async (url, init = {}) => {
      const target = String(url);
      if (target.includes('/login/oauth/access_token')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            access_token: syntheticOAuthSecret,
            scope: 'read:user,repo',
          }),
        };
      }
      if (target.endsWith('/user')) {
        expect(init.headers?.Authorization).toBe(`Bearer ${syntheticOAuthSecret}`);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 424242,
            login: 'alpha-secops',
            avatar_url: 'https://avatars.example.test/u/424242',
          }),
        };
      }
      if (target.includes('/user/repos')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 77001,
              name: 'billing-service',
              full_name: 'alpha-org/billing-service',
              owner: { login: 'alpha-org' },
              default_branch: 'main',
              private: true,
              html_url: 'https://github.com/alpha-org/billing-service',
              updated_at: '2026-12-12T10:00:00.000Z',
            },
          ],
        };
      }
      if (target.endsWith('/repos/alpha-org/billing-service')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 77001,
            name: 'billing-service',
            full_name: 'alpha-org/billing-service',
            owner: { login: 'alpha-org' },
            default_branch: 'main',
            private: true,
            html_url: 'https://github.com/alpha-org/billing-service',
          }),
        };
      }
      if (target.endsWith('/repos/unauthorized/private-repo')) {
        return { ok: false, status: 404, json: async () => ({ message: 'Not Found' }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    // 1. Initiate OAuth
    const connectRes = await request(app)
      .post('/api/v1/sources/github/connect')
      .set('Authorization', `Bearer ${orgAAdmin.token}`)
      .send({ redirectPath: '/sources' });

    expect(connectRes.status).toBe(200);
    const authorizeUrl = new URL(connectRes.body.data.authorizationUrl);
    const state = authorizeUrl.searchParams.get('state');
    expect(state).toBeTruthy();

    // 2. Complete OAuth callback
    const callbackRes = await request(app)
      .get(`/api/v1/sources/github/callback?code=oauth-code-123&state=${encodeURIComponent(state)}`)
      .set('Accept', 'application/json');

    expect(callbackRes.status).toBe(200);
    expect(callbackRes.body.data.connected).toBe(true);
    expect(callbackRes.body.data.connection.githubLogin).toBe('alpha-secops');

    // Replay of single-use state must fail
    const replayRes = await request(app)
      .get(`/api/v1/sources/github/callback?code=oauth-code-123&state=${encodeURIComponent(state)}`)
      .set('Accept', 'application/json');
    expect(replayRes.status).toBe(400);

    // Verify stored token is encrypted at rest and hidden by default select:false
    const connDefault = await GitHubConnectionModel.findOne({
      organizationId: orgAAdmin.orgId,
    }).lean();
    expect(connDefault.encryptedAccessToken).toBeUndefined();
    const connWithToken = await GitHubConnectionModel.findOne({ organizationId: orgAAdmin.orgId })
      .select('+encryptedAccessToken')
      .lean();
    expect(connWithToken.encryptedAccessToken).toBeTruthy();
    expect(connWithToken.encryptedAccessToken).not.toContain(syntheticOAuthSecret);

    // 3. List & select authorized repositories
    const reposRes = await request(app)
      .get('/api/v1/sources/github/repositories')
      .set('Authorization', `Bearer ${orgAAdmin.token}`);
    expect(reposRes.status).toBe(200);
    expect(reposRes.body.data.repositories).toHaveLength(1);
    expect(reposRes.body.data.repositories[0].fullName).toBe('alpha-org/billing-service');

    // Unauthorized repository selection must be denied
    const unauthSelect = await request(app)
      .post('/api/v1/sources/github/repositories')
      .set('Authorization', `Bearer ${orgAAdmin.token}`)
      .send({
        repositories: [
          {
            repoId: 99999,
            owner: 'unauthorized',
            repo: 'private-repo',
            fullName: 'unauthorized/private-repo',
            defaultBranch: 'main',
            private: true,
          },
        ],
      });
    expect(unauthSelect.status).toBe(403);

    // Valid repository selection
    const selectRes = await request(app)
      .post('/api/v1/sources/github/repositories')
      .set('Authorization', `Bearer ${orgAAdmin.token}`)
      .send({
        repositories: [
          {
            repoId: 77001,
            owner: 'alpha-org',
            repo: 'billing-service',
            fullName: 'alpha-org/billing-service',
            defaultBranch: 'main',
            private: true,
          },
        ],
      });
    expect(selectRes.status).toBe(201);
    const repoSourceId = selectRes.body.data.sources[0].id;

    // 4. Cross-tenant isolation: Org B sees disconnected status & cannot read Org A's repo history
    const orgBStatus = await request(app)
      .get('/api/v1/sources/github/status')
      .set('Authorization', `Bearer ${orgBAdmin.token}`);
    expect(orgBStatus.status).toBe(200);
    expect(orgBStatus.body.data.connected).toBe(false);

    const orgBHistory = await request(app)
      .get(`/api/v1/sources/${repoSourceId}/scans`)
      .set('Authorization', `Bearer ${orgBAdmin.token}`);
    expect(orgBHistory.status).toBe(404);

    // 5. Webhook verification: reject invalid signature, accept valid push webhook
    const webhookBody = JSON.stringify({
      ref: 'refs/heads/main',
      after: 'deadbeef1234567890',
      repository: { id: 77001, full_name: 'alpha-org/billing-service' },
    });

    const badSigRes = await request(app)
      .post('/api/v1/sources/github/webhook')
      .set('Content-Type', 'application/json')
      .set('X-GitHub-Event', 'push')
      .set('X-Hub-Signature-256', 'sha256=' + '0'.repeat(64))
      .send(webhookBody);
    expect(badSigRes.status).toBe(401);

    const validSig = signWebhookPayload(
      Buffer.from(webhookBody, 'utf8'),
      env.GITHUB_WEBHOOK_SECRET,
    );
    const goodWebhookRes = await request(app)
      .post('/api/v1/sources/github/webhook')
      .set('Content-Type', 'application/json')
      .set('X-GitHub-Event', 'push')
      .set('X-GitHub-Delivery', 'deliv-123')
      .set('X-Hub-Signature-256', validSig)
      .send(webhookBody);

    expect(goodWebhookRes.status).toBe(202);
    expect(goodWebhookRes.body.data.triggeredScansCount).toBe(1);
    const webhookScanId = goodWebhookRes.body.data.scanIds[0];

    // 6. Execute worker processor against the GitHub scan job
    const workerGitHubFetch = async (url) => {
      const target = String(url);
      if (target.includes('/branches/main')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            commit: { sha: 'deadbeef1234567890', commit: { tree: { sha: 'tree_abc' } } },
          }),
        };
      }
      if (target.includes('/git/trees/')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            tree: [
              {
                path: 'config/service.env',
                type: 'blob',
                sha: 'blob_env',
                size: repoConfigSource.length,
              },
            ],
          }),
        };
      }
      if (target.includes('/git/blobs/blob_env')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            encoding: 'base64',
            content: Buffer.from(repoConfigSource, 'utf8').toString('base64'),
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const completedScan = await processScanJob(
      {
        scanId: webhookScanId,
        organizationId: orgAAdmin.orgId,
        sourceIds: [repoSourceId],
      },
      {
        hmacKey: env.HMAC_KEY,
        githubFetchFn: workerGitHubFetch,
      },
    );

    expect(completedScan.status).toBe('COMPLETED');
    expect(completedScan.stats.findingsCount).toBeGreaterThanOrEqual(1);

    const findings = await FindingModel.find({ organizationId: orgAAdmin.orgId }).lean();
    expect(findings.length).toBeGreaterThanOrEqual(1);
    expect(findings[0].filePath).toBe('config/service.env');
    expect(findings[0].lineNumber).toBe(3);
    expect(findings[0].redactedEvidence).not.toContain(syntheticRepoToken);

    const historyRes = await request(app)
      .get(`/api/v1/sources/${repoSourceId}/scans`)
      .set('Authorization', `Bearer ${orgAAdmin.token}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.scans).toHaveLength(1);
    expect(historyRes.body.data.scans[0].status).toBe('COMPLETED');

    // 7. Disconnect purges credential & blocks scans on disconnected source
    const disconnectRes = await request(app)
      .delete('/api/v1/sources/github/disconnect')
      .set('Authorization', `Bearer ${orgAAdmin.token}`);
    expect(disconnectRes.status).toBe(200);
    expect(disconnectRes.body.data.disconnectedSourcesCount).toBe(1);

    const updatedSource = await DataSourceModel.findById(repoSourceId).lean();
    expect(updatedSource.status).toBe('DISCONNECTED');

    const scanAfterDisconnect = await request(app)
      .post('/api/v1/scans')
      .set('Authorization', `Bearer ${orgAAdmin.token}`)
      .send({ sourceIds: [repoSourceId] });
    expect(scanAfterDisconnect.status).toBe(400);

    const auditLogs = await AuditLogModel.find({ organizationId: orgAAdmin.orgId }).lean();
    const auditActions = auditLogs.map((l) => l.action);
    expect(auditActions).toContain('GITHUB_CONNECTED');
    expect(auditActions).toContain('GITHUB_REPO_ADDED');
    expect(auditActions).toContain('GITHUB_WEBHOOK_RECEIVED');
    expect(auditActions).toContain('GITHUB_DISCONNECTED');

    // Sanity check: no raw OAuth secret or repo leak token stored in scan or audit documents
    const scanDoc = await ScanJobModel.findById(webhookScanId).lean();
    expect(JSON.stringify(scanDoc)).not.toContain(syntheticOAuthSecret);
    expect(JSON.stringify(auditLogs)).not.toContain(syntheticOAuthSecret);
  });
});
