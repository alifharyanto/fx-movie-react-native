import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { getApiBaseUrl, httpFetch } from '@/lib/http';

const ACCESS_TOKEN_KEY = 'fx_movie_access_token';
const REFRESH_TOKEN_KEY = 'fx_movie_refresh_token';

let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let onAuthExpiredCallback: (() => void) | null = null;
let onAccountBannedCallback:
  | ((
      reason: string | null,
      meta?: { status?: string | null; durationText?: string | null; expiresAt?: string | null },
    ) => void)
  | null = null;

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function setAuthExpiredHandler(cb: (() => void) | null): void {
  onAuthExpiredCallback = cb;
}

export function setAccountBannedHandler(
  cb:
    | ((
        reason: string | null,
        meta?: { status?: string | null; durationText?: string | null; expiresAt?: string | null },
      ) => void)
    | null,
): void {
  onAccountBannedCallback = cb;
}

async function readStorageItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return key === ACCESS_TOKEN_KEY ? memoryAccessToken : memoryRefreshToken;
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeStorageItem(key: string, value: string): Promise<void> {
  if (key === ACCESS_TOKEN_KEY) memoryAccessToken = value;
  if (key === REFRESH_TOKEN_KEY) memoryRefreshToken = value;
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Abaikan jika SecureStore tidak tersedia
  }
}

async function removeStorageItem(key: string): Promise<void> {
  if (key === ACCESS_TOKEN_KEY) memoryAccessToken = null;
  if (key === REFRESH_TOKEN_KEY) memoryRefreshToken = null;
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Abaikan
  }
}

export async function saveAuthTokens(
  accessToken: string,
  refreshToken: string,
): Promise<void> {
  await Promise.all([
    writeStorageItem(ACCESS_TOKEN_KEY, accessToken),
    writeStorageItem(REFRESH_TOKEN_KEY, refreshToken),
  ]);
}

export async function clearAuthTokens(): Promise<void> {
  await Promise.all([
    removeStorageItem(ACCESS_TOKEN_KEY),
    removeStorageItem(REFRESH_TOKEN_KEY),
  ]);
}

export async function getStoredAccessToken(): Promise<string | null> {
  if (memoryAccessToken) return memoryAccessToken;
  memoryAccessToken = await readStorageItem(ACCESS_TOKEN_KEY);
  return memoryAccessToken;
}

export async function getStoredRefreshToken(): Promise<string | null> {
  if (memoryRefreshToken) return memoryRefreshToken;
  memoryRefreshToken = await readStorageItem(REFRESH_TOKEN_KEY);
  return memoryRefreshToken;
}

function buildHeaders(
  accessToken: string | null,
  hasBody: boolean,
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return headers;
}

interface ApiRawResponse<T> {
  success: boolean;
  data?: T;
  meta?: Record<string, unknown>;
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string[]>;
  };
}

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const currentRefresh = await getStoredRefreshToken();
      if (!currentRefresh) {
        await clearAuthTokens();
        onAuthExpiredCallback?.();
        return null;
      }

      const res = await httpFetch('/auth/refresh', {
        method: 'POST',
        headers: buildHeaders(null, true),
        body: JSON.stringify({ refreshToken: currentRefresh }),
      });

      const json = (await res.json()) as ApiRawResponse<{
        accessToken: string;
        refreshToken: string;
      }>;

      if (!res.ok || !json.success || !json.data) {
        // Hanya hapus sesi bila server benar-benar menolak refresh token (401/403), bukan 5xx sementara
        if (res.status === 401 || res.status === 403) {
          await clearAuthTokens();
          onAuthExpiredCallback?.();
        }
        return null;
      }

      await saveAuthTokens(json.data.accessToken, json.data.refreshToken);
      return json.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function requestJson<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  options?: { auth?: boolean; retryOn401?: boolean; timeoutMs?: number },
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const useAuth = options?.auth !== false;
  const allowRetry = options?.retryOn401 !== false;
  const token = useAuth ? await getStoredAccessToken() : null;
  const hasBody = body !== undefined;

  let res: Response;
  try {
    res = await httpFetch(path, {
      method,
      headers: buildHeaders(token, hasBody),
      body: hasBody ? JSON.stringify(body) : undefined,
      timeoutMs: options?.timeoutMs,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const baseHint =
      typeof __DEV__ !== 'undefined' && __DEV__
        ? ` (${getApiBaseUrl()})`
        : '';
    throw new ApiError(
      0,
      isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
      isTimeout
        ? `Koneksi ke server terlalu lama${baseHint}. Pastikan backend aktif.`
        : `Tidak dapat terhubung ke server${baseHint}. Periksa koneksi internet atau URL API.`,
    );
  }

  if (res.status === 401 && useAuth && allowRetry) {
    const newAccessToken = await refreshAccessTokenSingleFlight();
    if (newAccessToken) {
      return requestJson<T>(method, path, body, {
        auth: true,
        retryOn401: false,
      });
    }
  }

  let parsed: ApiRawResponse<T> | null = null;
  try {
    parsed = (await res.json()) as ApiRawResponse<T>;
  } catch {
    throw new ApiError(
      res.status,
      'INVALID_RESPONSE',
      'Server mengembalikan respons yang tidak dapat dibaca.',
    );
  }

  if (!res.ok || !parsed.success) {
    if (res.status === 403 && parsed.error?.code === 'ACCOUNT_BANNED') {
      const reasonFromDetails = parsed.error?.details?.reason?.[0] ?? null;
      const status = parsed.error?.details?.status?.[0] ?? null;
      const durationText = parsed.error?.details?.duration?.[0] ?? null;
      const expiresAt = parsed.error?.details?.expiresAt?.[0] ?? null;
      onAccountBannedCallback?.(reasonFromDetails, { status, durationText, expiresAt });
    }
    throw new ApiError(
      res.status,
      parsed.error?.code ?? 'REQUEST_FAILED',
      parsed.error?.message ?? 'Permintaan gagal diproses.',
      parsed.error?.details,
    );
  }

  return {
    data: parsed.data as T,
    meta: parsed.meta,
  };
}

export const apiGet = <T,>(path: string, options?: { auth?: boolean; timeoutMs?: number }) =>
  requestJson<T>('GET', path, undefined, options);

export const apiPost = <T,>(
  path: string,
  body?: unknown,
  options?: { auth?: boolean; timeoutMs?: number },
) => requestJson<T>('POST', path, body, options);

export const apiPatch = <T,>(
  path: string,
  body?: unknown,
  options?: { auth?: boolean; timeoutMs?: number },
) => requestJson<T>('PATCH', path, body, options);

export const apiPut = <T,>(
  path: string,
  body?: unknown,
  options?: { auth?: boolean },
) => requestJson<T>('PUT', path, body, options);

export const apiDelete = <T,>(
  path: string,
  body?: unknown,
  options?: { auth?: boolean },
) => requestJson<T>('DELETE', path, body, options);
