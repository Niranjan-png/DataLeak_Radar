import crypto from 'node:crypto';
import { workerEnv } from '../config/env.js';

/**
 * Computes a keyed HMAC-SHA256 correlation fingerprint outside MongoDB.
 * @param {{ organizationId: string, ruleId: string, rawValue: string, hmacKey?: string }} params
 * @returns {string}
 */
export function computeFindingFingerprint({
  organizationId,
  ruleId,
  rawValue,
  hmacKey = workerEnv.HMAC_KEY,
}) {
  const normalized = String(rawValue || '').trim();
  return crypto
    .createHmac('sha256', hmacKey)
    .update(`${String(organizationId)}:${String(ruleId)}:${normalized}`)
    .digest('hex');
}
