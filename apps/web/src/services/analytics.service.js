import { apiRequest } from './api.js';

export function getAnalyticsOverview() {
  return apiRequest('/analytics/overview');
}

export function getAnalyticsTrends(days = 14) {
  return apiRequest(`/analytics/trends?days=${encodeURIComponent(String(days))}`);
}

export function getAnalyticsCategories() {
  return apiRequest('/analytics/categories');
}

export function getAnalyticsSeverity() {
  return apiRequest('/analytics/severity');
}

export function listAuditLogs(params = {}) {
  const sp = new URLSearchParams();
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  if (params.action && params.action !== 'ALL') sp.set('action', params.action);
  if (params.outcome && params.outcome !== 'ALL') sp.set('outcome', params.outcome);
  if (params.targetType) sp.set('targetType', params.targetType);
  if (params.search) sp.set('search', params.search);
  const qs = sp.toString();
  return apiRequest(`/audit-logs${qs ? `?${qs}` : ''}`);
}

export function listNotifications(params = {}) {
  const sp = new URLSearchParams();
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  if (params.unreadOnly) sp.set('unreadOnly', 'true');
  const qs = sp.toString();
  return apiRequest(`/notifications${qs ? `?${qs}` : ''}`);
}

export function markNotificationRead(notificationId) {
  return apiRequest(`/notifications/${notificationId}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead() {
  return apiRequest('/notifications/read-all', { method: 'PATCH' });
}
