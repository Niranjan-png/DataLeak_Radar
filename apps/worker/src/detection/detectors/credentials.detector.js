import { calculateShannonEntropy } from '../entropy.js';

const CREDENTIAL_RULES = [
  {
    id: 'CRED-AWS-ACCESS-KEY',
    name: 'AWS Access Key ID',
    category: 'CREDENTIALS',
    severity: 'CRITICAL',
    confidence: 95,
    pattern: /\b((?:A3T[A-Z0-9]|AKIA|ASIA)[A-Z0-9]{16})\b/g,
    explanation: 'Detected an AWS IAM Access Key ID pattern matching official key prefixes.',
    remediation:
      'Revoke and rotate the exposed AWS access key in IAM, inspect CloudTrail logs, and move credentials to AWS Secrets Manager or IAM roles.',
  },
  {
    id: 'CRED-GITHUB-TOKEN',
    name: 'GitHub Personal Access / OAuth Token',
    category: 'CREDENTIALS',
    severity: 'CRITICAL',
    confidence: 98,
    pattern:
      /\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|gho_[A-Za-z0-9]{20,}|ghs_[A-Za-z0-9]{20,})\b/g,
    explanation: 'Detected a provider-prefixed GitHub personal access or OAuth token.',
    remediation:
      'Revoke the token in GitHub Developer Settings, audit repository access logs, and use scoped short-lived tokens or GitHub App installations.',
  },
  {
    id: 'CRED-STRIPE-KEY',
    name: 'Stripe Secret / Restricted API Key',
    category: 'CREDENTIALS',
    severity: 'CRITICAL',
    confidence: 98,
    pattern: /\b(sk_live_[A-Za-z0-9]{16,}|rk_live_[A-Za-z0-9]{16,})\b/g,
    explanation: 'Detected a live Stripe secret or restricted API key.',
    remediation:
      'Roll the API key immediately in the Stripe Dashboard and store live keys exclusively in encrypted runtime secrets.',
  },
  {
    id: 'CRED-SLACK-TOKEN',
    name: 'Slack API / Bot Token',
    category: 'CREDENTIALS',
    severity: 'HIGH',
    confidence: 95,
    pattern: /\b(xox[baprs]-[0-9A-Za-z-]{16,})\b/g,
    explanation: 'Detected a Slack workspace/bot token prefix.',
    remediation:
      'Revoke and regenerate the Slack app token and restrict OAuth scopes to least privilege.',
  },
  {
    id: 'CRED-GOOGLE-API-KEY',
    name: 'Google Cloud API Key',
    category: 'CREDENTIALS',
    severity: 'HIGH',
    confidence: 92,
    pattern: /\b(AIza[0-9A-Za-z_-]{35})\b/g,
    explanation: 'Detected a Google API key signature (AIza...).',
    remediation:
      'Restrict or rotate the API key in Google Cloud Console and bind HTTP/IP restrictions.',
  },
  {
    id: 'CRED-PRIVATE-KEY',
    name: 'Private Key Material Indicator',
    category: 'CREDENTIALS',
    severity: 'CRITICAL',
    confidence: 99,
    pattern: /(-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----)/g,
    explanation: 'Detected a PEM-encoded asymmetric private key header.',
    remediation:
      'Remove private key files from documents/repositories immediately, revoke associated certificates, and generate a new keypair.',
  },
  {
    id: 'CRED-DB-CONNECTION',
    name: 'Database Connection String With Credentials',
    category: 'CREDENTIALS',
    severity: 'CRITICAL',
    confidence: 94,
    pattern:
      /\b((?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|mariadb|redis|rediss|amqp):\/\/[^\s:'"<>]+:[^\s@'"<>]+@[^\s'"<>]+)/gi,
    explanation:
      'Detected a database or broker connection URI containing embedded username and password.',
    remediation:
      'Rotate the database user password, remove hardcoded URIs from artifacts, and inject connection strings via environment secrets.',
  },
  {
    id: 'CRED-BEARER-JWT',
    name: 'Bearer Token / Signed JWT',
    category: 'CREDENTIALS',
    severity: 'HIGH',
    confidence: 88,
    pattern:
      /\bBearer\s+(eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|[A-Za-z0-9._-]{24,})\b/g,
    explanation: 'Detected an HTTP Bearer authorization credential or signed JWT token.',
    remediation:
      'Invalidate active token sessions if long-lived and avoid capturing Authorization headers in files or logs.',
  },
];

