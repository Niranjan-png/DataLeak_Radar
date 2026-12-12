/**
 * Computes Shannon entropy (bits per character) for candidate secret strings.
 * @param {string} value
 * @returns {number}
 */
export function calculateShannonEntropy(value) {
  if (!value || value.length === 0) {
    return 0;
  }

  const counts = new Map();
  for (const ch of value) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }

  let entropy = 0;
  const len = value.length;
  for (const count of counts.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

export function hasLowVarietyPattern(value) {
  if (!value || value.length < 4) return true;
  const uniqueChars = new Set(value).size;
  if (uniqueChars <= 3) return true;
  if (/^(?:0123456789|1234567890|abcdef|abc123)+$/i.test(value)) return true;
  return false;
}
