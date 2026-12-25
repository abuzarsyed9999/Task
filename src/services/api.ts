import axios from 'axios';
import { store } from '../store';
import { logout, setToken } from '../store/slices/authSlice';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach token (and skip Spring proxy requests in offline preview mode, except /ai/* and /health)
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    const reqUrl = config.url || '';
    const isServerSideAiOrHealth =
      reqUrl.startsWith('/ai/') ||
      reqUrl.startsWith('ai/') ||
      reqUrl === '/health' ||
      reqUrl === 'health';

    if (token?.startsWith('mock_access_token_') && !isServerSideAiOrHealth) {
      config.adapter = () =>
        Promise.reject({
          config,
          isAxiosError: true,
          message: 'Offline preview mode',
          response: {
            status: 503,
            statusText: 'Service Unavailable',
            data: { message: 'Offline preview mode' },
            headers: {},
            config,
          },
        });
    } else if (token && !token.startsWith('mock_access_token_')) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });

  failedQueue = [];
};

// Response interceptor: handle 401s and token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Check if the error is 401 and not already retried
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (originalRequest.url?.includes('/auth/login') || originalRequest.url?.includes('/auth/refresh')) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        store.dispatch(logout());
        isRefreshing = false;
        return Promise.reject(error);
      }

      try {
        const response = await axios.post('/api/auth/refresh', {
          token: refreshToken,
        });

        const { accessToken, refreshToken: newRefreshToken } = response.data;
        
        // Save new tokens
        store.dispatch(setToken({ token: accessToken, refreshToken: newRefreshToken }));
        
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        processQueue(null, accessToken);
        isRefreshing = false;
        
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        store.dispatch(logout());
        isRefreshing = false;
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
