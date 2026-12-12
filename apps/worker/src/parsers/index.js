import fs from 'node:fs/promises';
import path from 'node:path';
import { workerEnv } from '../config/env.js';
import { parseCsvBuffer } from './csv.parser.js';
import { parseDocxBuffer } from './docx.parser.js';
import { parseJsonBuffer } from './json.parser.js';
import { parsePdfBuffer } from './pdf.parser.js';
import { parseTxtBuffer } from './txt.parser.js';
import { parseXlsxBuffer } from './xlsx.parser.js';

const PARSER_BY_EXT = {
  '.pdf': parsePdfBuffer,
  '.docx': parseDocxBuffer,
  '.xlsx': parseXlsxBuffer,
  '.csv': parseCsvBuffer,
  '.txt': parseTxtBuffer,
  '.json': parseJsonBuffer,
};

export async function parseDocumentBuffer({ buffer, extension, options = {} }) {
  const normalizedExt = String(extension || '').toLowerCase();
  const parser = PARSER_BY_EXT[normalizedExt];
  if (!parser) {
    throw new Error(`Unsupported document extension: ${normalizedExt}`);
  }

  const parserOptions = {
    maxChars: options.maxChars ?? workerEnv.MAX_PARSED_CHARS,
    maxUncompressedBytes:
      options.maxUncompressedBytes ?? workerEnv.MAX_UNCOMPRESSED_SIZE_MB * 1024 * 1024,
  };

  return parser(buffer, parserOptions);
}

export async function parseDocumentFile({ filePath, extension, options = {} }) {
  const buffer = await fs.readFile(filePath);
  const resolvedExt = extension || path.extname(filePath);
  return parseDocumentBuffer({ buffer, extension: resolvedExt, options });
}
