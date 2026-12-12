export const EXPOSURE_CLASSIFICATIONS = Object.freeze([
  'DETECTED',
  'POTENTIALLY_EXPOSED',
  'VERIFIED_EXPOSURE',
  'CONFIRMED_INCIDENT',
]);

export const SEVERITY_LEVELS = Object.freeze(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);

export const FINDING_CATEGORIES = Object.freeze([
  'CREDENTIALS',
  'PII',
  'FINANCIAL',
  'CONFIDENTIAL',
]);

export const FINDING_STATUSES = Object.freeze([
  'OPEN',
  'IN_PROGRESS',
  'RESOLVED',
  'FALSE_POSITIVE',
  'ACCEPTED_RISK',
]);

export const INCIDENT_STATUSES = Object.freeze([
  'OPEN',
  'INVESTIGATING',
  'REMEDIATION',
  'RESOLVED',
  'CLOSED',
]);

export const SCAN_STATUSES = Object.freeze([
  'QUEUED',
  'RUNNING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
]);

export const DATA_SOURCE_TYPES = Object.freeze(['DOCUMENT', 'GITHUB']);

export const DATA_SOURCE_STATUSES = Object.freeze(['READY', 'SCANNING', 'ERROR', 'DISCONNECTED']);

export const SUPPORTED_DOCUMENT_EXTENSIONS = Object.freeze([
  '.pdf',
  '.docx',
  '.xlsx',
  '.csv',
  '.txt',
  '.json',
]);

export const SUPPORTED_DOCUMENT_MIME_TYPES = Object.freeze({
  '.pdf': ['application/pdf'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
  ],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
  ],
  '.csv': ['text/csv', 'application/csv', 'text/plain', 'application/vnd.ms-excel'],
  '.txt': ['text/plain'],
  '.json': ['application/json', 'text/json', 'text/plain'],
});

export const MEMBERSHIP_STATUSES = Object.freeze(['ACTIVE', 'SUSPENDED']);

export const INVITATION_STATUSES = Object.freeze(['PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED']);

export const AUDIT_ACTIONS = Object.freeze({
  USER_REGISTERED: 'USER_REGISTERED',
  USER_LOGIN: 'USER_LOGIN',
  USER_LOGIN_FAILED: 'USER_LOGIN_FAILED',
  TOKEN_REFRESHED: 'TOKEN_REFRESHED',
  TOKEN_REUSE_DETECTED: 'TOKEN_REUSE_DETECTED',
  USER_LOGOUT: 'USER_LOGOUT',
  ORG_CREATED: 'ORG_CREATED',
  ORG_UPDATED: 'ORG_UPDATED',
  ORG_SWITCHED: 'ORG_SWITCHED',
  MEMBER_INVITED: 'MEMBER_INVITED',
  INVITATION_ACCEPTED: 'INVITATION_ACCEPTED',
  INVITATION_REVOKED: 'INVITATION_REVOKED',
  MEMBER_ROLE_UPDATED: 'MEMBER_ROLE_UPDATED',
  MEMBER_REMOVED: 'MEMBER_REMOVED',
  SOURCE_UPLOADED: 'SOURCE_UPLOADED',
  SOURCE_DELETED: 'SOURCE_DELETED',
  GITHUB_CONNECTED: 'GITHUB_CONNECTED',
  GITHUB_DISCONNECTED: 'GITHUB_DISCONNECTED',
  GITHUB_REPO_ADDED: 'GITHUB_REPO_ADDED',
  GITHUB_WEBHOOK_RECEIVED: 'GITHUB_WEBHOOK_RECEIVED',
  SCAN_STARTED: 'SCAN_STARTED',
  SCAN_COMPLETED: 'SCAN_COMPLETED',
  SCAN_FAILED: 'SCAN_FAILED',
  SCAN_CANCELLED: 'SCAN_CANCELLED',
  SCAN_RETRIED: 'SCAN_RETRIED',
  FINDING_STATUS_UPDATED: 'FINDING_STATUS_UPDATED',
  FINDING_ASSIGNED: 'FINDING_ASSIGNED',
  FINDING_MARKED_FALSE_POSITIVE: 'FINDING_MARKED_FALSE_POSITIVE',
  INCIDENT_CREATED: 'INCIDENT_CREATED',
  INCIDENT_UPDATED: 'INCIDENT_UPDATED',
  INCIDENT_NOTE_ADDED: 'INCIDENT_NOTE_ADDED',
  INCIDENT_RESOLVED: 'INCIDENT_RESOLVED',
  INCIDENT_REOPENED: 'INCIDENT_REOPENED',
  RBAC_DENIED: 'RBAC_DENIED',
});

export const PASSWORD_POLICY = Object.freeze({
  MIN_LENGTH: 12,
  MAX_LENGTH: 128,
});

export const SCAN_QUEUE_NAME = 'dataleak-scans';
export const SCAN_EVENTS_CHANNEL = 'dataleak:scan-events';

export const NOTIFICATION_TYPES = Object.freeze([
  'SCAN_STARTED',
  'SCAN_COMPLETED',
  'SCAN_FAILED',
  'CRITICAL_FINDINGS_DETECTED',
  'INCIDENT_ASSIGNED',
  'INCIDENT_UPDATED',
  'REMEDIATION_COMPLETED',
]);

export const NOTIFICATION_SEVERITIES = Object.freeze(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']);
