/**
 * Masks sensitive values so raw credentials or identifiers are never persisted.
 * @param {string} rawValue
 * @param {string} category
 * @param {string} [ruleId]
 * @returns {string}
 */
export function maskSecretValue(rawValue, category, ruleId) {
  const value = String(rawValue || '').trim();
  if (!value) return '[REDACTED]';

  if (ruleId === 'CRED-PRIVATE-KEY') {
    return `${value.slice(0, 26)}...[REDACTED_PRIVATE_KEY]`;
  }

  if (ruleId === 'CRED-DB-CONNECTION') {
    return value.replace(/:\/\/([^:@\s]+):([^@\s]+)@/, '://$1:[REDACTED]@');
  }

  if (ruleId === 'PII-EMAIL') {
    const atIndex = value.indexOf('@');
    if (atIndex > 1) {
      const local = value.slice(0, atIndex);
      const domain = value.slice(atIndex + 1);
      return `${local[0]}***@${domain}`;
    }
    return '***@***';
  }

  if (category === 'FINANCIAL' || category === 'PII') {
    if (value.length <= 4) {
      return '****';
    }
    return `${'*'.repeat(Math.min(12, Math.max(4, value.length - 4)))}${value.slice(-4)}`;
  }

  if (category === 'CONFIDENTIAL') {
    return value.length > 80 ? `${value.slice(0, 77)}...` : value;
  }

  if (value.length <= 8) {
    return '********';
  }
  const prefixLen = value.length >= 16 ? 4 : 2;
  const suffixLen = 4;
  return `${value.slice(0, prefixLen)}****${value.slice(-suffixLen)}`;
}

/**
 * Scrubs all detected sensitive values from a line so adjacent findings never leak raw secrets
 * inside another finding's context snippet.
 * @param {string} lineText
 * @param {Array<{ rawMatch: string, category: string, ruleId: string }>} lineMatches
 * @returns {string}
 */
export function scrubLineAllMatches(lineText, lineMatches) {
  let scrubbed = String(lineText || '');
  const sorted = [...lineMatches].sort((a, b) => b.rawMatch.length - a.rawMatch.length);
  for (const item of sorted) {
    if (!item.rawMatch || item.category === 'CONFIDENTIAL') continue;
    const masked = maskSecretValue(item.rawMatch, item.category, item.ruleId);
    scrubbed = scrubbed.split(item.rawMatch).join(masked);
  }
  return scrubbed;
}

/**
 * Produces a bounded snippet around the target match using the fully scrubbed line.
 * @param {{ rawMatch: string, lineText: string, category: string, ruleId?: string, allLineMatches?: Array<object> }} params
 * @returns {string}
 */
export function buildRedactedEvidence({
  rawMatch,
  lineText,
  category,
  ruleId,
  allLineMatches = [],
}) {
  const maskedTarget = maskSecretValue(rawMatch, category, ruleId);
  const scrubbedLine = scrubLineAllMatches(lineText, [
    ...allLineMatches,
    { rawMatch, category, ruleId },
  ]);

  const idx = scrubbedLine.indexOf(maskedTarget);
  if (idx === -1) {
    return scrubbedLine.length > 180 ? `${scrubbedLine.slice(0, 177)}...` : maskedTarget;
  }

  const start = Math.max(0, idx - 40);
  const end = Math.min(scrubbedLine.length, idx + maskedTarget.length + 40);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < scrubbedLine.length ? '...' : '';
  return `${prefix}${scrubbedLine.slice(start, end)}${suffix}`;
}
