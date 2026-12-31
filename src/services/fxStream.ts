import { Platform } from 'react-native';
import { apiGet } from '@/services/api';
import type { MediaType } from '@/types';

export type MediaRatingValue = 'dislike' | 'like' | 'love' | null;

export interface FxStreamConfig {
  streamBaseUrl: string;
  streamOrigin: string;
  embedMoviePattern: string;
  embedTvPattern: string;
  availabilityEndpoint: string;
  downloadPlanEndpoint: string;
}

export interface FxEmbedUrlResponse {
  embedUrl: string;
  streamBaseUrl: string;
  streamOrigin: string;
  platform: string;
}

export interface FxAvailabilityResponse {
  available: boolean;
  reason?: 'unreleased' | 'not_found' | 'unavailable' | 'timeout';
  source?: 'fx-movie' | 'vidlink';
  type?: string;
}

export async function fetchFxStreamConfig(): Promise<FxStreamConfig> {
  const { data } = await apiGet<FxStreamConfig>('/movies/stream-config', { auth: true });
  return data;
}

export async function fetchFxEmbedUrl(params: {
  mediaType: MediaType;
  id: number | string;
  season?: number;
  episode?: number;
  startAt?: number;
  lang?: 'id' | 'en';
  sub?: string;
  title?: string;
  rating?: string;
  userRating?: MediaRatingValue;
}): Promise<FxEmbedUrlResponse> {
  const apiType = params.mediaType === 'movie' ? 'movie' : 'tv';
  const platform = Platform.OS === 'web' ? 'desktop-web' : 'mobile';
  const qs = new URLSearchParams({
    platform,
    lang: params.lang ?? 'id',
    autoplay: '1',
    muted: '0',
  });
  if (apiType === 'tv') {
    qs.set('season', String(Math.max(1, Math.floor(params.season ?? 1))));
    qs.set('episode', String(Math.max(1, Math.floor(params.episode ?? 1))));
  }
  if (typeof params.startAt === 'number' && Number.isFinite(params.startAt) && params.startAt >= 3) {
    qs.set('t', String(Math.floor(params.startAt)));
  }
  if (params.sub) qs.set('sub', params.sub);
  if (params.title) qs.set('title', params.title);
  if (params.rating) qs.set('rating', params.rating);
  if (params.userRating) qs.set('userRating', params.userRating);

  const { data } = await apiGet<FxEmbedUrlResponse>(
    `/movies/embed-url/${apiType}/${encodeURIComponent(String(params.id))}?${qs.toString()}`,
    { auth: true },
  );
  return data;
}

export async function checkFxStreamAvailability(params: {
  mediaType: MediaType;
  id: number | string;
  season?: number;
  episode?: number;
  releaseDate?: string;
}): Promise<FxAvailabilityResponse> {
  const apiType = params.mediaType === 'movie' ? 'movie' : 'tv';
  const qs = new URLSearchParams();
  if (apiType === 'tv') {
    qs.set('season', String(Math.max(1, Math.floor(params.season ?? 1))));
    qs.set('episode', String(Math.max(1, Math.floor(params.episode ?? 1))));
  }
  if (params.releaseDate) qs.set('releaseDate', params.releaseDate);
  const query = qs.toString() ? `?${qs.toString()}` : '';

  const { data } = await apiGet<FxAvailabilityResponse>(
    `/movies/availability/${apiType}/${encodeURIComponent(String(params.id))}${query}`,
    { auth: true, timeoutMs: 10000 },
  );
  return data;
}
