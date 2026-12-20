import axios from 'axios';

export const TOKEN_KEY = 'stockwise_token';

/**
 * ONE centralized Axios instance used by every service file.
 *  - baseURL: '/api' (proxied to Express in dev) or VITE_API_URL in production
 *  - request interceptor: attaches the JWT automatically
 *  - response interceptor: logs the user out when the server says the token is invalid
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_KEY);
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    return Promise.reject(error);
  }
);

/** Human-readable message from any Axios error. */
export const getErrorMessage = (error) => {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (error.request) return 'Cannot reach the server. Check your connection and that the API is running.';
  return error.message || 'Something went wrong';
};

/** Field-level errors from the API as { fieldName: message }. */
export const getFieldErrors = (error) => {
  const list = error.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return list.reduce((acc, e) => (acc[e.field] ? acc : { ...acc, [e.field]: e.message }), {});
};

export default api;
