import crypto from 'node:crypto';
import { workerEnv } from '../config/env.js';
import { GitHubConnectionModel } from '../models/index.js';

const REPO_SEGMENT_REGEX = /^[A-Za-z0-9._-]+$/;

const IGNORED_PATH_SEGMENTS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  'coverage',
  '.cache',
  'vendor',
  '__pycache__',
]);

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.svg',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.tgz',
  '.rar',
  '.7z',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bin',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.mp4',
  '.mp3',
  '.wav',
  '.class',
  '.jar',
  '.pyc',
]);

let workerFetchImpl = globalThis.fetch;

/**
 * Allows worker tests to mock GitHub REST API responses deterministically.
 * @param {typeof globalThis.fetch | null} fn
 */
export function setWorkerGitHubFetch(fn) {
  workerFetchImpl = fn ?? globalThis.fetch;
}

export function decryptStoredSecret(payload, masterKeyHex = workerEnv.ENCRYPTION_MASTER_KEY) {
  const [ivHex, authTagHex, cipherHex] = String(payload).split(':');
  if (!ivHex || !authTagHex || !cipherHex) {
    throw new Error('Malformed encrypted GitHub access token');
  }
  const key = Buffer.from(masterKeyHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function shouldScanRepoPath(filePath, sizeBytes) {
  if (!filePath || typeof filePath !== 'string') {
    return false;
  }
  if (typeof sizeBytes === 'number' && sizeBytes > workerEnv.GITHUB_MAX_FILE_BYTES) {
    return false;
  }
  const parts = filePath.split('/');
  if (parts.some((seg) => IGNORED_PATH_SEGMENTS.has(seg))) {
    return false;
  }
  const lowerName = parts[parts.length - 1].toLowerCase();
  const dotIdx = lowerName.lastIndexOf('.');
  if (dotIdx >= 0) {
    const ext = lowerName.slice(dotIdx);
    if (BINARY_EXTENSIONS.has(ext)) {
      return false;
    }
  }
  if (
    lowerName === 'package-lock.json' ||
    lowerName === 'pnpm-lock.yaml' ||
    lowerName === 'yarn.lock'
  ) {
    return false;
  }
  return true;
}

function assertValidOwnerRepo(owner, repo) {
  if (
    typeof owner !== 'string' ||
    typeof repo !== 'string' ||
    !REPO_SEGMENT_REGEX.test(owner) ||
    !REPO_SEGMENT_REGEX.test(repo) ||
    owner === '.' ||
    owner === '..' ||
    repo === '.' ||
    repo === '..'
  ) {
    throw new Error('Invalid GitHub repository owner or name');
  }
}

async function fetchGitHubJson(url, accessToken, fetchFn) {
  const response = await fetchFn(url, {
    method: 'GET',
    headers: {
      'User-Agent': 'DataLeak-Radar-Worker/1.0',
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error('GitHub access token was rejected or lacks repository read permissions');
  }
  if (response.status === 404) {
    throw new Error('GitHub repository or branch was not found');
  }
  if (!response.ok) {
    throw new Error(`GitHub API request failed with HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Fetches repository files via GitHub REST API (never cloning or executing code).
 */
export async function fetchGitHubRepositoryFiles({ organizationId, source, fetchFn }) {
  const github = source.github;
  if (!github?.owner || !github?.repo) {
    throw new Error('GitHub repository metadata is missing from data source');
  }
  assertValidOwnerRepo(github.owner, github.repo);

  const connection = await GitHubConnectionModel.findOne({
    organizationId,
    status: 'CONNECTED',
  })
    .select('+encryptedAccessToken')
    .lean();

  if (!connection || !connection.encryptedAccessToken) {
    throw new Error('GitHub integration is disconnected for this organization');
  }

  const accessToken = decryptStoredSecret(
    connection.encryptedAccessToken,
    workerEnv.ENCRYPTION_MASTER_KEY,
  );
  const activeFetch = fetchFn ?? workerFetchImpl;
  const branch = github.defaultBranch || 'main';
  const baseApi = workerEnv.GITHUB_API_BASE_URL;

  const branchUrl = new URL(
    `/repos/${encodeURIComponent(github.owner)}/${encodeURIComponent(github.repo)}/branches/${encodeURIComponent(branch)}`,
    baseApi,
  ).toString();
  const branchData = await fetchGitHubJson(branchUrl, accessToken, activeFetch);
  const treeRef = branchData?.commit?.commit?.tree?.sha || branchData?.commit?.sha || branch;
  const commitSha = branchData?.commit?.sha || null;

  const treeUrl = new URL(
    `/repos/${encodeURIComponent(github.owner)}/${encodeURIComponent(github.repo)}/git/trees/${encodeURIComponent(treeRef)}?recursive=1`,
    baseApi,
  ).toString();
  const treeData = await fetchGitHubJson(treeUrl, accessToken, activeFetch);

  const treeEntries = Array.isArray(treeData?.tree) ? treeData.tree : [];
  const candidateBlobs = treeEntries
    .filter((entry) => entry.type === 'blob' && shouldScanRepoPath(entry.path, entry.size))
    .slice(0, workerEnv.GITHUB_MAX_FILES_PER_SCAN);

  const files = [];
  let totalLines = 0;
  let totalChars = 0;
  let totalSegments = 0;

  for (const blobEntry of candidateBlobs) {
    if (totalChars >= workerEnv.MAX_PARSED_CHARS) {
      break;
    }

    const blobUrl = new URL(
      `/repos/${encodeURIComponent(github.owner)}/${encodeURIComponent(github.repo)}/git/blobs/${encodeURIComponent(blobEntry.sha)}`,
      baseApi,
    ).toString();
    const blobData = await fetchGitHubJson(blobUrl, accessToken, activeFetch);

    if (!blobData?.content || blobData.encoding !== 'base64') {
      continue;
    }

    const buffer = Buffer.from(String(blobData.content).replace(/\s+/g, ''), 'base64');
    if (buffer.length > workerEnv.GITHUB_MAX_FILE_BYTES || buffer.includes(0)) {
      continue;
    }

    const rawText = buffer.toString('utf8');
    const remainingBudget = workerEnv.MAX_PARSED_CHARS - totalChars;
    const boundedText =
      rawText.length > remainingBudget ? rawText.slice(0, remainingBudget) : rawText;

    const lines = boundedText.split(/\r?\n/);
    const segments = [];
    for (let i = 0; i < lines.length; i += 1) {
      const text = lines[i];
      if (!text.trim()) {
        continue;
      }
      const lineNumber = i + 1;
      segments.push({
        text,
        lineNumber,
        location: `${blobEntry.path}:${lineNumber}`,
      });
    }

    totalLines += lines.length;
    totalChars += boundedText.length;
    totalSegments += segments.length;

    files.push({
      filePath: blobEntry.path,
      lineCount: lines.length,
      charCount: boundedText.length,
      segments,
    });
  }

  return {
    files,
    lineCount: totalLines,
    charCount: totalChars,
    segmentCount: totalSegments,
    commitSha,
  };
}
