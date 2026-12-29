const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8009/api/v1';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getApiBaseUrl() {
  return (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

export class ApiError extends Error {
  constructor({ message, statusCode = 0, error = 'api_error', path = '', details = null }) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.error = error;
    this.path = path;
    this.details = details;
  }
}

export async function apiRequest(
  path,
  { method = 'GET', body, token, requireAuth = true, headers = {}, signal } = {}
) {
  if (requireAuth && !token) {
    throw new ApiError({
      message: 'Authentication required. Please sign in to continue.',
      statusCode: 401,
      error: 'authentication_required',
      path,
    });
  }

  let response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal,
    });
  } catch (networkError) {
    if (networkError?.name === 'AbortError') {
      throw networkError;
    }
    throw new ApiError({
      message:
        networkError?.message ||
        'Unable to reach the CreditSetu backend API. Check your network connection.',
      statusCode: 0,
      error: 'network_error',
      path,
    });
  }

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      // Non-JSON error body
    }

    const apiError = new ApiError({
      message:
        payload?.message ||
        payload?.detail ||
        `Request failed with status ${response.status}`,
      statusCode: payload?.status_code ?? response.status,
      error: payload?.error || 'http_error',
      path: payload?.path || path,
      details: payload?.details ?? null,
    });

    if (response.status === 401 && requireAuth && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler(apiError);
    }

    throw apiError;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export async function checkBackendHealth(signal) {
  return apiRequest('/health', { method: 'GET', requireAuth: false, signal });
}

export const authApi = {
  me: (token, signal) => apiRequest('/auth/me', { method: 'GET', token, signal }),
};

export const businessApi = {
  create: (payload, token) => apiRequest('/businesses', { method: 'POST', body: payload, token }),
  list: (token, signal) => apiRequest('/businesses', { method: 'GET', token, signal }),
  getMe: (token, signal) => apiRequest('/businesses/me', { method: 'GET', token, signal }),
  getById: (businessId, token, signal) =>
    apiRequest(`/businesses/${encodeURIComponent(businessId)}`, { method: 'GET', token, signal }),
  update: (businessId, payload, token) =>
    apiRequest(`/businesses/${encodeURIComponent(businessId)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),
};

export const financialApi = {
  create: (payload, token) =>
    apiRequest('/financial-records', { method: 'POST', body: payload, token }),
  list: (token, businessId, signal) => {
    const query = businessId ? `?business_id=${encodeURIComponent(businessId)}` : '';
    return apiRequest(`/financial-records${query}`, { method: 'GET', token, signal });
  },
  getById: (recordId, token, signal) =>
    apiRequest(`/financial-records/${encodeURIComponent(recordId)}`, {
      method: 'GET',
      token,
      signal,
    }),
  update: (recordId, payload, token) =>
    apiRequest(`/financial-records/${encodeURIComponent(recordId)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),
};

export const consentApi = {
  create: (payload, token) => apiRequest('/consents', { method: 'POST', body: payload, token }),
  list: (token, signal) => apiRequest('/consents', { method: 'GET', token, signal }),
  history: (token, signal) => apiRequest('/consents/history', { method: 'GET', token, signal }),
  withdraw: (consentId, payload, token) =>
    apiRequest(`/consents/${encodeURIComponent(consentId)}/withdraw`, {
      method: 'POST',
      body: payload || {},
      token,
    }),
};

export const auditApi = {
  list: (token, signal) => apiRequest('/audit-logs', { method: 'GET', token, signal }),
};
