import { apiRequest, apiUploadWithProgress } from './api.js';

export function listDataSources(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.type && params.type !== 'ALL') searchParams.set('type', params.type);
  if (params.status && params.status !== 'ALL') searchParams.set('status', params.status);
  if (params.search) searchParams.set('search', params.search);

  const qs = searchParams.toString();
  return apiRequest(`/sources${qs ? `?${qs}` : ''}`);
}

export function uploadDocumentSource({ file, name, onProgress }) {
  const formData = new FormData();
  formData.append('file', file);
  if (name && name.trim()) {
    formData.append('name', name.trim());
  }
  return apiUploadWithProgress('/sources/upload', formData, { onProgress });
}

export function deleteDataSource(sourceId) {
  return apiRequest(`/sources/${sourceId}`, { method: 'DELETE' });
}

export function getSourceScanHistory(sourceId) {
  return apiRequest(`/sources/${sourceId}/scans`);
}

export function getGitHubStatus() {
  return apiRequest('/sources/github/status');
}

export function connectGitHub(redirectPath = '/sources') {
  return apiRequest('/sources/github/connect', {
    method: 'POST',
    body: { redirectPath },
  });
}

export function listGitHubRepositories(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.perPage) searchParams.set('perPage', String(params.perPage));
  if (params.search) searchParams.set('search', params.search);
  const qs = searchParams.toString();
  return apiRequest(`/sources/github/repositories${qs ? `?${qs}` : ''}`);
}

export function selectGitHubRepositories(repositories) {
  return apiRequest('/sources/github/repositories', {
    method: 'POST',
    body: { repositories },
  });
}

export function disconnectGitHub() {
  return apiRequest('/sources/github/disconnect', {
    method: 'DELETE',
  });
}
