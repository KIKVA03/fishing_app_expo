import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthUser, CatchPhoto, Lake, LakeComment } from '../types/fishing';
import { API_BASE_URL } from './config';

const TOKEN_KEY = 'fishing_app_token_v1';

// ── Auth token (kept in memory + AsyncStorage) ────────────────
let authToken: string | null = null;

export async function loadStoredToken(): Promise<string | null> {
  try {
    authToken = await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    authToken = null;
  }
  return authToken;
}

export async function setAuthToken(token: string): Promise<void> {
  authToken = token;
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function clearAuthToken(): Promise<void> {
  authToken = null;
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export function getAuthToken(): string | null {
  return authToken;
}

// ── Core fetch wrapper ────────────────────────────────────────
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown; // plain object → JSON, or FormData → multipart
  auth?: boolean; // attach bearer token
}

function extractMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const message = (payload as { message: unknown }).message;
    if (Array.isArray(message)) return message.join(', ');
    if (typeof message === 'string') return message;
  }
  return fallback;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = false } = options;
  const headers: Record<string, string> = {};
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth && authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body:
        body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('სერვერთან კავშირი ვერ მოხერხდა', 0);
  }

  const text = await response.text();
  const data = text ? safeJsonParse(text) : null;

  if (!response.ok) {
    throw new ApiError(
      extractMessage(data, 'დაფიქსირდა შეცდომა'),
      response.status
    );
  }
  return data as T;
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// ── Auth ──────────────────────────────────────────────────────
export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export function apiRegister(
  username: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: { username, email, password },
  });
}

export function apiLogin(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function apiGetMe(): Promise<AuthUser> {
  return request<AuthUser>('/auth/me', { auth: true });
}

export function apiUpdateMe(patch: { avatar?: string }): Promise<AuthUser> {
  return request<AuthUser>('/users/me', { method: 'PATCH', body: patch, auth: true });
}

// ── Lakes ─────────────────────────────────────────────────────
export function apiGetLakes(): Promise<Lake[]> {
  return request<Lake[]>('/lakes');
}

export function apiGetLake(id: number): Promise<Lake> {
  return request<Lake>(`/lakes/${id}`);
}

// ── Catches ───────────────────────────────────────────────────
export function apiGetLakeCatches(lakeId: number): Promise<CatchPhoto[]> {
  return request<CatchPhoto[]>(`/lakes/${lakeId}/catches`);
}

export function apiGetMyCatches(): Promise<CatchPhoto[]> {
  return request<CatchPhoto[]>('/users/me/catches', { auth: true });
}

export function apiCreateCatch(lakeId: number, imageUri: string): Promise<CatchPhoto> {
  const form = new FormData();
  form.append('lakeId', String(lakeId));
  // React Native FormData file shape.
  form.append('image', {
    uri: imageUri,
    name: `catch_${Date.now()}.jpg`,
    type: 'image/jpeg',
  } as unknown as Blob);
  return request<CatchPhoto>('/catches', { method: 'POST', body: form, auth: true });
}

export function apiDeleteCatch(catchId: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/catches/${catchId}`, {
    method: 'DELETE',
    auth: true,
  });
}

// ── Comments ──────────────────────────────────────────────────
export function apiGetLakeComments(lakeId: number): Promise<LakeComment[]> {
  return request<LakeComment[]>(`/lakes/${lakeId}/comments`);
}

export function apiCreateComment(lakeId: number, text: string): Promise<LakeComment> {
  return request<LakeComment>('/comments', {
    method: 'POST',
    body: { lakeId, text },
    auth: true,
  });
}

export function apiDeleteComment(commentId: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/comments/${commentId}`, {
    method: 'DELETE',
    auth: true,
  });
}
