// Унифицированный HTTP-клиент для взаимодействия React SPA с REST API сервера
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'electromarket_jwt_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, { method = 'GET', body, params, signal } = {}) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  if (params && typeof params === 'object') {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '' && value !== 'all') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const headers = { Accept: 'application/json' };
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url.toString(), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || `Ошибка HTTP ${response.status}`);
    error.status = response.status;
    error.details = payload.details || [];
    throw error;
  }

  return payload;
}

// Сгруппированные методы REST API по функциональным модулям
export const authApi = {
  register: (data) => apiRequest('/api/auth/register', { method: 'POST', body: data }),
  login: (data) => apiRequest('/api/auth/login', { method: 'POST', body: data }),
  me: () => apiRequest('/api/auth/me'),
  updateProfile: (data) => apiRequest('/api/auth/profile', { method: 'PATCH', body: data })
};

export const productsApi = {
  list: (params, signal) => apiRequest('/api/products', { params, signal }),
  meta: () => apiRequest('/api/products/meta'),
  stats: () => apiRequest('/api/products/stats/categories'),
  compareByIds: (ids) => apiRequest('/api/products/compare', { params: { ids: ids.join(',') } }),
  getById: (id) => apiRequest(`/api/products/${id}`),
  create: (data) => apiRequest('/api/products', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/api/products/${id}`, { method: 'PUT', body: data }),
  remove: (id) => apiRequest(`/api/products/${id}`, { method: 'DELETE' }),
  adjustStock: (id, data) => apiRequest(`/api/products/${id}/stock`, { method: 'PATCH', body: data }),
  addReview: (id, data) => apiRequest(`/api/products/${id}/reviews`, { method: 'POST', body: data }),
  voteReview: (id, reviewId) =>
    apiRequest(`/api/products/${id}/reviews/${reviewId}`, { method: 'PATCH', body: { incrementHelpful: 1 } }),
  deleteReview: (id, reviewId) =>
    apiRequest(`/api/products/${id}/reviews/${reviewId}`, { method: 'DELETE' })
};

export const adminApi = {
  users: () => apiRequest('/api/admin/users'),
  updateRole: (id, role) => apiRequest(`/api/admin/users/${id}/role`, { method: 'PATCH', body: { role } })
};

export const comparisonsApi = {
  list: () => apiRequest('/api/comparisons'),
  getById: (id) => apiRequest(`/api/comparisons/${id}`),
  create: (data) => apiRequest('/api/comparisons', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/api/comparisons/${id}`, { method: 'PUT', body: data }),
  remove: (id) => apiRequest(`/api/comparisons/${id}`, { method: 'DELETE' })
};

export const ordersApi = {
  list: (params) => apiRequest('/api/orders', { params }),
  getById: (id) => apiRequest(`/api/orders/${id}`),
  create: (data) => apiRequest('/api/orders', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/api/orders/${id}`, { method: 'PUT', body: data }),
  remove: (id) => apiRequest(`/api/orders/${id}`, { method: 'DELETE' })
};

export const systemApi = {
  health: () => apiRequest('/health'),
  logs: (limit = 40) => apiRequest('/api/logs', { params: { limit } })
};
