const CONFIDENTIAL_MARKER_REGEX =
  /\b(STRICTLY CONFIDENTIAL|PROPRIETARY AND CONFIDENTIAL|INTERNAL USE ONLY|DO NOT DISTRIBUTE|BOARD EYES ONLY)\b/gi;

const INTERNAL_HOST_REGEX =
  /\b(?:internal_host|vpc_endpoint|private_subnet|staging_db_host|admin_panel_url)\b\s*[:=]\s*['"]?([^\s'",;]{6,120})['"]?/gi;

export const confidentialDetectors = [
  {
    id: 'CONF-CLASSIFICATION-MARKER',
    name: 'Confidential Business Classification Marker',
    category: 'CONFIDENTIAL',
    severity: 'MEDIUM',
    description:
      'Detected explicit internal confidentiality or non-distribution classification markings.',
    remediation:
      'Confirm the document is stored within an authorized internal boundary and not exposed externally.',
    detect(segment) {
      const matches = [];
      const regex = new RegExp(CONFIDENTIAL_MARKER_REGEX.source, CONFIDENTIAL_MARKER_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        matches.push({
          rawMatch: match[1],
          confidence: 84,
          explanation: 'Detected explicit corporate confidentiality classification label.',
        });
      }
      return matches;
    },
  },
  {
    id: 'CONF-INTERNAL-CONFIG',
    name: 'Internal Infrastructure Endpoint Configuration',
    category: 'CONFIDENTIAL',
    severity: 'LOW',
    description: 'Detected internal infrastructure host or private VPC endpoint metadata.',
    remediation:
      'Avoid publishing internal topology endpoints in externally shared documents or client bundles.',
    detect(segment) {
      const matches = [];
      const regex = new RegExp(INTERNAL_HOST_REGEX.source, INTERNAL_HOST_REGEX.flags);
      let match;
      while ((match = regex.exec(segment.text)) !== null) {
        matches.push({
          rawMatch: match[1],
          confidence: 76,
          explanation: 'Detected internal infrastructure host/endpoint configuration assignment.',
        });
      }
      return matches;
    },
  },
];
