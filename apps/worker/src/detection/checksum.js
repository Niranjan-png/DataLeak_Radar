/**
 * Validates a numeric string with the Luhn (mod-10) algorithm.
 * @param {string} rawDigits
 * @returns {boolean}
 */
export function isValidLuhn(rawDigits) {
  const digits = String(rawDigits).replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Validates an International Bank Account Number (IBAN) using ISO 13616 mod-97.
 * @param {string} rawIban
 * @returns {boolean}
 */
export function isValidIban(rawIban) {
  const clean = String(rawIban).replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(clean)) {
    return false;
  }

  const rearranged = clean.slice(4) + clean.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0);
    const expanded = code >= 65 && code <= 90 ? String(code - 55) : ch;
    for (const digitChar of expanded) {
      remainder = (remainder * 10 + Number(digitChar)) % 97;
    }
  }
  return remainder === 1;
}

/**
 * Checks structural validity of a US SSN candidate (rejects invalid area/group/serial ranges).
 * @param {string} rawSsn
 * @returns {boolean}
 */
export function isValidUsSsnStructure(rawSsn) {
  const match = /^(\d{3})-(\d{2})-(\d{4})$/.exec(String(rawSsn).trim());
  if (!match) return false;
  const area = Number(match[1]);
  const group = Number(match[2]);
  const serial = Number(match[3]);
  if (area === 0 || area === 666 || area >= 900) return false;
  if (group === 0 || serial === 0) return false;
  return true;
}
