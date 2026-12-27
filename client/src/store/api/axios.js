import axios from 'axios';
import toast from 'react-hot-toast';
import { API_URL } from '../../constants/index.js';

const api = axios.create({
  baseURL:         API_URL,
  withCredentials: true,
  headers:         { 'Content-Type': 'application/json' },
});

// Attach access token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto refresh on 401
let isRefreshing = false;
let failedQueue  = [];
const publicAuthEndpoints = ['/auth/login', '/auth/register', '/auth/verify-otp', '/auth/forgot-password', '/auth/reset-password', '/auth/refresh-token'];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => error ? prom.reject(error) : prom.resolve(token));
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const requestPath = originalRequest?.url?.split('?')[0] || '';
    const isPublicAuthRequest = publicAuthEndpoints.some(endpoint => requestPath.endsWith(endpoint));
    if (error.response?.status === 401 && !originalRequest?._retry && !originalRequest?.skipAuthRefresh && !isPublicAuthRequest) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => failedQueue.push({ resolve, reject }))
          .then(token => { originalRequest.headers.Authorization = `Bearer ${token}`; return api(originalRequest); });
      }
      originalRequest._retry = true;
      isRefreshing = true;
      try {
        const { data } = await api.post('/auth/refresh-token', {}, { skipAuthRefresh: true });
        const newToken = data.data.accessToken;
        localStorage.setItem('accessToken', newToken);
        processQueue(null, newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (err) {
        processQueue(err, null);
        localStorage.removeItem('accessToken');
        window.location.href = '/login';
        return Promise.reject(err);
      } finally { isRefreshing = false; }
    }
    const status = error.response?.status;
    if (status === 401 && originalRequest?.silentAuthFailure) return Promise.reject(error);
    console.error('[API request failed]', {
      method: originalRequest?.method?.toUpperCase(),
      url: originalRequest?.url,
      status: status || 'network',
      message: error.response?.data?.message || error.message,
    });
    if (!error.response) toast.error('Cannot reach the server. Check your connection and try again.');
    else if (status >= 500) toast.error('The server hit a problem. Your changes may not have been saved. Please try again.');
    return Promise.reject(error);
  }
);

export default api;
