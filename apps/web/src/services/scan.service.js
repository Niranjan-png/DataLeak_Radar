import { apiRequest } from './api.js';

export function listScans(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.status && params.status !== 'ALL') searchParams.set('status', params.status);
  if (params.sourceId) searchParams.set('sourceId', params.sourceId);

  const qs = searchParams.toString();
  return apiRequest(`/scans${qs ? `?${qs}` : ''}`);
}

export function startScan(sourceIds) {
  return apiRequest('/scans', {
    method: 'POST',
    body: { sourceIds },
  });
}

export function getScanDetails(scanId) {
  return apiRequest(`/scans/${scanId}`);
}

export function cancelScan(scanId) {
  return apiRequest(`/scans/${scanId}/cancel`, { method: 'POST' });
}

export function retryScan(scanId) {
  return apiRequest(`/scans/${scanId}/retry`, { method: 'POST' });
}
