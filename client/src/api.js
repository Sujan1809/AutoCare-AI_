const TOKEN_KEY = 'autocare_session_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  login: (email, password) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name, email, password) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  demoLogin: () =>
    apiRequest('/auth/demo', {
      method: 'POST',
    }),
  me: () => apiRequest('/auth/me'),
  getDashboard: () => apiRequest('/dashboard'),
  submitSensorReading: (payload) =>
    apiRequest('/sensors', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resolveAlert: (id) =>
    apiRequest(`/alerts/${id}/resolve`, {
      method: 'PATCH',
    }),
  addServiceRecord: (payload) =>
    apiRequest('/services', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteServiceRecord: (id) =>
    apiRequest(`/services/${id}`, {
      method: 'DELETE',
    }),
  askAssistant: (message, history) =>
    apiRequest('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),
};
