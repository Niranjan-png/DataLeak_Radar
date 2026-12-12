import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../config/env.js';
import { buildRedisOptions } from '../../config/redis.js';
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  hmacFindingFingerprint,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
} from '../../utils/crypto.js';

const VALID_BASE_ENV = {
  NODE_ENV: 'development',
  PORT: '4000',
  APP_NAME: 'DataLeak Radar',
  API_PREFIX: '/api/v1',
  CORS_ORIGINS: 'http://localhost:5173,https://app.dataleak.example',
  MONGODB_URI: 'mongodb+srv://user:pass@cluster0.mongodb.net/dataleak_radar',
  REDIS_URL: 'rediss://default:secret@redis.example.com:6380',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_ACCESS_TTL: '15m',
  REFRESH_TOKEN_TTL_DAYS: '7',
  REFRESH_TOKEN_HMAC_SECRET: 'b'.repeat(32),
  COOKIE_SECRET: 'c'.repeat(32),
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  HMAC_KEY: 'd'.repeat(32),
  ENCRYPTION_MASTER_KEY: '0123456789abcdef'.repeat(4),
  RATE_LIMIT_WINDOW_MS: '60000',
  RATE_LIMIT_MAX: '100',
  AUTH_RATE_LIMIT_MAX: '20',
  INVITATION_TTL_HOURS: '72',
  TRUST_PROXY: 'false',
};

describe('environment validation', () => {
  it('accepts MongoDB Atlas SRV and TLS Redis configurations', () => {
    const parsed = parseEnv(VALID_BASE_ENV);
    expect(parsed.CORS_ORIGINS).toEqual(['http://localhost:5173', 'https://app.dataleak.example']);
    expect(parsed.MONGODB_URI.startsWith('mongodb+srv://')).toBe(true);
    expect(parsed.REDIS_URL.startsWith('rediss://')).toBe(true);
  });

  it('rejects wildcard CORS, short secrets, and insecure production cookies', () => {
    expect(() => parseEnv({ ...VALID_BASE_ENV, CORS_ORIGINS: '*' })).toThrow(/CORS_ORIGINS/);

    expect(() => parseEnv({ ...VALID_BASE_ENV, JWT_ACCESS_SECRET: 'too-short' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );

    expect(() => parseEnv({ ...VALID_BASE_ENV, ENCRYPTION_MASTER_KEY: 'not-hex' })).toThrow(
      /ENCRYPTION_MASTER_KEY/,
    );

    expect(() =>
      parseEnv({ ...VALID_BASE_ENV, NODE_ENV: 'production', COOKIE_SECURE: 'false' }),
    ).toThrow(/COOKIE_SECURE/);
  });
});

describe('cryptographic primitives', () => {
  it('hashes and verifies passwords with bcrypt and rejects invalid inputs', async () => {
    const hash = await hashPassword('SuperSecure!Pass2026');
    expect(hash.startsWith('$2')).toBe(true);
    expect(hash).not.toContain('SuperSecure!Pass2026');

    expect(await verifyPassword('SuperSecure!Pass2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPassword!2026', hash)).toBe(false);
    expect(await verifyPassword('SuperSecure!Pass2026', 'malformed-hash')).toBe(false);
  });

  it('encrypts and decrypts integration secrets with AES-256-GCM and detects tampering', () => {
    const plaintext = 'ghp_exampleSensitiveToken1234567890';
    const ciphertext = encryptSecret(plaintext);
    expect(ciphertext).not.toContain(plaintext);
    expect(decryptSecret(ciphertext)).toBe(plaintext);

    const parts = ciphertext.split(':');
    const tampered = `${parts[0]}:${parts[1]}:${'f'.repeat(parts[2].length)}`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it('computes deterministic keyed HMAC fingerprints that vary by key', () => {
    const fp1 = hmacFindingFingerprint('secret-candidate', 'a'.repeat(32));
    const fp2 = hmacFindingFingerprint('secret-candidate', 'a'.repeat(32));
    const fp3 = hmacFindingFingerprint('secret-candidate', 'b'.repeat(32));

    expect(fp1).toBe(fp2);
    expect(fp1).not.toBe(fp3);
    expect(fp1).toHaveLength(64);
  });

  it('signs and verifies access JWT tokens', () => {
    const { token, expiresInSeconds } = signAccessToken({
      sub: '507f1f77bcf86cd799439011',
      sid: '507f1f77bcf86cd799439012',
      orgId: '507f1f77bcf86cd799439013',
    });

    expect(expiresInSeconds).toBe(900);
    const verified = verifyAccessToken(token);
    expect(verified.sub).toBe('507f1f77bcf86cd799439011');
    expect(verified.sid).toBe('507f1f77bcf86cd799439012');
    expect(verified.orgId).toBe('507f1f77bcf86cd799439013');
  });

  it('builds BullMQ-compatible Redis options with TLS support for rediss://', () => {
    const tlsOptions = buildRedisOptions('rediss://default:pass@redis.example.com:6380');
    expect(tlsOptions.maxRetriesPerRequest).toBeNull();
    expect(tlsOptions.tls).toEqual({ rejectUnauthorized: true });

    const plainOptions = buildRedisOptions('redis://127.0.0.1:6379');
    expect(plainOptions.maxRetriesPerRequest).toBeNull();
    expect(plainOptions.tls).toBeUndefined();
  });
});
