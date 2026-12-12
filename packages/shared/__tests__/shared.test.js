import { describe, expect, it } from 'vitest';
import {
  ORG_ROLES,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  createOrganizationSchema,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  loginSchema,
  passwordSchema,
  registerSchema,
  toSlug,
} from '../index.js';

describe('@dataleak/shared RBAC matrix', () => {
  it('grants ADMIN every defined permission', () => {
    const allPermissions = Object.values(PERMISSIONS);
    expect(hasAllPermissions('ADMIN', allPermissions)).toBe(true);
    expect(ROLE_PERMISSIONS.ADMIN).toHaveLength(allPermissions.length);
  });

  it('restricts VIEWER to read-only capabilities', () => {
    expect(hasPermission('VIEWER', PERMISSIONS.FINDINGS_READ)).toBe(true);
    expect(hasPermission('VIEWER', PERMISSIONS.ANALYTICS_READ)).toBe(true);
    expect(hasPermission('VIEWER', PERMISSIONS.SCANS_START)).toBe(false);
    expect(hasPermission('VIEWER', PERMISSIONS.INCIDENTS_CREATE)).toBe(false);
    expect(hasPermission('VIEWER', PERMISSIONS.ORG_MEMBERS_MANAGE)).toBe(false);
  });

  it('allows DEVELOPER assigned findings and remediation only', () => {
    expect(hasPermission('DEVELOPER', PERMISSIONS.FINDINGS_READ_ASSIGNED)).toBe(true);
    expect(hasPermission('DEVELOPER', PERMISSIONS.FINDINGS_REMEDIATE)).toBe(true);
    expect(hasPermission('DEVELOPER', PERMISSIONS.FINDINGS_READ)).toBe(false);
    expect(hasPermission('DEVELOPER', PERMISSIONS.FINDINGS_TRIAGE)).toBe(false);
    expect(hasPermission('DEVELOPER', PERMISSIONS.INCIDENTS_CREATE)).toBe(false);
  });

  it('allows ANALYST investigation, incidents, and remediation but not org admin', () => {
    expect(
      hasAllPermissions('ANALYST', [
        PERMISSIONS.FINDINGS_TRIAGE,
        PERMISSIONS.INCIDENTS_CREATE,
        PERMISSIONS.INCIDENTS_MANAGE,
        PERMISSIONS.FINDINGS_REMEDIATE,
      ]),
    ).toBe(true);
    expect(
      hasAnyPermission('ANALYST', [
        PERMISSIONS.ORG_MEMBERS_MANAGE,
        PERMISSIONS.SETTINGS_MANAGE,
        PERMISSIONS.ORG_DELETE,
      ]),
    ).toBe(false);
  });

  it('defines permissions for all four expected roles', () => {
    expect(ORG_ROLES).toEqual(['ADMIN', 'ANALYST', 'DEVELOPER', 'VIEWER']);
  });
});

describe('@dataleak/shared validation schemas', () => {
  it('enforces strong password complexity rules', () => {
    expect(passwordSchema.safeParse('StrongPass#2026').success).toBe(true);
    expect(passwordSchema.safeParse('short1!A').success).toBe(false);
    expect(passwordSchema.safeParse('nouppercase123!').success).toBe(false);
    expect(passwordSchema.safeParse('NOLOWERCASE123!').success).toBe(false);
    expect(passwordSchema.safeParse('NoDigitsHere!!!').success).toBe(false);
    expect(passwordSchema.safeParse('NoSpecialChar123').success).toBe(false);
    expect(passwordSchema.safeParse(' LeadSpace123!A').success).toBe(false);
  });

  it('normalizes email addresses in register and login payloads', () => {
    const reg = registerSchema.parse({
      name: '  Alice Security  ',
      email: '  Alice.Security@Example.COM ',
      password: 'ValidPassword!2026',
      organizationName: '  Acme Corp  ',
    });
    expect(reg.email).toBe('alice.security@example.com');
    expect(reg.name).toBe('Alice Security');
    expect(reg.organizationName).toBe('Acme Corp');

    const login = loginSchema.parse({
      email: 'USER@EXAMPLE.COM',
      password: 'any-non-empty-password',
    });
    expect(login.email).toBe('user@example.com');
  });

  it('validates organization slug rules and generates clean slugs', () => {
    expect(toSlug('  Acme Security & Cloud Inc. ')).toBe('acme-security-cloud-inc');
    expect(
      createOrganizationSchema.safeParse({
        name: 'Acme Sec',
        slug: 'acme-sec-01',
      }).success,
    ).toBe(true);
    expect(
      createOrganizationSchema.safeParse({
        name: 'Acme Sec',
        slug: 'Invalid_Slug!',
      }).success,
    ).toBe(false);
  });
});
