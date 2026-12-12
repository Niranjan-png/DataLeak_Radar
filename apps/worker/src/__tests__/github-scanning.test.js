import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { workerEnv } from '../config/env.js';
import { runDetectionPipeline } from '../detection/pipeline.js';
import { GitHubConnectionModel } from '../models/index.js';
import { fetchGitHubRepositoryFiles } from '../services/github-fetcher.service.js';

function encryptTestToken(plaintext) {
  const key = Buffer.from(workerEnv.ENCRYPTION_MASTER_KEY, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

describe('Phase 6 Worker: GitHub Repository Tree Fetch & File/Line Attribution', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('skips node_modules/binaries and reports exact file paths and line numbers for repository secrets', async () => {
    const orgId = new mongoose.Types.ObjectId();
    const encryptedAccessToken = encryptTestToken(
      ['gho', 'synthetic', 'test', 'oauth', 'token', '123456'].join('_'),
    );

    vi.spyOn(GitHubConnectionModel, 'findOne').mockReturnValue({
      select: () => ({
        lean: async () => ({
          organizationId: orgId,
          status: 'CONNECTED',
          encryptedAccessToken,
        }),
      }),
    });

    const syntheticAwsSecret = ['AKIA', 'IOSFODNN7EXAMPLZ'].join('');
    const fileContent = [
      '// Synthetic test configuration (never execute)',
      'export const appRegion = "us-east-1";',
      `const deployAccessKey = "${syntheticAwsSecret}";`,
      'export const timeoutMs = 5000;',
    ].join('\n');

    const mockFetch = async (url) => {
      const target = String(url);
      if (target.includes('/branches/main')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            commit: { sha: 'commitsha123', commit: { tree: { sha: 'treesha1' } } },
          }),
        };
      }
      if (target.includes('/git/trees/')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            tree: [
              { path: 'node_modules/pkg/index.js', type: 'blob', sha: 'skip1', size: 120 },
              { path: 'assets/logo.png', type: 'blob', sha: 'skip2', size: 120 },
              {
                path: 'src/config/deploy.js',
                type: 'blob',
                sha: 'blob_deploy',
                size: fileContent.length,
              },
            ],
          }),
        };
      }
      if (target.includes('/git/blobs/blob_deploy')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            encoding: 'base64',
            content: Buffer.from(fileContent, 'utf8').toString('base64'),
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const repoResult = await fetchGitHubRepositoryFiles({
      organizationId: orgId,
      source: {
        name: 'acme/platform-api',
        github: { owner: 'acme', repo: 'platform-api', defaultBranch: 'main' },
      },
      fetchFn: mockFetch,
    });

    expect(repoResult.commitSha).toBe('commitsha123');
    expect(repoResult.files).toHaveLength(1);
    expect(repoResult.files[0].filePath).toBe('src/config/deploy.js');

    const findings = runDetectionPipeline({
      segments: repoResult.files[0].segments,
      organizationId: orgId.toString(),
      sourceName: 'acme/platform-api',
      sourceType: 'GITHUB',
      filePath: repoResult.files[0].filePath,
    });

    expect(findings.length).toBeGreaterThanOrEqual(1);
    const awsFinding = findings.find((f) => f.redactedEvidence.includes('deployAccessKey'));
    expect(awsFinding).toBeDefined();
    expect(awsFinding.filePath).toBe('src/config/deploy.js');
    expect(awsFinding.lineNumber).toBe(3);
    expect(awsFinding.location).toBe('src/config/deploy.js:3');
    expect(awsFinding.redactedEvidence).not.toContain(syntheticAwsSecret);
  });

  it('rejects disconnected GitHub integrations and path traversal segments', async () => {
    const orgId = new mongoose.Types.ObjectId();
    vi.spyOn(GitHubConnectionModel, 'findOne').mockReturnValue({
      select: () => ({
        lean: async () => null,
      }),
    });

    await expect(
      fetchGitHubRepositoryFiles({
        organizationId: orgId,
        source: {
          name: 'acme/platform-api',
          github: { owner: 'acme', repo: 'platform-api', defaultBranch: 'main' },
        },
        fetchFn: async () => ({ ok: true, status: 200, json: async () => ({}) }),
      }),
    ).rejects.toThrow(/disconnected/i);

    await expect(
      fetchGitHubRepositoryFiles({
        organizationId: orgId,
        source: {
          name: '../etc',
          github: { owner: '..', repo: 'passwd', defaultBranch: 'main' },
        },
        fetchFn: async () => ({ ok: true, status: 200, json: async () => ({}) }),
      }),
    ).rejects.toThrow(/invalid github repository/i);
  });
});
