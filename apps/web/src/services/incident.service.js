import { apiRequest } from './api.js';

export function listIncidents(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.status && params.status !== 'ALL') searchParams.set('status', params.status);
  if (params.severity && params.severity !== 'ALL') searchParams.set('severity', params.severity);
  if (params.search) searchParams.set('search', params.search);

  const qs = searchParams.toString();
  return apiRequest(`/incidents${qs ? `?${qs}` : ''}`);
}

export function createIncident(payload) {
  return apiRequest('/incidents', {
    method: 'POST',
    body: payload,
  });
}

export function getIncidentById(incidentId) {
  return apiRequest(`/incidents/${incidentId}`);
}

export function updateIncident(incidentId, payload) {
  return apiRequest(`/incidents/${incidentId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function addIncidentNote(incidentId, payload) {
  return apiRequest(`/incidents/${incidentId}/notes`, {
    method: 'POST',
    body: payload,
  });
}
