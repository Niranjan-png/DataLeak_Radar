const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export class ApiError extends Error {
  /**
   * @param {{ status: number, code: string, message: string, details?: Array<{ field: string, message: string }> }} params
   */
  constructor({ status, code, message, details = [] }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let accessTokenStore = null;
let activeOrganizationIdStore = null;
let refreshHandler = null;
let activeRefreshPromise = null;

export function configureApiAuth({ getToken, getOrgId, onRefresh }) {
  accessTokenStore = getToken;
  activeOrganizationIdStore = getOrgId;
  refreshHandler = onRefresh;
}

export function getCookieValue(name) {
  if (typeof document === 'undefined') {
    return null;
  }
  const cookies = document.cookie ? document.cookie.split(';') : [];
  for (const part of cookies) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    if (trimmed.slice(0, eqIndex) === name) {
      return decodeURIComponent(trimmed.slice(eqIndex + 1));
    }
  }
  return null;
}

export function hasCsrfSessionCookie() {
  return Boolean(getCookieValue('dlr_csrf_token'));
}

async function performSingleFlightRefresh() {
  if (!refreshHandler) {
    return null;
  }
  if (!activeRefreshPromise) {
    activeRefreshPromise = Promise.resolve(refreshHandler()).finally(() => {
      activeRefreshPromise = null;
    });
  }
  return activeRefreshPromise;
}

/**
 * Executes an authenticated or public API request against /api/v1 with CSRF and 401 refresh handling.
 * @param {string} path
 * @param {{ method?: string, body?: unknown, headers?: Record<string, string>, skipAuthRetry?: boolean, includeCsrf?: boolean, overrideToken?: string | null }} [options]
 */
export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    skipAuthRetry = false,
    includeCsrf = false,
    overrideToken,
  } = options;

  const token = overrideToken !== undefined ? overrideToken : accessTokenStore?.();
  const orgId = activeOrganizationIdStore?.();
  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }
  if (orgId) {
    requestHeaders['X-Organization-Id'] = orgId;
  }
  if (includeCsrf) {
    const csrfToken = getCookieValue('dlr_csrf_token');
    if (csrfToken) {
      requestHeaders['X-CSRF-Token'] = csrfToken;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json().catch(() => null);

  if (response.status === 401 && !skipAuthRetry && refreshHandler) {
    const newToken = await performSingleFlightRefresh();
    if (newToken) {
      return apiRequest(path, {
        ...options,
        skipAuthRetry: true,
        overrideToken: newToken,
      });
    }
  }

  if (!response.ok || !payload?.success) {
    throw new ApiError({
      status: response.status,
      code: payload?.error?.code ?? 'API_ERROR',
      message: payload?.error?.message ?? 'Request failed',
      details: payload?.error?.details ?? [],
    });
  }

  return payload.data;
}

/**
 * Uploads FormData with real byte-level progress callbacks via XMLHttpRequest.
 * @param {string} path
 * @param {FormData} formData
 * @param {{ onProgress?: (percent: number) => void }} [options]
 */
export function apiUploadWithProgress(path, formData, options = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}${path}`);
    xhr.withCredentials = true;

    const token = accessTokenStore?.();
    const orgId = activeOrganizationIdStore?.();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    if (orgId) {
      xhr.setRequestHeader('X-Organization-Id', orgId);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && options.onProgress) {
        options.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let payload = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && payload?.success) {
        resolve(payload.data);
        return;
      }

      reject(
        new ApiError({
          status: xhr.status,
          code: payload?.error?.code ?? 'UPLOAD_ERROR',
          message: payload?.error?.message ?? 'Upload failed',
          details: payload?.error?.details ?? [],
        }),
      );
    };

    xhr.onerror = () => {
      reject(
        new ApiError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Network error during file upload',
        }),
      );
    };

    xhr.send(formData);
  });
}

/**
 * Fetches live API and dependency health status from the backend.
 */
export async function fetchSystemHealth() {
  return apiRequest('/health', { skipAuthRetry: true });
}
