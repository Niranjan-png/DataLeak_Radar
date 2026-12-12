import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const BCRYPT_SALT_ROUNDS = 12;

/**
 * Hashes a user password using bcrypt (cost factor 12).
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

/**
 * Verifies a plaintext password against a stored bcrypt hash.
 * @param {string} password
 * @param {string} encodedHash
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, encodedHash) {
  if (typeof encodedHash !== 'string' || !encodedHash.startsWith('$2')) {
    return false;
  }
  return bcrypt.compare(password, encodedHash);
}

export function generateOpaqueToken(byteLength = 32) {
  return crypto.randomBytes(byteLength).toString('hex');
}

export function hmacToken(rawToken, secret = env.REFRESH_TOKEN_HMAC_SECRET) {
  return crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
}

export function hmacFindingFingerprint(value, hmacKey = env.HMAC_KEY) {
  return crypto.createHmac('sha256', hmacKey).update(value).digest('hex');
}

export function constantTimeEqualHex(hexA, hexB) {
  if (hexA.length !== hexB.length || hexA.length === 0) {
    return false;
  }
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function encryptSecret(plaintext, masterKeyHex = env.ENCRYPTION_MASTER_KEY) {
  const key = Buffer.from(masterKeyHex, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload, masterKeyHex = env.ENCRYPTION_MASTER_KEY) {
  const [ivHex, authTagHex, cipherHex] = String(payload).split(':');
  if (!ivHex || !authTagHex || !cipherHex) {
    throw new Error('Malformed encrypted payload');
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

export function parseDurationToSeconds(duration) {
  const match = /^(\d+)([smhd])$/.exec(String(duration).trim());
  if (!match) {
    return 900;
  }
  const value = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case 's':
      return value;
    case 'm':
      return value * 60;
    case 'h':
      return value * 3600;
    case 'd':
      return value * 86400;
    default:
      return 900;
  }
}

export function signAccessToken(payload) {
  const fullPayload = {
    ...payload,
    type: 'access',
  };
  const token = jwt.sign(fullPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
    issuer: 'dataleak-radar',
    audience: 'dataleak-radar-api',
  });

  return {
    token,
    expiresInSeconds: parseDurationToSeconds(env.JWT_ACCESS_TTL),
  };
}

export function verifyAccessToken(token) {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'dataleak-radar',
    audience: 'dataleak-radar-api',
  });

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    decoded.type !== 'access' ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.sid !== 'string'
  ) {
    throw new Error('Invalid access token payload');
  }

  return {
    sub: decoded.sub,
    sid: decoded.sid,
    orgId: typeof decoded.orgId === 'string' ? decoded.orgId : null,
    type: 'access',
  };
}
