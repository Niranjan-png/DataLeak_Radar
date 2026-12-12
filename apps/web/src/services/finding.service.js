import { apiRequest } from './api.js';

export function listFindings(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.category && params.category !== 'ALL') searchParams.set('category', params.category);
  if (params.severity && params.severity !== 'ALL') searchParams.set('severity', params.severity);
  if (params.status && params.status !== 'ALL') searchParams.set('status', params.status);
  if (params.exposureClassification && params.exposureClassification !== 'ALL') {
    searchParams.set('exposureClassification', params.exposureClassification);
  }
  if (params.sourceId) searchParams.set('sourceId', params.sourceId);
  if (params.scanId) searchParams.set('scanId', params.scanId);
  if (params.search) searchParams.set('search', params.search);
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);

  const qs = searchParams.toString();
  return apiRequest(`/findings${qs ? `?${qs}` : ''}`);
}

export function getFindingsSummary() {
  return apiRequest('/findings/summary');
}

export function getFindingById(findingId) {
  return apiRequest(`/findings/${findingId}`);
}

export function updateFindingStatus(findingId, payload) {
  return apiRequest(`/findings/${findingId}/status`, {
    method: 'PATCH',
    body: payload,
  });
}

export function markFindingFalsePositive(findingId, reason) {
  return apiRequest(`/findings/${findingId}/false-positive`, {
    method: 'POST',
    body: { reason },
  });
}
