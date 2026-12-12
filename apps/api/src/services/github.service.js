import crypto from 'node:crypto';
import { AUDIT_ACTIONS } from '@dataleak/shared';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  DataSourceModel,
  GitHubConnectionModel,
  GitHubOAuthStateModel,
  MembershipModel,
} from '../models/index.js';
import { AppError } from '../utils/app-error.js';
import {
  constantTimeEqualHex,
  decryptSecret,
  encryptSecret,
  generateOpaqueToken,
  hmacToken,
} from '../utils/crypto.js';
import { recordAuditEvent } from './audit.service.js';
import { createAndEnqueueScan } from './scan.service.js';
import { toDataSourceDto } from './source.service.js';

const REPO_SEGMENT_REGEX = /^[A-Za-z0-9._-]+$/;
const OAUTH_SCOPES = ['read:user', 'repo'];

let fetchImplementation = globalThis.fetch;

/**
 * Allows integration tests to inject a deterministic GitHub API/OAuth fetch implementation.
 * @param {typeof globalThis.fetch | null} fn
 */
export function setGitHubFetchImplementation(fn) {
  fetchImplementation = fn ?? globalThis.fetch;
}

export function isGitHubOAuthConfigured() {
  return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);
}

export function isGitHubWebhookConfigured() {
  return Boolean(env.GITHUB_WEBHOOK_SECRET);
}

function assertValidRepoSegment(segment, fieldName) {
  if (
    typeof segment !== 'string' ||
    segment.length === 0 ||
    segment === '.' ||
    segment === '..' ||
    !REPO_SEGMENT_REGEX.test(segment)
  ) {
    throw AppError.badRequest(`Invalid repository ${fieldName}`);
  }
}

async function githubFetch(url, options = {}) {
  if (typeof fetchImplementation !== 'function') {
    throw new AppError({
      statusCode: 503,
      code: 'GITHUB_FETCH_UNAVAILABLE',
      message: 'HTTP fetch client is not available for GitHub integration',
    });
  }

  return fetchImplementation(url, {
    ...options,
    headers: {
      'User-Agent': 'DataLeak-Radar/1.0',
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...options.headers,
    },
  });
}

function toGitHubConnectionDto(connection) {
  if (!connection) {
    return null;
  }
  return {
    githubUserId: connection.githubUserId,
    githubLogin: connection.githubLogin,
    avatarUrl: connection.avatarUrl ?? null,
    scopes: connection.scopes ?? [],
    status: connection.status,
    connectedAt: connection.connectedAt ? connection.connectedAt.toISOString() : null,
    lastSyncedAt: connection.lastSyncedAt ? connection.lastSyncedAt.toISOString() : null,
  };
}

export async function getGitHubStatus({ organizationId }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const [connection, connectedRepositoriesCount] = await Promise.all([
    GitHubConnectionModel.findOne({ organizationId: orgObjectId }).lean(),
    DataSourceModel.countDocuments({
      organizationId: orgObjectId,
      type: 'GITHUB',
      status: { $ne: 'DISCONNECTED' },
    }),
  ]);

  return {
    configured: isGitHubOAuthConfigured(),
    webhookConfigured: isGitHubWebhookConfigured(),
    callbackUrl: env.GITHUB_CALLBACK_URL,
    requiredScopes: OAUTH_SCOPES,
    connected: Boolean(connection && connection.status === 'CONNECTED'),
    connection:
      connection && connection.status === 'CONNECTED' ? toGitHubConnectionDto(connection) : null,
    connectedRepositoriesCount,
  };
}

