import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { AuditLogModel, InvitationModel, UserModel } from '../../models/index.js';
import { CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../../utils/cookies.js';
import { clearTestMongo, startTestMongo, stopTestMongo } from '../helpers/mongo.js';

function extractCookieValue(setCookieHeaders, cookieName) {
  if (!setCookieHeaders) {
    return null;
  }
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';');
    if (!pair) continue;
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const name = pair.slice(0, eqIndex).trim();
    if (name === cookieName) {
      return decodeURIComponent(pair.slice(eqIndex + 1));
    }
  }
  return null;
}

describe('Phase 1 API: Auth, Multi-Tenancy, RBAC & Security Controls', () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestMongo();
  });

  beforeEach(async () => {
    await clearTestMongo();
  });

  afterAll(async () => {
    await stopTestMongo();
  });

  it('returns health check with security headers and request ID', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('dataleak-radar-api');
    expect(res.body.data.dependencies.mongodb.status).toBe('up');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(typeof res.headers['x-request-id']).toBe('string');
  });

  it('registers user with initial organization, hashes password with bcrypt, and writes audit logs', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@acme-sec.example',
      password: 'StrongPassword#2026',
      organizationName: 'Acme Security',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.email).toBe('alice@acme-sec.example');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.organizations).toHaveLength(1);
    expect(res.body.data.organizations[0].role).toBe('ADMIN');

    const setCookies = res.headers['set-cookie'];
    expect(extractCookieValue(setCookies, REFRESH_COOKIE_NAME)).toBeTruthy();
    expect(extractCookieValue(setCookies, CSRF_COOKIE_NAME)).toBeTruthy();

    const dbUser = await UserModel.findOne({ email: 'alice@acme-sec.example' }).select(
      '+passwordHash',
    );
    expect(dbUser).not.toBeNull();
    expect(dbUser.passwordHash.startsWith('$2')).toBe(true);

    const audits = await AuditLogModel.find({}).lean();
    expect(audits.map((a) => a.action)).toEqual(
      expect.arrayContaining(['USER_REGISTERED', 'ORG_CREATED']),
    );
  });

  it('rejects weak passwords, duplicate registrations, and bad credentials', async () => {
    const weakRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Bob Weak',
      email: 'bob@example.com',
      password: 'weak',
    });
    expect(weakRes.status).toBe(400);
    expect(weakRes.body.error.code).toBe('VALIDATION_ERROR');

    await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'StrongPassword#2026',
    });

    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Clone',
      email: 'ALICE@example.com',
      password: 'StrongPassword#2026',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONFLICT');

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword#2026',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('UNAUTHORIZED');
  });

  it('enforces CSRF on cookie refresh, rotates refresh tokens, and revokes on token reuse', async () => {
    const registerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Session Owner',
      email: 'session@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Session Org',
    });

    const initialCookies = registerRes.headers['set-cookie'];
    const initialRefresh = extractCookieValue(initialCookies, REFRESH_COOKIE_NAME);
    const initialCsrf = extractCookieValue(initialCookies, CSRF_COOKIE_NAME);

    const noCsrfRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set(
        'Cookie',
        `${REFRESH_COOKIE_NAME}=${initialRefresh}; ${CSRF_COOKIE_NAME}=${initialCsrf}`,
      );
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.body.error.code).toBe('CSRF_VALIDATION_FAILED');

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${initialRefresh}; ${CSRF_COOKIE_NAME}=${initialCsrf}`)
      .set('X-CSRF-Token', initialCsrf);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const rotatedCookies = refreshRes.headers['set-cookie'];
    const rotatedRefresh = extractCookieValue(rotatedCookies, REFRESH_COOKIE_NAME);
    const rotatedCsrf = extractCookieValue(rotatedCookies, CSRF_COOKIE_NAME);
    expect(rotatedRefresh).not.toBe(initialRefresh);

    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${initialRefresh}; ${CSRF_COOKIE_NAME}=${rotatedCsrf}`)
      .set('X-CSRF-Token', rotatedCsrf);
    expect(replayRes.status).toBe(401);

    const postRevokeRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${rotatedRefresh}; ${CSRF_COOKIE_NAME}=${rotatedCsrf}`)
      .set('X-CSRF-Token', rotatedCsrf);
    expect(postRevokeRes.status).toBe(401);

    const reuseAudit = await AuditLogModel.findOne({ action: 'TOKEN_REUSE_DETECTED' }).lean();
    expect(reuseAudit).not.toBeNull();
  });

  it('revokes session immediately on logout so existing access tokens stop working', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Logout Tester',
      email: 'logout@example.com',
      password: 'StrongPassword#2026',
    });

    const accessToken = reg.body.data.accessToken;
    const cookies = reg.headers['set-cookie'];
    const refresh = extractCookieValue(cookies, REFRESH_COOKIE_NAME);
    const csrf = extractCookieValue(cookies, CSRF_COOKIE_NAME);

    const meBefore = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meBefore.status).toBe(200);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${refresh}; ${CSRF_COOKIE_NAME}=${csrf}`)
      .set('X-CSRF-Token', csrf);
    expect(logoutRes.status).toBe(200);

    const meAfter = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meAfter.status).toBe(401);
  });

  it('enforces multi-tenant isolation, invitation workflow, and RBAC across all 4 roles', async () => {
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgA Admin',
      email: 'admin-a@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Org Alpha',
    });
    const adminAToken = adminReg.body.data.accessToken;
    const orgAId = adminReg.body.data.activeOrganizationId;

    const otherReg = await request(app).post('/api/v1/auth/register').send({
      name: 'OrgB Admin',
      email: 'admin-b@example.com',
      password: 'StrongPassword#2026',
      organizationName: 'Org Beta',
    });
    const adminBToken = otherReg.body.data.accessToken;
    const orgBId = otherReg.body.data.activeOrganizationId;

    const crossGet = await request(app)
      .get(`/api/v1/organizations/${orgBId}`)
      .set('Authorization', `Bearer ${adminAToken}`);
    expect(crossGet.status).toBe(403);

    const crossMembers = await request(app)
      .get(`/api/v1/organizations/${orgBId}/members`)
      .set('Authorization', `Bearer ${adminAToken}`);
    expect(crossMembers.status).toBe(403);

    const analystReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Analyst User',
      email: 'analyst@example.com',
      password: 'StrongPassword#2026',
    });
    const developerReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Developer User',
      email: 'dev@example.com',
      password: 'StrongPassword#2026',
    });
    const viewerReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Viewer User',
      email: 'viewer@example.com',
      password: 'StrongPassword#2026',
    });

    const inviteAnalyst = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ email: 'analyst@example.com', role: 'ANALYST' });
    expect(inviteAnalyst.status).toBe(201);
    const analystInviteToken = inviteAnalyst.body.data.invitationToken;

    const storedInvite = await InvitationModel.findById(
      inviteAnalyst.body.data.invitation.id,
    ).select('+tokenHash');
    expect(storedInvite.tokenHash).not.toBe(analystInviteToken);

    const hijackAttempt = await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${adminBToken}`)
      .send({ token: analystInviteToken });
    expect(hijackAttempt.status).toBe(403);

    const acceptAnalyst = await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${analystReg.body.data.accessToken}`)
      .send({ token: analystInviteToken });
    expect(acceptAnalyst.status).toBe(200);

    const inviteDev = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ email: 'dev@example.com', role: 'DEVELOPER' });
    await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${developerReg.body.data.accessToken}`)
      .send({ token: inviteDev.body.data.invitationToken });

    const inviteViewer = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ email: 'viewer@example.com', role: 'VIEWER' });
    await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${viewerReg.body.data.accessToken}`)
      .send({ token: inviteViewer.body.data.invitationToken });

    const analystMembers = await request(app)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set('Authorization', `Bearer ${analystReg.body.data.accessToken}`);
    expect(analystMembers.status).toBe(200);

    const analystUpdateOrg = await request(app)
      .patch(`/api/v1/organizations/${orgAId}`)
      .set('Authorization', `Bearer ${analystReg.body.data.accessToken}`)
      .send({ name: 'Hijacked Name' });
    expect(analystUpdateOrg.status).toBe(403);

    const devReadOrg = await request(app)
      .get(`/api/v1/organizations/${orgAId}`)
      .set('Authorization', `Bearer ${developerReg.body.data.accessToken}`);
    expect(devReadOrg.status).toBe(200);

    const viewerReadMembers = await request(app)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set('Authorization', `Bearer ${viewerReg.body.data.accessToken}`);
    expect(viewerReadMembers.status).toBe(403);

    const membersList = analystMembers.body.data.members;
    const adminMember = membersList.find((m) => m.role === 'ADMIN');
    const devMember = membersList.find((m) => m.role === 'DEVELOPER');

    const demoteLastAdmin = await request(app)
      .patch(`/api/v1/organizations/${orgAId}/members/${adminMember.id}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ role: 'VIEWER' });
    expect(demoteLastAdmin.status).toBe(400);

    const promoteDev = await request(app)
      .patch(`/api/v1/organizations/${orgAId}/members/${devMember.id}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ role: 'ANALYST' });
    expect(promoteDev.status).toBe(200);
    expect(promoteDev.body.data.member.role).toBe('ANALYST');

    const org2Res = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ name: 'Org Gamma' });
    expect(org2Res.status).toBe(201);
    const org2Id = org2Res.body.data.organization.id;

    const switchRes = await request(app)
      .post('/api/v1/auth/switch-organization')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ organizationId: org2Id });
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.data.activeOrganizationId).toBe(org2Id);

    const invalidSwitch = await request(app)
      .post('/api/v1/auth/switch-organization')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ organizationId: orgBId });
    expect(invalidSwitch.status).toBe(403);
  });

  it('sanitizes NoSQL injection attempts and enforces rate limiting', async () => {
    const strictApp = createApp({ authRateLimitMax: 2, apiRateLimitMax: 50 });

    const injectionAttempt = await request(strictApp)
      .post('/api/v1/auth/login')
      .send({
        email: { $gt: '' },
        password: 'SomePassword#2026',
      });
    expect(injectionAttempt.status).toBe(400);

    const secondAttempt = await request(strictApp).post('/api/v1/auth/login').send({
      email: 'user@example.com',
      password: 'WrongPassword#2026',
    });
    expect(secondAttempt.status).toBe(401);

    const thirdAttempt = await request(strictApp).post('/api/v1/auth/login').send({
      email: 'user@example.com',
      password: 'WrongPassword#2026',
    });
    expect(thirdAttempt.status).toBe(429);
    expect(thirdAttempt.body.error.code).toBe('RATE_LIMITED');
  });
});
