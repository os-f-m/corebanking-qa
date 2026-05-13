import axios from 'axios';

const BASE_URL = (import.meta as { env: { VITE_API_URL?: string } }).env.VITE_API_URL || 'http://localhost:4000';

export const apiClient = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  timeout: 30_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Request interceptor: attach request ID ───────────────────────────────
apiClient.interceptors.request.use((config) => {
  const requestId = `fe-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  config.headers['X-Request-ID'] = requestId;
  return config;
});

// ─── Response interceptor: token refresh on 401 ───────────────────────────
let isRefreshing = false;
let failedQueue: Array<{ resolve: (value: unknown) => void; reject: (reason?: unknown) => void }> = [];

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((p) => {
    if (error) p.reject(error);
    else p.resolve(token);
  });
  failedQueue = [];
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (originalRequest.url?.includes('/auth/')) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers['Authorization'] = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('corebank_refresh');
      if (!refreshToken) {
        processQueue(error, null);
        isRefreshing = false;
        window.dispatchEvent(new Event('auth:logout'));
        return Promise.reject(error);
      }

      try {
        const response = await axios.post(`${BASE_URL}/api/v1/auth/refresh`, { refreshToken });
        const { accessToken, refreshToken: newRefresh } = response.data.data;

        localStorage.setItem('corebank_token', accessToken);
        localStorage.setItem('corebank_refresh', newRefresh);
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
        originalRequest.headers['Authorization'] = `Bearer ${accessToken}`;

        processQueue(null, accessToken);
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.clear();
        window.dispatchEvent(new Event('auth:logout'));
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ─── Typed API helpers ────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post('/auth/login', { email, password }),
  logout: (refreshToken?: string) =>
    apiClient.post('/auth/logout', { refreshToken }),
  me: () => apiClient.get('/auth/me'),
  resetPasswordRequest: (email: string) =>
    apiClient.post('/auth/password-reset-request', { email }),
};

export const customersApi = {
  list: (params?: Record<string, unknown>) => apiClient.get('/customers', { params }),
  get: (id: string) => apiClient.get(`/customers/${id}`),
  create: (data: Record<string, unknown>) => apiClient.post('/customers', data),
  update: (id: string, data: Record<string, unknown>) => apiClient.put(`/customers/${id}`, data),
  updateKyc: (id: string, data: Record<string, unknown>) => apiClient.patch(`/customers/${id}/kyc`, data),
};

export const accountsApi = {
  list: () => apiClient.get('/accounts'),
  get: (id: string) => apiClient.get(`/accounts/${id}`),
  getBalance: (id: string) => apiClient.get(`/accounts/${id}/balance`),
  create: (data: Record<string, unknown>) => apiClient.post('/accounts', data),
  close: (id: string, notes?: string) => apiClient.patch(`/accounts/${id}/close`, { notes }),
};

export const transactionsApi = {
  deposit: (data: Record<string, unknown>) => apiClient.post('/transactions/deposit', data),
  withdraw: (data: Record<string, unknown>) => apiClient.post('/transactions/withdraw', data),
  transfer: (data: Record<string, unknown>) => apiClient.post('/transactions/transfer', data),
  history: (accountId: string, params?: Record<string, unknown>) =>
    apiClient.get(`/transactions/${accountId}/history`, { params }),
};

export const loansApi = {
  list: () => apiClient.get('/loans'),
  get: (id: string) => apiClient.get(`/loans/${id}`),
  apply: (data: Record<string, unknown>) => apiClient.post('/loans/apply', data),
  approve: (id: string, data: Record<string, unknown>) => apiClient.patch(`/loans/${id}/approve`, data),
  calculateEmi: (params: Record<string, unknown>) => apiClient.get('/loans/calculate-emi', { params }),
};

export const notificationsApi = {
  list: (params?: Record<string, unknown>) => apiClient.get('/notifications', { params }),
  markRead: (id: string) => apiClient.patch(`/notifications/${id}/read`),
  markAllRead: () => apiClient.patch('/notifications/read-all'),
};

export const auditApi = {
  logs: (params?: Record<string, unknown>) => apiClient.get('/audit/logs', { params }),
};

export const healthApi = {
  check: () => apiClient.get('/health'),
  metrics: () => apiClient.get('/health/metrics'),
};
