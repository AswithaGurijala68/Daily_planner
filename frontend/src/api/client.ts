function resolveApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL || '/api').trim().replace(/\/+$/, '');
  if (!raw || raw === '/api' || raw.endsWith('/api')) {
    return raw || '/api';
  }
  return `${raw}/api`;
}

const API_BASE = resolveApiBase();

const TOKEN_STORAGE_KEY = 'pocketbell_jwt_token';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(0, 'Unable to reach server. Please check your connection or backend status.');
  }

  let data: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    let errMsg = `Request failed (${response.status})`;
    if (data && typeof data === 'object' && 'error' in data) {
      const maybeError = (data as { error?: unknown }).error;
      if (typeof maybeError === 'string' && maybeError.trim()) {
        errMsg = maybeError;
      }
    }
    if (response.status === 401 && path !== '/auth/login' && path !== '/auth/signup') {
      setAuthToken(null);
    }
    throw new ApiError(response.status, errMsg);
  }

  return data as T;
}
