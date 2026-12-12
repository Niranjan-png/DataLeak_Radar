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
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_NAME: z.string().trim().min(1).default('DataLeak Radar'),
  API_PREFIX: z.string().trim().startsWith('/', 'API_PREFIX must start with /').default('/api/v1'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  CORS_ORIGINS: z
    .string()
    .trim()
    .min(1, 'CORS_ORIGINS is required')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    )
    .refine((origins) => origins.length > 0, 'CORS_ORIGINS must contain at least one origin')
    .refine(
      (origins) => !origins.includes('*'),
      'CORS_ORIGINS must not contain wildcard * when credentials are enabled',
    ),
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
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
  JWT_ACCESS_TTL: z.string().trim().min(2).default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  REFRESH_TOKEN_HMAC_SECRET: z
    .string()
    .min(32, 'REFRESH_TOKEN_HMAC_SECRET must be at least 32 characters long'),
  COOKIE_SECRET: z.string().min(32, 'COOKIE_SECRET must be at least 32 characters long'),
  COOKIE_DOMAIN: z.string().trim().optional(),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
  HMAC_KEY: z.string().min(32, 'HMAC_KEY must be at least 32 characters long'),
  ENCRYPTION_MASTER_KEY: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{64}$/, 'ENCRYPTION_MASTER_KEY must be 64 hex characters (32 bytes)'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
  INVITATION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(72),
  UPLOAD_TEMP_DIR: z.string().trim().min(1).default('./tmp/uploads'),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().int().min(1).max(100).default(25),
  MAX_UNCOMPRESSED_SIZE_MB: z.coerce.number().int().min(1).max(250).default(50),
  APP_WEB_URL: z.string().trim().url().default('http://localhost:5173'),
  GITHUB_CLIENT_ID: z.string().trim().optional().default(''),
  GITHUB_CLIENT_SECRET: z.string().trim().optional().default(''),
  GITHUB_CALLBACK_URL: z
    .string()
    .trim()
    .optional()
    .default('http://localhost:4000/api/v1/sources/github/callback'),
  GITHUB_WEBHOOK_SECRET: z.string().trim().optional().default(''),
  GITHUB_API_BASE_URL: z.string().trim().url().default('https://api.github.com'),
  GITHUB_OAUTH_BASE_URL: z.string().trim().url().default('https://github.com'),
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

/**
 * Validates and parses environment variables using Zod.
 * @param {Record<string, string | undefined>} rawEnv
 */
export function parseEnv(rawEnv) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'ENV'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  if (parsed.data.NODE_ENV === 'production' && !parsed.data.COOKIE_SECURE) {
    throw new Error('Invalid environment configuration: COOKIE_SECURE must be true in production');
  }

  return parsed.data;
}

export const env = parseEnv(process.env);
