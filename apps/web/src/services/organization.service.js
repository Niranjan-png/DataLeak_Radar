import { apiRequest } from './api.js';

export function listOrganizations() {
  return apiRequest('/organizations');
}

export function createOrganization(payload) {
  return apiRequest('/organizations', {
    method: 'POST',
    body: payload,
  });
}

export function getOrganizationDetails(organizationId) {
  return apiRequest(`/organizations/${organizationId}`);
}

export function updateOrganizationDetails(organizationId, payload) {
  return apiRequest(`/organizations/${organizationId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function listOrganizationMembers(organizationId) {
  return apiRequest(`/organizations/${organizationId}/members`);
}

export function updateOrganizationMemberRole(organizationId, memberId, role) {
  return apiRequest(`/organizations/${organizationId}/members/${memberId}`, {
    method: 'PATCH',
    body: { role },
  });
}

export function removeOrganizationMember(organizationId, memberId) {
  return apiRequest(`/organizations/${organizationId}/members/${memberId}`, {
    method: 'DELETE',
  });
}

export function listOrganizationInvitations(organizationId) {
  return apiRequest(`/organizations/${organizationId}/invitations`);
}

export function createOrganizationInvitation(organizationId, payload) {
  return apiRequest(`/organizations/${organizationId}/invitations`, {
    method: 'POST',
    body: payload,
  });
}

export function revokeOrganizationInvitation(organizationId, invitationId) {
  return apiRequest(`/organizations/${organizationId}/invitations/${invitationId}`, {
    method: 'DELETE',
  });
}

export function acceptOrganizationInvitation(token) {
  return apiRequest('/organizations/invitations/accept', {
    method: 'POST',
    body: { token },
  });
}
