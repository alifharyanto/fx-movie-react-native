import { Platform } from 'react-native';
import { apiGet } from '@/services/api';

export interface MobileDownloadQualityOption {
  id: string;
  height: number;
  width?: number;
  bitrate: number;
  codecs?: string;
}

export interface MobileDownloadPlan {
  allowed: boolean;
  streamBaseUrl: string;
  platform: 'mobile';
  mediaKey: string;
  storageFormat: 'fx-offline-segments';
  streamType: 'dash' | 'hls';
  drmProtected: boolean;
  durationSec: number;
  selectedQuality: MobileDownloadQualityOption;
  availableQualities: MobileDownloadQualityOption[];
  audioTrack: { id: string; lang: string; label: string } | null;
  video: {
    initUrl: string | null;
    segments: string[];
    totalSegments: number;
    mimeType?: string;
    codecs?: string;
  };
  audio: {
    initUrl: string | null;
    segments: string[];
    totalSegments: number;
    mimeType?: string;
    codecs?: string;
    lang?: string;
  } | null;
  subtitles: Array<{
    id: string;
    language: string;
    languageCode: string;
    type: string;
    proxyUrl: string;
  }>;
  error?: string;
  code?: string;
}

export function isOfflineDownloadSupportedMobile(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

export async function requestMobileDownloadPlan(params: {
  id: number | string;
  mediaType: 'movie' | 'tv';
  season?: number;
  episode?: number;
  quality?: '480p' | '720p' | '1080p';
  lang?: 'id' | 'en';
}): Promise<MobileDownloadPlan> {
  if (!isOfflineDownloadSupportedMobile()) {
    throw new Error('Fitur unduhan offline hanya tersedia di aplikasi FX Movie Android/Mobile, bukan versi web.');
  }

  const qs = new URLSearchParams({
    platform: 'mobile',
    quality: params.quality ?? '720p',
    lang: params.lang ?? 'id',
  });
  if (params.mediaType === 'tv') {
    qs.set('season', String(params.season ?? 1));
    qs.set('episode', String(params.episode ?? 1));
  }

  const { data } = await apiGet<MobileDownloadPlan>(
    `/movies/download-plan/${params.mediaType}/${encodeURIComponent(String(params.id))}?${qs.toString()}`,
    { auth: true, timeoutMs: 25000 },
  );
  if (!data?.allowed) {
    throw new Error(data?.error || 'Gagal meminta data unduhan offline.');
  }
  return data;
}