const PASSWORD_ASSIGN_REGEX =
  /\b(?:password|passwd|pwd|db_password|admin_password|client_secret|secret_key|api_secret|access_token|auth_token|api_key)\b\s*[:=]\s*['"]?([^\s'",;]{8,128})['"]?/gi;

const ENTROPY_CONTEXT_REGEX = /\b(?:secret|token|key|credential|auth|apikey|bearer|password)\b/i;
const ENTROPY_CANDIDATE_REGEX = /([A-Za-z0-9_+/=-]{20,128})/g;

export const credentialDetectors = [
  ...CREDENTIAL_RULES.map((rule) => ({
    id: rule.id,
    name: rule.name,
    category: rule.category,
    severity: rule.severity,
    description: rule.explanation,
    remediation: rule.remediation,
    detect(segment) {
      const matches = [];
      const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        const rawMatch = match[1] ?? match[0];
        matches.push({
          rawMatch,
          confidence: rule.confidence,
          explanation: rule.explanation,
        });
      }
      return matches;
    },
  })),
  {
    id: 'CRED-PASSWORD-ASSIGN',
    name: 'Hardcoded Password or Secret Assignment',
    category: 'CREDENTIALS',
    severity: 'HIGH',
    description: 'Detected a credential or password assignment with a non-trivial secret value.',
    remediation:
      'Rotate the assigned credential and load secrets from an environment manager or vault instead of source/document files.',
    detect(segment) {
      const matches = [];
      const regex = new RegExp(PASSWORD_ASSIGN_REGEX.source, PASSWORD_ASSIGN_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        const value = match[1];
        if (!value) continue;
        const entropy = calculateShannonEntropy(value);
        if (entropy < 2.2) continue;
        matches.push({
          rawMatch: value,
          confidence: entropy >= 3.2 ? 86 : 76,
          explanation: `Detected credential assignment with Shannon entropy ${entropy.toFixed(2)}.`,
        });
      }
      return matches;
    },
  },
  {
    id: 'CRED-HIGH-ENTROPY',
    name: 'High-Entropy Secret Token',
    category: 'CREDENTIALS',
    severity: 'MEDIUM',
    description: 'Detected a high-entropy token adjacent to credential-related context keywords.',
    remediation:
      'Verify whether the high-entropy string is an active credential; if so, rotate it and store it in a secrets vault.',
    detect(segment, context) {
      if (!ENTROPY_CONTEXT_REGEX.test(segment.text)) {
        return [];
      }
      const matches = [];
      const regex = new RegExp(ENTROPY_CANDIDATE_REGEX.source, ENTROPY_CANDIDATE_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        const candidate = match[1];
        if (!candidate || context.matchedValues?.has(candidate)) continue;
        // Skip URLs/paths or pure hex SHA-256 hashes unless explicitly marked token/secret
        if (/^[a-f0-9]{64}$/i.test(candidate) && !/\b(?:secret|token|key)\b/i.test(segment.text)) {
          continue;
        }
        const entropy = calculateShannonEntropy(candidate);
        if (entropy >= 3.8 && /[A-Za-z]/.test(candidate) && /\d/.test(candidate)) {
          matches.push({
            rawMatch: candidate,
            confidence: 74,
            explanation: `High-entropy alphanumeric token (${entropy.toFixed(2)} bits/char) near sensitive keyword context.`,
          });
        }
      }
      return matches;
    },
  },
];
