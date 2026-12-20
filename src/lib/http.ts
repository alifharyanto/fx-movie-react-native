import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type ApiTargetMode = 'auto' | 'local' | 'production';
export type ResolvedApiTarget = 'local' | 'production';

export const API_TARGET: ApiTargetMode =
  parseTargetMode(process.env.EXPO_PUBLIC_API_TARGET) ?? 'auto';

export const API_ENDPOINTS: Record<ResolvedApiTarget, string> = {
  local: 'http://localhost:3000',
  production: 'https://fxdev-fxintelligence.vercel.app',
};

const DEFAULT_LOCAL_URL = 'http://localhost:3000';
const API_PREFIX = '/api/v1';
const DEFAULT_HTTP_TIMEOUT_MS = 12_000;

function parseTargetMode(raw: string | undefined): ApiTargetMode | null {
  const value = raw?.trim().toLowerCase();
  if (value === 'auto' || value === 'local' || value === 'production') {
    return value;
  }
  return null;
}

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (trimmed.toLowerCase().endsWith(API_PREFIX)) {
    return trimmed.slice(0, -API_PREFIX.length);
  }
  return trimmed;
}

function isLocalHostname(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes('://localhost') ||
    lower.includes('://127.0.0.1') ||
    lower.includes('://10.0.2.2')
  );
}

export function getApiTarget(): ResolvedApiTarget {
  if (API_TARGET === 'local' || API_TARGET === 'production') {
    return API_TARGET;
  }
  return typeof __DEV__ !== 'undefined' && __DEV__ ? 'local' : 'production';
}

function isIpv4Address(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

function resolveLocalUrlForPlatform(url: string): string {
  if (Platform.OS === 'web') return url;
  if (!/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(url)) return url;

  const hostUri = Constants.expoConfig?.hostUri;
  const metroHost = hostUri ? hostUri.split(':')[0]?.trim() : '';

  if (
    metroHost &&
    metroHost !== 'localhost' &&
    metroHost !== '127.0.0.1' &&
    isIpv4Address(metroHost)
  ) {
    return url.replace(/\/\/(localhost|127\.0\.0\.1)/i, `//${metroHost}`);
  }

  if (Platform.OS === 'android') {
    return url.replace(/\/\/(localhost|127\.0\.0\.1)/i, '//10.0.2.2');
  }

  return url;
}

export function getApiBaseUrl(): string {
  const target = getApiTarget();
  const manualLocal = normalizeBaseUrl(API_ENDPOINTS.local);
  const manualProd = normalizeBaseUrl(API_ENDPOINTS.production);

  const envLocal = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL_LOCAL ?? '');
  const envProd = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL_PROD ?? '');
  const envShared = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL ?? '');

  if (target === 'production') {
    if (envProd) return envProd;
    if (manualProd) return manualProd;
    if (envShared && !isLocalHostname(envShared)) return envShared;
    if (envShared) return resolveLocalUrlForPlatform(envShared);
    return resolveLocalUrlForPlatform(manualLocal || DEFAULT_LOCAL_URL);
  }

  const localUrl = envLocal || envShared || manualLocal || DEFAULT_LOCAL_URL;
  return resolveLocalUrlForPlatform(localUrl);
}

export function getClientKey(): string {
  return (process.env.EXPO_PUBLIC_CLIENT_KEY ?? '').trim();
}

export function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${API_PREFIX}${normalizedPath}`;
}

function mergeDefaultHeaders(headers?: HeadersInit): Record<string, string> {
  const merged: Record<string, string> = {};

  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      merged[key] = value;
    });
  } else if (Array.isArray(headers)) {
    for (const [key, value] of headers) {
      merged[key] = value;
    }
  } else if (headers) {
    Object.assign(merged, headers);
  }

  const clientKey = getClientKey();
  if (clientKey && !merged['X-Client-Key']) {
    merged['X-Client-Key'] = clientKey;
  }

  return merged;
}

export async function httpFetch(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs = DEFAULT_HTTP_TIMEOUT_MS, signal, ...restInit } = init;
  const controller = new AbortController();
  const onCallerAbort = () => controller.abort();

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(buildApiUrl(path), {
      ...restInit,
      headers: mergeDefaultHeaders(restInit.headers),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    if (signal) {
      signal.removeEventListener('abort', onCallerAbort);
    }
  }
}
