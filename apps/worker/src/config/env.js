import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

function loadDotenvFiles() {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  const candidatePaths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
  ];

  for (const candidate of candidatePaths) {
    if (fs.existsSync(candidate)) {
      dotenv.config({ path: candidate, override: false });
    }
  }
}

loadDotenvFiles();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  MONGODB_URI: z
    .string()
    .trim()
    .refine(
      (uri) => uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://'),
      'MONGODB_URI must start with mongodb:// or mongodb+srv://',
    ),
  REDIS_URL: z
    .string()
    .trim()
    .refine(
      (url) => url.startsWith('redis://') || url.startsWith('rediss://'),
      'REDIS_URL must start with redis:// or rediss://',
    ),
  UPLOAD_TEMP_DIR: z.string().trim().min(1).default('./tmp/uploads'),
  HMAC_KEY: z.string().min(32, 'HMAC_KEY must be at least 32 characters long'),
  ENCRYPTION_MASTER_KEY: z
    .string()
    .regex(/^[a-fA-F0-9]{64}$/, 'ENCRYPTION_MASTER_KEY must be a 64-character hex string'),
  GITHUB_API_BASE_URL: z.string().trim().url().default('https://api.github.com'),
  GITHUB_MAX_FILES_PER_SCAN: z.coerce.number().int().min(1).max(1000).default(200),
  GITHUB_MAX_FILE_BYTES: z.coerce.number().int().min(1024).max(2097152).default(262144),
  MAX_UNCOMPRESSED_SIZE_MB: z.coerce.number().int().min(1).max(250).default(50),
  MAX_PARSED_CHARS: z.coerce.number().int().min(1000).max(50000000).default(5000000),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),
});

export function parseWorkerEnv(rawEnv) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'ENV'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid worker environment configuration: ${formatted}`);
  }
  return parsed.data;
}

export const workerEnv = parseWorkerEnv(process.env);
