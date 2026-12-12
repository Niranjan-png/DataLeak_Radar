export const ORG_ROLES = Object.freeze(['ADMIN', 'ANALYST', 'DEVELOPER', 'VIEWER']);

export const PERMISSIONS = Object.freeze({
  ORG_READ: 'org:read',
  ORG_UPDATE: 'org:update',
  ORG_DELETE: 'org:delete',
  ORG_MEMBERS_READ: 'org:members:read',
  ORG_MEMBERS_MANAGE: 'org:members:manage',
  ORG_INVITATIONS_READ: 'org:invitations:read',
  ORG_INVITATIONS_MANAGE: 'org:invitations:manage',
  SOURCES_READ: 'sources:read',
  SOURCES_WRITE: 'sources:write',
  SOURCES_DELETE: 'sources:delete',
  SCANS_READ: 'scans:read',
  SCANS_START: 'scans:start',
  SCANS_CANCEL: 'scans:cancel',
  FINDINGS_READ: 'findings:read',
  FINDINGS_READ_ASSIGNED: 'findings:read_assigned',
  FINDINGS_TRIAGE: 'findings:triage',
  FINDINGS_ASSIGN: 'findings:assign',
  FINDINGS_REMEDIATE: 'findings:remediate',
  INCIDENTS_READ: 'incidents:read',
  INCIDENTS_CREATE: 'incidents:create',
  INCIDENTS_MANAGE: 'incidents:manage',
  ANALYTICS_READ: 'analytics:read',
  AUDIT_READ: 'audit:read',
  NOTIFICATIONS_READ: 'notifications:read',
  SETTINGS_MANAGE: 'settings:manage',
});

export const ROLE_PERMISSIONS = Object.freeze({
  ADMIN: Object.freeze(Object.values(PERMISSIONS)),
  ANALYST: Object.freeze([
    PERMISSIONS.ORG_READ,
    PERMISSIONS.ORG_MEMBERS_READ,
    PERMISSIONS.SOURCES_READ,
    PERMISSIONS.SOURCES_WRITE,
    PERMISSIONS.SCANS_READ,
    PERMISSIONS.SCANS_START,
    PERMISSIONS.SCANS_CANCEL,
    PERMISSIONS.FINDINGS_READ,
    PERMISSIONS.FINDINGS_TRIAGE,
    PERMISSIONS.FINDINGS_ASSIGN,
    PERMISSIONS.FINDINGS_REMEDIATE,
    PERMISSIONS.INCIDENTS_READ,
    PERMISSIONS.INCIDENTS_CREATE,
    PERMISSIONS.INCIDENTS_MANAGE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.NOTIFICATIONS_READ,
  ]),
  DEVELOPER: Object.freeze([
    PERMISSIONS.ORG_READ,
    PERMISSIONS.SOURCES_READ,
    PERMISSIONS.SCANS_READ,
    PERMISSIONS.FINDINGS_READ_ASSIGNED,
    PERMISSIONS.FINDINGS_REMEDIATE,
    PERMISSIONS.INCIDENTS_READ,
    PERMISSIONS.NOTIFICATIONS_READ,
  ]),
  VIEWER: Object.freeze([
    PERMISSIONS.ORG_READ,
    PERMISSIONS.SOURCES_READ,
    PERMISSIONS.SCANS_READ,
    PERMISSIONS.FINDINGS_READ,
    PERMISSIONS.INCIDENTS_READ,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.NOTIFICATIONS_READ,
  ]),
});

/**
 * Checks whether a role includes a given permission.
 * @param {string} role
 * @param {string} permission
 * @returns {boolean}
 */
export function hasPermission(role, permission) {
  const granted = ROLE_PERMISSIONS[role];
  return Array.isArray(granted) ? granted.includes(permission) : false;
}

/**
 * Checks whether a role includes at least one of the specified permissions.
 * @param {string} role
 * @param {string[]} permissions
 * @returns {boolean}
 */
export function hasAnyPermission(role, permissions) {
  return permissions.some((permission) => hasPermission(role, permission));
}

/**
 * Checks whether a role includes every specified permission.
 * @param {string} role
 * @param {string[]} permissions
 * @returns {boolean}
 */
export function hasAllPermissions(role, permissions) {
  return permissions.every((permission) => hasPermission(role, permission));
}
