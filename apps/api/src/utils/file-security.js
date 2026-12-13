import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_DOCUMENT_EXTENSIONS, SUPPORTED_DOCUMENT_MIME_TYPES } from '@dataleak/shared';
import JSZip from 'jszip';
import { env } from '../config/env.js';
import { AppError } from './app-error.js';

const MAX_ZIP_ENTRIES = 1000;
const MAX_ZIP_COMPRESSION_RATIO = 100;

const MONOREPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../');

export function getUploadBaseDir() {
  return path.resolve(MONOREPO_ROOT, env.UPLOAD_TEMP_DIR);
}

export function getStagingDir() {
  return path.join(getUploadBaseDir(), '_staging');
}

/**
 * Prevents path traversal by asserting targetPath resolves strictly inside baseDir.
 * @param {string} baseDir
 * @param {string} targetPath
 * @returns {string}
 */
export function assertInsideDir(baseDir, targetPath) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  const relative = path.relative(resolvedBase, resolvedTarget);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw AppError.badRequest('Invalid file path outside allowed storage boundary');
  }
  return resolvedTarget;
}

function stripControlChars(input) {
  let result = '';
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    if (code >= 32 && code !== 127) {
      result += ch;
    }
  }
  return result;
}

/**
 * Strips path components and unsafe characters from uploaded filenames.
 * @param {string} rawFilename
 * @returns {string}
 */
export function sanitizeFilename(rawFilename) {
  const base = stripControlChars(path.basename(String(rawFilename || 'document')));
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'document';
  }
  return cleaned.slice(0, 160);
}

function hasBinarySignature(buffer) {
  if (buffer.includes(0x00)) {
    return true;
  }
  // ELF (\x7fELF), Windows PE (MZ), Mach-O, ZIP (PK\x03\x04), PDF (%PDF-)
  const hex4 = buffer.subarray(0, 4).toString('hex').toLowerCase();
  if (
    hex4 === '7f454c46' ||
    hex4.startsWith('4d5a') ||
    hex4 === 'cafebabe' ||
    hex4 === 'feedface' ||
    hex4 === 'feedfacf' ||
    hex4 === '504b0304'
  ) {
    return true;
  }
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return true;
  }
  return false;
}

async function validateZipOfficeArchive(buffer, extension, maxUncompressedBytes) {
  if (
    buffer.length < 4 ||
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b ||
    buffer[2] !== 0x03 ||
    buffer[3] !== 0x04
  ) {
    throw AppError.badRequest(`File signature does not match a valid ${extension} archive`);
  }

  let zip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw AppError.badRequest(`Malformed or corrupted ${extension} archive`);
  }

  const entries = Object.values(zip.files);
  if (entries.length === 0 || entries.length > MAX_ZIP_ENTRIES) {
    throw AppError.badRequest(
      `Archive entry count (${entries.length}) violates allowed safety limits`,
    );
  }

  let totalUncompressed = 0;
  for (const entry of entries) {
    if (entry.name.includes('..') || entry.name.startsWith('/') || entry.name.startsWith('\\')) {
      throw AppError.badRequest('Archive contains unsafe path traversal entries');
    }

    if (entry.dir) {
      continue;
    }

    const reportedSize = entry._data?.uncompressedSize;
    if (typeof reportedSize === 'number' && reportedSize >= 0) {
      totalUncompressed += reportedSize;
    } else {
      const content = await entry.async('uint8array');
      totalUncompressed += content.byteLength;
    }

    if (totalUncompressed > maxUncompressedBytes) {
      throw AppError.badRequest(
        `Archive uncompressed content exceeds ${Math.round(maxUncompressedBytes / (1024 * 1024))} MB limit`,
      );
    }
  }

  const compressionRatio = buffer.length > 0 ? totalUncompressed / buffer.length : 0;
  if (compressionRatio > MAX_ZIP_COMPRESSION_RATIO) {
    throw AppError.badRequest(
      'Archive compression ratio exceeds safe threshold (potential archive bomb)',
    );
  }

  if (extension === '.docx' && !zip.file('word/document.xml')) {
    throw AppError.badRequest('Invalid DOCX archive: missing word/document.xml');
  }
  if (extension === '.xlsx' && !zip.file('xl/workbook.xml')) {
    throw AppError.badRequest('Invalid XLSX archive: missing xl/workbook.xml');
  }
}

