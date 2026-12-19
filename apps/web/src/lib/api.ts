import axios from 'axios';

// Axios instance pointing to unified /api route handlers
const connectApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Interceptor: attach JWT token from localStorage to every request
connectApi.interceptors.request.use((config) => {
  const token =
    typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Interceptor: handle 401 responses (token expired)
connectApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      typeof window !== 'undefined' &&
      error.config?.headers?.Authorization
    ) {
      localStorage.removeItem('token');
      localStorage.removeItem('flicks_user_session');
    }
    return Promise.reject(error);
  },
);

export default connectApi;
