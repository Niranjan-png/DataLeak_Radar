import { isValidIban, isValidLuhn } from '../checksum.js';

const CARD_CANDIDATE_REGEX =
  /\b((?:4\d{3}|5[1-5]\d{2}|3[47]\d{2}|6(?:011|5\d{2}))(?:[ -]?\d{3,4}){2,4})\b/g;
const IBAN_REGEX = /\b([A-Z]{2}\d{2}[A-Z0-9]{11,30})\b/g;
const BANK_CONTEXT_REGEX =
  /\b(?:bank_account|account_number|routing_number|swift|bic)\b\s*[:=]\s*['"]?([A-Z0-9-]{6,34})['"]?/gi;

export const financialDetectors = [
  {
    id: 'FIN-PAYMENT-CARD',
    name: 'Payment Card Number (Luhn-Verified)',
    category: 'FINANCIAL',
    severity: 'CRITICAL',
    description:
      'Detected a payment card number candidate passing IIN prefix and Luhn mod-10 validation.',
    remediation:
      'Purge raw cardholder numbers from non-PCI storage and tokenize payment instruments through a PCI-DSS processor.',
    detect(segment) {
      const matches = [];
      const regex = new RegExp(CARD_CANDIDATE_REGEX.source, CARD_CANDIDATE_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        const rawMatch = match[1];
        if (!isValidLuhn(rawMatch)) continue;
        matches.push({
          rawMatch,
          confidence: 94,
          explanation: 'Payment card prefix and Luhn checksum validation succeeded.',
        });
      }
      return matches;
    },
  },
  {
    id: 'FIN-IBAN',
    name: 'IBAN Bank Account Identifier (Mod-97 Verified)',
    category: 'FINANCIAL',
    severity: 'HIGH',
    description: 'Detected an International Bank Account Number validated via ISO 13616 mod-97.',
    remediation:
      'Restrict access to financial export artifacts and redact IBAN values outside authorized treasury workflows.',
    detect(segment) {
      const matches = [];
      const regex = new RegExp(IBAN_REGEX.source, IBAN_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        const rawMatch = match[1];
        if (!isValidIban(rawMatch)) continue;
        matches.push({
          rawMatch,
          confidence: 92,
          explanation: 'IBAN format and ISO 13616 mod-97 checksum validation succeeded.',
        });
      }
      return matches;
    },
  },
  {
    id: 'FIN-BANK-ROUTING',
    name: 'Bank Account / Routing Assignment',
    category: 'FINANCIAL',
    severity: 'MEDIUM',
    description: 'Detected explicit bank account or routing identifier assignment.',
    remediation:
      'Review whether banking details should be stored in this artifact and enforce strict access controls.',
    detect(segment) {
      const matches = [];
      const regex = new RegExp(BANK_CONTEXT_REGEX.source, BANK_CONTEXT_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        const value = match[1];
        if (!value || value.length < 6) continue;
        matches.push({
          rawMatch: value,
          confidence: 78,
          explanation: 'Detected banking/routing keyword assignment.',
        });
      }
      return matches;
    },
  },
];