function validateTextBasedDocument(buffer, extension) {
  if (hasBinarySignature(buffer)) {
    throw AppError.badRequest(`Binary content is not permitted for ${extension} files`);
  }

  let decoded;
  try {
    decoded = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw AppError.badRequest(`${extension} file must be valid UTF-8 text`);
  }

  if (extension === '.json') {
    try {
      JSON.parse(decoded);
    } catch {
      throw AppError.badRequest('Malformed JSON file: unable to parse valid JSON');
    }
  }
}

/**
 * Validates extension, MIME type, file size, magic bytes, archive bomb bounds, and SHA-256 checksum.
 * @param {{ filePath: string, originalName: string, mimeType: string, sizeBytes: number, maxBytes?: number, maxUncompressedBytes?: number }} params
 */
export async function validateUploadedFile({
  filePath,
  originalName,
  mimeType,
  sizeBytes,
  maxBytes = env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
  maxUncompressedBytes = env.MAX_UNCOMPRESSED_SIZE_MB * 1024 * 1024,
}) {
  const sanitizedName = sanitizeFilename(originalName);
  const extension = path.extname(sanitizedName).toLowerCase();

  if (!SUPPORTED_DOCUMENT_EXTENSIONS.includes(extension)) {
    throw AppError.badRequest(
      `Unsupported file format "${extension || 'unknown'}". Allowed: ${SUPPORTED_DOCUMENT_EXTENSIONS.join(', ')}`,
    );
  }

  if (sizeBytes <= 0) {
    throw AppError.badRequest('Uploaded file is empty');
  }

  if (sizeBytes > maxBytes) {
    throw AppError.badRequest(
      `Uploaded file exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB`,
    );
  }

  const normalizedMime = String(mimeType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const allowedMimes = SUPPORTED_DOCUMENT_MIME_TYPES[extension] ?? [];
  if (normalizedMime && !allowedMimes.includes(normalizedMime)) {
    throw AppError.badRequest(
      `MIME type "${normalizedMime}" is not permitted for ${extension} files`,
    );
  }

  const buffer = await fs.readFile(filePath);
  if (buffer.length !== sizeBytes) {
    throw AppError.badRequest('Uploaded file size mismatch detected');
  }

  if (extension === '.pdf') {
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw AppError.badRequest('File signature does not match a valid PDF document');
    }
  } else if (extension === '.docx' || extension === '.xlsx') {
    await validateZipOfficeArchive(buffer, extension, maxUncompressedBytes);
  } else {
    validateTextBasedDocument(buffer, extension);
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  return {
    sanitizedName,
    extension,
    mimeType: normalizedMime || allowedMimes[0] || 'application/octet-stream',
    sizeBytes,
    sha256,
  };
}

export async function ensureUploadDirectories(organizationId) {
  const baseDir = getUploadBaseDir();
  const stagingDir = getStagingDir();
  const orgDir = assertInsideDir(baseDir, path.join(baseDir, String(organizationId)));

  await fs.mkdir(stagingDir, { recursive: true });
  await fs.mkdir(orgDir, { recursive: true });
  return { baseDir, orgDir };
}

export async function persistValidatedUpload({ stagingPath, organizationId, sourceId, extension }) {
  const { baseDir, orgDir } = await ensureUploadDirectories(organizationId);
  const destinationPath = assertInsideDir(
    baseDir,
    path.join(orgDir, `${String(sourceId)}${extension}`),
  );
  await fs.rename(stagingPath, destinationPath);
  return destinationPath;
}

export async function safeUnlink(filePath) {
  if (!filePath) {
    return;
  }
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (err?.code !== 'ENOENT') {
      throw err;
    }
  }
}
