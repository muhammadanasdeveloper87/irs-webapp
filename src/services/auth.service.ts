import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { AUTH_LOGOUT_MARKER } from '@/utils/authSession';

export type ApiRole = 'ADMIN' | 'MANAGER' | 'WORKER' | 'CLIENT' | 'CUSTODIAN';
export type AppRole = 'Admin' | 'Manager' | 'Worker' | 'client' | 'custodian';

export interface ApiUser {
  id: string;
  username: string;
  name: string;
  role: ApiRole;
  clientId: string | null;
}

export interface AuthResponse {
  user: ApiUser;
  expiresIn: number;
}

type RetryableRequest = InternalAxiosRequestConfig & {
  _irsRetried?: boolean;
  _skipAuthRefresh?: boolean;
};

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60_000,
});

let refreshInFlight: Promise<boolean> | null = null;
let logoutRequested = false;

// ADD THIS REQUEST INTERCEPTOR HERE
apiClient.interceptors.request.use((config) => {
  if (
    typeof FormData !== 'undefined' &&
    config.data instanceof FormData
  ) {
    config.headers.delete('Content-Type');
    // Photo/document uploads need far longer than a normal API call.
    config.timeout = 300_000;
  }

  return config;
});

function hasLogoutMarker(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(AUTH_LOGOUT_MARKER) === '1';
  } catch {
    return false;
  }
}

function setLogoutMarker(): void {
  logoutRequested = true;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(AUTH_LOGOUT_MARKER, '1');
  } catch {
    // The in-memory lock still prevents refresh during this page lifetime.
  }
}

function clearLogoutMarkerAfterSuccessfulLogin(): void {
  logoutRequested = false;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(AUTH_LOGOUT_MARKER);
  } catch {
    // A successful login can continue even if sessionStorage is unavailable.
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryableRequest | undefined;
    const status = error.response?.status;
    const url = original?.url || '';
    const isAuthEndpoint = /\/auth\/(login|refresh|logout|logout-all)(?:\?|$)/.test(url);

    // An explicit logout must never trigger a background refresh. Otherwise a
    // concurrent 401 can rotate the refresh cookie while logout is clearing it.
    if (logoutRequested || hasLogoutMarker()) return Promise.reject(error);

    if (!original || status !== 401 || original._irsRetried || original._skipAuthRefresh || isAuthEndpoint) {
      return Promise.reject(error);
    }

    original._irsRetried = true;
    try {
      if (!refreshInFlight) {
        refreshInFlight = apiClient
          .post('/auth/refresh', {}, { _skipAuthRefresh: true } as any)
          .then(() => true)
          .catch(() => false)
          .finally(() => { refreshInFlight = null; });
      }
      const refreshed = await refreshInFlight;
      if (!refreshed || logoutRequested || hasLogoutMarker()) return Promise.reject(error);
      return apiClient(original);
    } catch {
      return Promise.reject(error);
    }
  },
);

export const authApi = {
  async login(username: string, password: string): Promise<AuthResponse> {
    // A fresh, successful login is the only action that clears the explicit
    // logout lock. Do not clear it before the credentials are accepted.
    const response = await apiClient.post<AuthResponse>('/auth/login', { username, password }, { _skipAuthRefresh: true } as any);
    clearLogoutMarkerAfterSuccessfulLogin();
    return response.data;
  },

  async me(): Promise<{ user: ApiUser }> {
    const response = await apiClient.get<{ user: ApiUser }>('/auth/me');
    return response.data;
  },

  async refresh(): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/refresh', {});
    return response.data;
  },

  async logout(): Promise<void> {
    // Lock refresh before waiting for any request already refreshing. This
    // prevents a background refresh from restoring the just-logged-out session.
    setLogoutMarker();
    if (refreshInFlight) await refreshInFlight.catch(() => false);
    console.info('[IRS Auth] Sending POST /auth/logout');
    await apiClient.post('/auth/logout', {}, { _skipAuthRefresh: true, timeout: 8_000 } as any);
  },

  async logoutAll(): Promise<{ success: boolean; revokedSessions: number }> {
    const response = await apiClient.post('/auth/logout-all', {});
    return response.data;
  },
};

export function mapApiRole(role: ApiRole): AppRole {
  switch (role) {
    case 'ADMIN': return 'Admin';
    case 'MANAGER': return 'Manager';
    case 'WORKER': return 'Worker';
    case 'CLIENT': return 'client';
    case 'CUSTODIAN': return 'custodian';
  }
}

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if (Array.isArray(data?.message)) return data.message.join(' ');
    if (typeof data?.message === 'string') return data.message;
    if (error.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
    if (!error.response) return 'Unable to connect to the IRS server. Please try again.';
  }
  return 'Unable to complete the request. Please try again.';
}

export function getApiBaseUrl(): string {
  return apiBaseUrl;
}
