import type { ApiResponse } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
const TOKEN_KEY = 'neostore_token';
const SESSION_KEY = 'neostore_session';

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const getToken = (): string | null =>
  typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_KEY);

export const setToken = (token: string) => window.localStorage.setItem(TOKEN_KEY, token);

export const clearToken = () => window.localStorage.removeItem(TOKEN_KEY);

export const getSessionId = (): string => {
  if (typeof window === 'undefined') return 'server';
  let id = window.localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = window.crypto.randomUUID();
    window.localStorage.setItem(SESSION_KEY, id);
  }
  return id;
};

interface RequestOptions extends RequestInit {
  auth?: boolean;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { auth = false, headers, ...rest } = options;
  const token = getToken();

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      'x-session-id': getSessionId(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers as Record<string, string> | undefined),
    },
  });

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    if (response.status === 401 && auth) clearToken();
    const fieldErrors = (payload?.errors as { fieldErrors?: Record<string, string[]> } | null)?.fieldErrors;
    const firstField = fieldErrors && Object.entries(fieldErrors).find(([, messages]) => messages?.length);
    const message = firstField
      ? `${firstField[0]}: ${firstField[1][0]}`
      : payload?.message ?? `Request failed (${response.status})`;
    throw new ApiError(message, response.status, payload?.errors);
  }

  return payload;
}

export const apiGet = <T>(path: string, auth = false) => api<T>(path, { auth });

export const apiPost = <T>(path: string, body: unknown, auth = false) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body), auth });

export const apiPut = <T>(path: string, body: unknown, auth = false) =>
  api<T>(path, { method: 'PUT', body: JSON.stringify(body), auth });

export const apiPatch = <T>(path: string, body: unknown, auth = false) =>
  api<T>(path, { method: 'PATCH', body: JSON.stringify(body), auth });

export const apiDelete = <T>(path: string, auth = false) => api<T>(path, { method: 'DELETE', auth });