export async function initiateGitHubConnect({ organizationId, userId, redirectPath = '/sources' }) {
  if (!isGitHubOAuthConfigured()) {
    throw new AppError({
      statusCode: 503,
      code: 'GITHUB_NOT_CONFIGURED',
      message:
        'GitHub OAuth is not configured on this server. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in .env to enable repository authorization.',
    });
  }

  const rawState = generateOpaqueToken(24);
  const stateHash = hmacToken(rawState, env.REFRESH_TOKEN_HMAC_SECRET);

  await GitHubOAuthStateModel.create({
    stateHash,
    organizationId: new mongoose.Types.ObjectId(organizationId),
    userId: new mongoose.Types.ObjectId(userId),
    redirectPath,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  const authorizeUrl = new URL('/login/oauth/authorize', env.GITHUB_OAUTH_BASE_URL);
  authorizeUrl.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  authorizeUrl.searchParams.set('redirect_uri', env.GITHUB_CALLBACK_URL);
  authorizeUrl.searchParams.set('scope', OAUTH_SCOPES.join(' '));
  authorizeUrl.searchParams.set('state', rawState);

  return {
    configured: true,
    authorizationUrl: authorizeUrl.toString(),
  };
}

export async function handleGitHubCallback({ code, state, req }) {
  if (!isGitHubOAuthConfigured()) {
    throw new AppError({
      statusCode: 503,
      code: 'GITHUB_NOT_CONFIGURED',
      message: 'GitHub OAuth integration is not configured on this server',
    });
  }

  const stateHash = hmacToken(state, env.REFRESH_TOKEN_HMAC_SECRET);
  const stateRecord = await GitHubOAuthStateModel.findOneAndUpdate(
    {
      stateHash,
      consumedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { consumedAt: new Date() } },
    { new: true },
  ).lean();

  if (!stateRecord) {
    throw AppError.badRequest('Invalid, reused, or expired GitHub OAuth state parameter');
  }

  const membership = await MembershipModel.findOne({
    organizationId: stateRecord.organizationId,
    userId: stateRecord.userId,
    status: 'ACTIVE',
  }).lean();

  if (!membership) {
    throw AppError.forbidden('User is no longer an active member of the target organization');
  }

  const tokenUrl = new URL('/login/oauth/access_token', env.GITHUB_OAUTH_BASE_URL).toString();
  const tokenResponse = await githubFetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: env.GITHUB_CALLBACK_URL,
    }),
  });

  if (!tokenResponse.ok) {
    throw new AppError({
      statusCode: 502,
      code: 'GITHUB_OAUTH_EXCHANGE_FAILED',
      message: `GitHub OAuth token exchange failed with status ${tokenResponse.status}`,
    });
  }

  const tokenPayload = await tokenResponse.json();
  if (!tokenPayload?.access_token) {
    throw new AppError({
      statusCode: 400,
      code: 'GITHUB_OAUTH_REJECTED',
      message:
        tokenPayload?.error_description ||
        tokenPayload?.error ||
        'GitHub rejected OAuth authorization code',
    });
  }

  const userUrl = new URL('/user', env.GITHUB_API_BASE_URL).toString();
  const profileResponse = await githubFetch(userUrl, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${tokenPayload.access_token}`,
    },
  });

  if (!profileResponse.ok) {
    throw new AppError({
      statusCode: 502,
      code: 'GITHUB_PROFILE_FETCH_FAILED',
      message: 'Failed to retrieve authorized GitHub user profile',
    });
  }

  const githubUser = await profileResponse.json();
  if (!githubUser?.id || !githubUser?.login) {
    throw new AppError({
      statusCode: 502,
      code: 'GITHUB_PROFILE_INVALID',
      message: 'GitHub returned an incomplete user profile',
    });
  }

  const scopes =
    typeof tokenPayload.scope === 'string' && tokenPayload.scope.trim().length > 0
      ? tokenPayload.scope
          .split(/[,\s]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : OAUTH_SCOPES;

  const encryptedAccessToken = encryptSecret(tokenPayload.access_token, env.ENCRYPTION_MASTER_KEY);
  const now = new Date();

  const connection = await GitHubConnectionModel.findOneAndUpdate(
    { organizationId: stateRecord.organizationId },
    {
      $set: {
        organizationId: stateRecord.organizationId,
        connectedByUserId: stateRecord.userId,
        githubUserId: Number(githubUser.id),
        githubLogin: String(githubUser.login).slice(0, 120),
        avatarUrl: githubUser.avatar_url ? String(githubUser.avatar_url).slice(0, 500) : null,
        scopes,
        encryptedAccessToken,
        status: 'CONNECTED',
        connectedAt: now,
        lastSyncedAt: now,
      },
    },
    { upsert: true, new: true },
  );

  await recordAuditEvent({
    organizationId: stateRecord.organizationId.toString(),
    actorUserId: stateRecord.userId.toString(),
    actorRole: membership.role,
    action: AUDIT_ACTIONS.GITHUB_CONNECTED,
    targetType: 'GitHubConnection',
    targetId: connection._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      githubLogin: connection.githubLogin,
      scopes,
    },
    req,
  });

  return {
    connected: true,
    organizationId: stateRecord.organizationId.toString(),
    redirectPath: stateRecord.redirectPath || '/sources',
    connection: toGitHubConnectionDto(connection),
  };
}

async function getActiveConnectionWithToken(organizationId) {
  const connection = await GitHubConnectionModel.findOne({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    status: 'CONNECTED',
  }).select('+encryptedAccessToken');

  if (!connection || !connection.encryptedAccessToken) {
    throw AppError.badRequest(
      'GitHub is not connected for this organization. Connect a GitHub account first.',
    );
  }

  let accessToken;
  try {
    accessToken = decryptSecret(connection.encryptedAccessToken, env.ENCRYPTION_MASTER_KEY);
  } catch {
    throw new AppError({
      statusCode: 500,
      code: 'GITHUB_TOKEN_DECRYPT_ERROR',
      message: 'Stored GitHub credentials could not be decrypted. Disconnect and reconnect GitHub.',
    });
  }

  return { connection, accessToken };
}

export async function listAuthorizedRepositories({
  organizationId,
  page = 1,
  perPage = 30,
  search = '',
}) {
  const { connection, accessToken } = await getActiveConnectionWithToken(organizationId);

  const reposUrl = new URL('/user/repos', env.GITHUB_API_BASE_URL);
  reposUrl.searchParams.set('sort', 'updated');
  reposUrl.searchParams.set('direction', 'desc');
  reposUrl.searchParams.set('affiliation', 'owner,collaborator,organization_member');
  reposUrl.searchParams.set('per_page', String(Math.min(100, Math.max(1, perPage))));
  reposUrl.searchParams.set('page', String(Math.max(1, page)));

  const response = await githubFetch(reposUrl.toString(), {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401) {
    connection.status = 'ERROR';
    await connection.save();
    throw AppError.unauthorized(
      'GitHub authorization token is expired or revoked. Please reconnect GitHub.',
    );
  }

  if (!response.ok) {
    throw new AppError({
      statusCode: 502,
      code: 'GITHUB_REPOS_FETCH_FAILED',
      message: `Failed to list authorized GitHub repositories (status ${response.status})`,
    });
  }

  const rawRepos = await response.json();
  const repoArray = Array.isArray(rawRepos) ? rawRepos : [];

  const linkedSources = await DataSourceModel.find({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    type: 'GITHUB',
    status: { $ne: 'DISCONNECTED' },
  })
    .select('_id github.repoId github.fullName')
    .lean();

  const linkedByRepoId = new Map();
  for (const src of linkedSources) {
    if (src.github?.repoId) {
      linkedByRepoId.set(Number(src.github.repoId), src._id.toString());
    }
  }

  connection.lastSyncedAt = new Date();
  await connection.save();

  const normalizedSearch = String(search || '')
    .trim()
    .toLowerCase();

  const repositories = repoArray
    .filter((repo) => {
      if (!normalizedSearch) {
        return true;
      }
      return String(repo.full_name || repo.name || '')
        .toLowerCase()
        .includes(normalizedSearch);
    })
    .map((repo) => {
      const repoId = Number(repo.id);
      const sourceId = linkedByRepoId.get(repoId) ?? null;
      return {
        repoId,
        owner: repo.owner?.login ?? String(repo.full_name || '').split('/')[0] ?? '',
        repo: repo.name,
        fullName: repo.full_name,
        defaultBranch: repo.default_branch || 'main',
        private: Boolean(repo.private),
        htmlUrl: repo.html_url || null,
        updatedAt: repo.updated_at || null,
        alreadyConnected: Boolean(sourceId),
        sourceId,
      };
    });

  return {
    repositories,
    connection: toGitHubConnectionDto(connection),
  };
}

export async function selectGitHubRepositories({
  organizationId,
  userId,
  role,
  repositories,
  req,
}) {
  const { accessToken } = await getActiveConnectionWithToken(organizationId);
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const selectedSources = [];

  for (const entry of repositories) {
    assertValidRepoSegment(entry.owner, 'owner');
    assertValidRepoSegment(entry.repo, 'name');

    // Verify with GitHub REST API that the org's connected token is genuinely authorized for this repository.
    const repoVerifyUrl = new URL(
      `/repos/${encodeURIComponent(entry.owner)}/${encodeURIComponent(entry.repo)}`,
      env.GITHUB_API_BASE_URL,
    ).toString();
    const verifyResponse = await githubFetch(repoVerifyUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (verifyResponse.status === 404 || verifyResponse.status === 403) {
      throw AppError.forbidden(
        `Connected GitHub account does not have read access to ${entry.owner}/${entry.repo}`,
      );
    }

    if (!verifyResponse.ok) {
      throw new AppError({
        statusCode: 502,
        code: 'GITHUB_REPO_VERIFY_FAILED',
        message: `Failed to verify repository access for ${entry.owner}/${entry.repo}`,
      });
    }

    const verifiedRepo = await verifyResponse.json();
    const fullName = String(verifiedRepo.full_name || `${entry.owner}/${entry.repo}`).slice(0, 245);
    const repoId = Number(verifiedRepo.id || entry.repoId);
    const defaultBranch = String(
      verifiedRepo.default_branch || entry.defaultBranch || 'main',
    ).slice(0, 120);

    const existing = await DataSourceModel.findOne({
      organizationId: orgObjectId,
      type: 'GITHUB',
      'github.repoId': repoId,
    });

    let source;
    if (existing) {
      existing.name = fullName;
      existing.status = 'READY';
      existing.github = {
        repoId,
        owner: verifiedRepo.owner?.login || entry.owner,
        repo: verifiedRepo.name || entry.repo,
        fullName,
        defaultBranch,
        private: Boolean(verifiedRepo.private),
        htmlUrl: verifiedRepo.html_url || entry.htmlUrl || null,
        lastCommitSha: existing.github?.lastCommitSha ?? null,
      };
      source = await existing.save();
    } else {
      source = await DataSourceModel.create({
        organizationId: orgObjectId,
        name: fullName,
        type: 'GITHUB',
        status: 'READY',
        uploadedByUserId: userObjectId,
        github: {
          repoId,
          owner: verifiedRepo.owner?.login || entry.owner,
          repo: verifiedRepo.name || entry.repo,
          fullName,
          defaultBranch,
          private: Boolean(verifiedRepo.private),
          htmlUrl: verifiedRepo.html_url || entry.htmlUrl || null,
          lastCommitSha: null,
        },
      });
    }

    await recordAuditEvent({
      organizationId,
      actorUserId: userId,
      actorRole: role,
      action: AUDIT_ACTIONS.GITHUB_REPO_ADDED,
      targetType: 'DataSource',
      targetId: source._id.toString(),
      outcome: 'SUCCESS',
      metadata: {
        fullName,
        repoId,
        defaultBranch,
      },
      req,
    });

    selectedSources.push(toDataSourceDto(source));
  }

  return selectedSources;
}

export async function disconnectGitHubIntegration({ organizationId, userId, role, req }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const existing = await GitHubConnectionModel.findOneAndDelete({
    organizationId: orgObjectId,
  }).lean();

  if (!existing) {
    throw AppError.notFound('No GitHub connection exists for this organization');
  }

  const updateResult = await DataSourceModel.updateMany(
    {
      organizationId: orgObjectId,
      type: 'GITHUB',
      status: { $ne: 'DISCONNECTED' },
    },
    { $set: { status: 'DISCONNECTED' } },
  );

  await recordAuditEvent({
    organizationId,
    actorUserId: userId,
    actorRole: role,
    action: AUDIT_ACTIONS.GITHUB_DISCONNECTED,
    targetType: 'GitHubConnection',
    targetId: existing._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      githubLogin: existing.githubLogin,
      disconnectedSourcesCount: updateResult.modifiedCount ?? 0,
    },
    req,
  });

  return {
    disconnected: true,
    disconnectedSourcesCount: updateResult.modifiedCount ?? 0,
  };
}

export function verifyGitHubWebhookSignature({ rawBody, signatureHeader }) {
  if (!isGitHubWebhookConfigured()) {
    throw new AppError({
      statusCode: 503,
      code: 'GITHUB_WEBHOOK_NOT_CONFIGURED',
      message: 'GitHub webhook secret is not configured on this server',
    });
  }

  if (!Buffer.isBuffer(rawBody) || typeof signatureHeader !== 'string') {
    throw AppError.unauthorized('Missing GitHub webhook signature or raw payload');
  }

  if (!signatureHeader.startsWith('sha256=')) {
    throw AppError.unauthorized('Unsupported GitHub webhook signature scheme');
  }

  const providedHex = signatureHeader.slice('sha256='.length).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(providedHex)) {
    throw AppError.unauthorized('Malformed GitHub webhook signature digest');
  }

  const expectedHex = crypto
    .createHmac('sha256', env.GITHUB_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  if (!constantTimeEqualHex(providedHex, expectedHex)) {
    throw AppError.unauthorized('Invalid GitHub webhook signature');
  }
}

export async function processGitHubWebhook({
  eventName,
  deliveryId,
  rawBody,
  signatureHeader,
  payload,
  req,
}) {
  verifyGitHubWebhookSignature({ rawBody, signatureHeader });

  const normalizedEvent = String(eventName || '').toLowerCase();
  if (normalizedEvent === 'ping') {
    return {
      accepted: true,
      event: 'ping',
      deliveryId: deliveryId || null,
      triggeredScansCount: 0,
      scanIds: [],
    };
  }

  if (normalizedEvent !== 'push') {
    return {
      accepted: true,
      event: normalizedEvent || 'unknown',
      deliveryId: deliveryId || null,
      triggeredScansCount: 0,
      scanIds: [],
    };
  }

  const repoId = Number(payload?.repository?.id);
  const fullName = payload?.repository?.full_name ? String(payload.repository.full_name) : null;
  if (!repoId && !fullName) {
    throw AppError.badRequest('Webhook push payload missing repository identifier');
  }

  const ref = String(payload?.ref || '');
  const pushedBranch = ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : null;
  const commitSha = payload?.after ? String(payload.after).slice(0, 80) : null;

  const sourceMatchFilter = {
    type: 'GITHUB',
    status: { $in: ['READY', 'ERROR'] },
    ...(repoId ? { 'github.repoId': repoId } : { 'github.fullName': fullName }),
  };

  const matchingSources = await DataSourceModel.find(sourceMatchFilter);
  const triggeredScanIds = [];

  for (const source of matchingSources) {
    if (
      pushedBranch &&
      source.github?.defaultBranch &&
      pushedBranch !== source.github.defaultBranch
    ) {
      continue;
    }

    const connection = await GitHubConnectionModel.findOne({
      organizationId: source.organizationId,
      status: 'CONNECTED',
    }).lean();

    if (!connection) {
      continue;
    }

    if (commitSha && source.github) {
      source.github.lastCommitSha = commitSha;
      await source.save();
    }

    try {
      const scan = await createAndEnqueueScan({
        organizationId: source.organizationId.toString(),
        userId: connection.connectedByUserId.toString(),
        role: null,
        sourceIds: [source._id.toString()],
        req,
      });

      triggeredScanIds.push(scan.id);

      await recordAuditEvent({
        organizationId: source.organizationId.toString(),
        actorUserId: connection.connectedByUserId.toString(),
        actorRole: null,
        action: AUDIT_ACTIONS.GITHUB_WEBHOOK_RECEIVED,
        targetType: 'ScanJob',
        targetId: scan.id,
        outcome: 'SUCCESS',
        metadata: {
          triggerSource: 'WEBHOOK',
          event: 'push',
          deliveryId: deliveryId || null,
          repository: source.github?.fullName || source.name,
          branch: pushedBranch,
        },
        req,
      });
    } catch {
      // Do not fail webhook acknowledgement for other tenants if queue enqueueing fails on one tenant.
    }
  }

  return {
    accepted: true,
    event: 'push',
    deliveryId: deliveryId || null,
    triggeredScansCount: triggeredScanIds.length,
    scanIds: triggeredScanIds,
  };
}
