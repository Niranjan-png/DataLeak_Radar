import { hasLowVarietyPattern } from './entropy.js';

const PLACEHOLDER_LITERALS = [
  'changeme',
  'replace-with-',
  'replace_with_',
  'your_api_key',
  'your-api-key',
  'your_secret',
  'insert_key',
  'insert-token',
  'dummy_secret',
  'placeholder',
  'todo_secret',
  '[redacted',
  'xxxxxxxx',
  '********',
];

const TEMPLATE_PATTERN = /^(?:\$\{[^}]+\}|\{\{[^}]+\}\}|<[^>]+>|%[A-Z0-9_]+%)$/;

const IGNORED_GENERIC_EMAILS = new Set([
  'noreply@example.com',
  'no-reply@example.com',
  'user@domain.com',
  'email@domain.com',
  'name@company.com',
  'test@test.com',
]);

export function isLikelyFalsePositive({ candidate, lineText = '', category, ruleId }) {
  const value = String(candidate || '').trim();
  if (!value) return true;

  const lower = value.toLowerCase();

  if (TEMPLATE_PATTERN.test(value)) {
    return true;
  }

  for (const placeholder of PLACEHOLDER_LITERALS) {
    if (lower.includes(placeholder)) {
      return true;
    }
  }

  if (ruleId === 'PII-EMAIL') {
    if (
      IGNORED_GENERIC_EMAILS.has(lower) ||
      lower.startsWith('noreply@') ||
      lower.startsWith('no-reply@')
    ) {
      return true;
    }
    return false;
  }

  if (category === 'CREDENTIALS' && ruleId !== 'CRED-PRIVATE-KEY') {
    if (hasLowVarietyPattern(value)) {
      return true;
    }
    if (
      ruleId === 'CRED-PASSWORD-ASSIGN' &&
      /^(?:true|false|null|undefined|none|localhost)$/i.test(value)
    ) {
      return true;
    }
    if (/^\s*(?:#|\/\/).*example\s+placeholder/i.test(lineText)) {
      return true;
    }
  }

  return false;
}
