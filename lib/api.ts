import axios from 'axios';
import { toast } from 'sonner';
import type { User } from '@/types/auth';
import { useLoadingStore } from '@/store/loadingStore';

// Marks a request as exempt from the global full-screen loading overlay.
// Reserved for high-frequency background polling (exam timer sync, live
// monitor, unread-count) where a blocking overlay firing every few seconds
// would make the page unusable — everything else shows it by default.
declare module 'axios' {
  export interface AxiosRequestConfig {
    silent?: boolean;
  }
}

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'https://git-pipeline.metatronhost.in/hextorq-examinations/api',
  withCredentials: true,
});

let refreshPromise: Promise<string> | null = null;

const persistRefreshedSession = async (token: string, user: User) => {
  if (typeof window === 'undefined') return;
  const raw = sessionStorage.getItem('auth-storage');
  const parsed = raw ? JSON.parse(raw) : { state: {}, version: 0 };
  parsed.state = { ...parsed.state, token, user, isAuthenticated: true };
  sessionStorage.setItem('auth-storage', JSON.stringify(parsed));
  localStorage.removeItem('auth-storage');
  const { useAuthStore } = await import('@/store/authStore');
  useAuthStore.setState({ token, user, isAuthenticated: true });
};

api.interceptors.request.use((config) => {
  if (!config.silent) useLoadingStore.getState().increment();
  if (typeof window !== 'undefined') {
    const raw = sessionStorage.getItem('auth-storage');
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const token = parsed?.state?.token;
        if (token) {
          config.headers = config.headers || {};
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // ignore malformed storage
      }
    }
  }
  return config;
});

export interface ApiErrorWithRows extends Error {
  rowErrors?: { row: number; error: string }[];
  code?: string;
  details?: unknown;
  httpStatus?: number;
  isNetworkError?: boolean;
}

api.interceptors.response.use(
  (response) => {
    if (!response.config.silent) useLoadingStore.getState().decrement();
    return response;
  },
  async (error) => {
    if (!error.config?.silent) useLoadingStore.getState().decrement();
    const original = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    const isAuthRequest = typeof original?.url === 'string' && ['/auth/login', '/auth/refresh', '/auth/forgot-password', '/auth/reset-password'].some((path) => original.url?.includes(path));
    if (error.response?.status === 401 && original && !original._retry && !isAuthRequest && typeof window !== 'undefined') {
      original._retry = true;
      try {
        refreshPromise ||= axios.post(
          `${api.defaults.baseURL}/auth/refresh`,
          {},
          { withCredentials: true }
        ).then(async ({ data }) => {
          await persistRefreshedSession(data.token, data.user);
          return data.token as string;
        }).finally(() => { refreshPromise = null; });
        const token = await refreshPromise;
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        const { useAuthStore } = await import('@/store/authStore');
        useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
        sessionStorage.removeItem('auth-storage');
        localStorage.removeItem('auth-storage');
      }
    }
    const message = error.response?.data?.message || error.message || 'Request failed';

    // Globally toast all API errors — except requests explicitly marked
    // silent (background polling, e.g. the network ping check), which
    // shouldn't interrupt the user just because one check was slow/failed.
    if (typeof window !== 'undefined' && message !== 'Request failed with status code 401' && !error.config?.silent) {
      toast.error(message);
    }
    
    const wrapped: ApiErrorWithRows = new Error(message);
    if (Array.isArray(error.response?.data?.errors)) {
      wrapped.rowErrors = error.response.data.errors;
    }
    wrapped.code = error.response?.data?.code;
    wrapped.details = error.response?.data?.details;
    wrapped.httpStatus = error.response?.status;
    wrapped.isNetworkError = !error.response;
    return Promise.reject(wrapped);
  }
);
