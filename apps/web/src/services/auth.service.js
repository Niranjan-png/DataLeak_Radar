import { apiRequest } from './api.js';

export function registerAccount(payload) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: payload,
    skipAuthRetry: true,
  });
}

export function loginAccount(payload) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuthRetry: true,
  });
}

export function refreshAuthSession() {
  return apiRequest('/auth/refresh', {
    method: 'POST',
    includeCsrf: true,
    skipAuthRetry: true,
  });
}

export function logoutAccount() {
  return apiRequest('/auth/logout', {
    method: 'POST',
    includeCsrf: true,
    skipAuthRetry: true,
  });
}

export function fetchCurrentUser() {
  return apiRequest('/auth/me');
}

export function switchActiveOrganization(organizationId) {
  return apiRequest('/auth/switch-organization', {
    method: 'POST',
    body: { organizationId },
  });
}
