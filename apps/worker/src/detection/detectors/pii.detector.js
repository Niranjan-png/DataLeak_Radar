import { isValidUsSsnStructure } from '../checksum.js';

const EMAIL_REGEX = /\b([A-Za-z0-9._%+-]{2,64}@[A-Za-z0-9.-]+\.[A-Za-z]{2,12})\b/g;
const PHONE_CONTEXT_REGEX = /\b(?:phone|mobile|tel|telephone|contact|cell|whatsapp)\b/i;
const PHONE_REGEX = /((?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{4})\b/g;
const SSN_REGEX = /\b(\d{3}-\d{2}-\d{4})\b/g;
const SSN_CONTEXT_REGEX = /\b(?:ssn|social[\s_-]?security|tax[\s_-]?id|tin)\b/i;
const PAN_REGEX = /\b([A-Z]{5}\d{4}[A-Z])\b/g;
const NATIONAL_ID_CONTEXT_REGEX = /\b(?:pan|aadhaar|national[\s_-]?id|passport|identity)\b/i;

export const piiDetectors = [
  {
    id: 'PII-EMAIL',
    name: 'Email Address Exposure',
    category: 'PII',
    severity: 'LOW',
    description:
      'Detected an email address representing potential personal identifiable contact data.',
    remediation:
      'Verify whether personal email data is authorized for this artifact and apply access controls or anonymization if unnecessary.',
    detect(segment) {
      const matches = [];
      const regex = new RegExp(EMAIL_REGEX.source, EMAIL_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        matches.push({
          rawMatch: match[1],
          confidence: 88,
          explanation: 'Detected RFC-formatted email address.',
        });
      }
      return matches;
    },
  },
  {
    id: 'PII-PHONE',
    name: 'Phone Number Exposure',
    category: 'PII',
    severity: 'MEDIUM',
    description: 'Detected a formatted phone number accompanied by contact context.',
    remediation:
      'Mask or remove personal phone numbers from shared documents or non-restricted repositories.',
    detect(segment) {
      if (!PHONE_CONTEXT_REGEX.test(segment.text)) {
        return [];
      }
      const matches = [];
      const regex = new RegExp(PHONE_REGEX.source, PHONE_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        const candidate = match[1];
        if (candidate.replace(/\D/g, '').length < 10) continue;
        matches.push({
          rawMatch: candidate,
          confidence: 78,
          explanation: 'Detected formatted telephone number with contact keyword context.',
        });
      }
      return matches;
    },
  },
  {
    id: 'PII-US-SSN',
    name: 'US Social Security Number Candidate',
    category: 'PII',
    severity: 'HIGH',
    description: 'Detected a structurally valid US Social Security Number format.',
    remediation:
      'Restrict file access immediately, remove unnecessary SSN records, and follow PII incident evaluation procedures.',
    detect(segment) {
      const matches = [];
      const regex = new RegExp(SSN_REGEX.source, SSN_REGEX.flags);
      const hasContext = SSN_CONTEXT_REGEX.test(segment.text);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        const candidate = match[1];
        if (!isValidUsSsnStructure(candidate)) continue;
        matches.push({
          rawMatch: candidate,
          confidence: hasContext ? 90 : 75,
          explanation: hasContext
            ? 'Detected structurally valid SSN with explicit SSN/identity context.'
            : 'Detected structurally valid SSN pattern (non-zero, non-reserved area code).',
        });
      }
      return matches;
    },
  },
  {
    id: 'PII-NATIONAL-ID',
    name: 'Regional Tax / National Identifier',
    category: 'PII',
    severity: 'HIGH',
    description: 'Detected a country-specific tax or national identifier near identity keywords.',
    remediation:
      'Apply data classification controls and remove unencrypted national tax identifiers from general documents.',
    detect(segment) {
      if (!NATIONAL_ID_CONTEXT_REGEX.test(segment.text)) {
        return [];
      }
      const matches = [];
      const regex = new RegExp(PAN_REGEX.source, PAN_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        matches.push({
          rawMatch: match[1],
          confidence: 84,
          explanation:
            'Detected regional tax identifier format (PAN) within identity keyword context.',
        });
      }
      return matches;
    },
  },
];
