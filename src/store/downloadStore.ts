import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { create } from 'zustand';
import {
  isOfflineDownloadSupportedMobile,
  requestMobileDownloadPlan,
  type MobileDownloadPlan,
} from '@/services/offlineDownload';
import type { MediaType } from '@/types';

const STORAGE_KEY = 'fx_mobile_downloads_v3';

export interface MobileSavedSubtitle {
  language: string;
  languageCode: string;
  uri: string;
}

export interface MobileDownloadItem {
  mediaKey: string;
  id: number;
  mediaType: MediaType;
  season: number;
  episode: number;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  qualityLabel: string;
  ageRating: string;
  streamType?: 'dash' | 'hls';
  manifestUri?: string;
  durationSec?: number;
  audioLabel?: string;
  subtitles?: MobileSavedSubtitle[];
  totalSegments: number;
  downloadedSegments?: number;
  sizeBytes: number;
  progress: number;
  status: 'downloading' | 'completed' | 'error';
  error?: string;
  createdAt: number;
}

export function formatDownloadBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1).replace('.', ',')} GB`;
  return `${Math.max(1, Math.round(mb))} MB`;
}

function sanitizeKey(mediaKey: string): string {
  return String(mediaKey || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function escapeXml(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildLocalDashManifest(plan: MobileDownloadPlan, _baseDirUri: string): string {
  const durSec = Math.max(1, Number(plan.durationSec) || Math.max(60, plan.video.segments.length * 4));
  const vCount = Math.max(1, plan.video.segments.length);
  const vSegDurMs = Math.max(500, Math.round((durSec * 1000) / vCount));
  const vMime = escapeXml(plan.video.mimeType || 'video/mp4');
  const vCodecs = escapeXml(plan.selectedQuality?.codecs || plan.video.codecs || 'avc1.64001f');
  const vWidth = plan.selectedQuality?.width || 1280;
  const vHeight = plan.selectedQuality?.height || 720;
  const vBw = Math.max(500_000, (plan.selectedQuality?.bitrate || 1400) * 1000);

  const vInit = plan.video.initUrl ? '<Initialization sourceURL="v/init.fxseg"/>' : '';
  const vSegs = plan.video.segments
    .map((_, i) => `<SegmentURL media="v/${String(i).padStart(5, '0')}.fxseg"/>`)
    .join('\n          ');

  let audioBlock = '';
  if (plan.audio && Array.isArray(plan.audio.segments) && plan.audio.segments.length > 0) {
    const aCount = Math.max(1, plan.audio.segments.length);
    const aSegDurMs = Math.max(500, Math.round((durSec * 1000) / aCount));
    const aMime = escapeXml(plan.audio.mimeType || 'audio/mp4');
    const aCodecs = escapeXml(plan.audio.codecs || 'mp4a.40.2');
    const aLang = escapeXml(plan.audio.lang || plan.audioTrack?.lang || 'id');
    const aInit = plan.audio.initUrl ? '<Initialization sourceURL="a/init.fxseg"/>' : '';
    const aSegs = plan.audio.segments
      .map((_, i) => `<SegmentURL media="a/${String(i).padStart(5, '0')}.fxseg"/>`)
      .join('\n          ');
    audioBlock = `
    <AdaptationSet contentType="audio" mimeType="${aMime}" lang="${aLang}" segmentAlignment="true">
      <Representation id="audio" bandwidth="128000" codecs="${aCodecs}">
        <SegmentList timescale="1000" duration="${aSegDurMs}">
          ${aInit}
          ${aSegs}
        </SegmentList>
      </Representation>
    </AdaptationSet>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT${durSec}S" minBufferTime="PT2S" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011,urn:mpeg:dash:profile:isoff-live:2011">
  <Period id="0" duration="PT${durSec}S">
    <AdaptationSet contentType="video" mimeType="${vMime}" width="${vWidth}" height="${vHeight}" segmentAlignment="true">
      <Representation id="video" bandwidth="${vBw}" codecs="${vCodecs}" width="${vWidth}" height="${vHeight}">
        <SegmentList timescale="1000" duration="${vSegDurMs}">
          ${vInit}
          ${vSegs}
        </SegmentList>
      </Representation>
    </AdaptationSet>${audioBlock}
  </Period>
</MPD>`;
}

function buildLocalHlsManifest(plan: MobileDownloadPlan): string {
  const durSec = Math.max(1, Number(plan.durationSec) || Math.max(60, plan.video.segments.length * 4));
  const segDur = Math.max(1, Math.round((durSec / Math.max(1, plan.video.segments.length)) * 100) / 100);
  const lines = [
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    `#EXT-X-TARGETDURATION:${Math.ceil(segDur)}`,
    '#EXT-X-MEDIA-SEQUENCE:0',
  ];
  if (plan.video.initUrl) {
    lines.push('#EXT-X-MAP:URI="v/init.fxseg"');
  }
  plan.video.segments.forEach((_, i) => {
    lines.push(`#EXTINF:${segDur},`);
    lines.push(`v/${String(i).padStart(5, '0')}.fxseg`);
  });
  lines.push('#EXT-X-ENDLIST');
  return lines.join('\n');
}

function formatAudioTrackLabel(rawLang?: string | null, rawLabel?: string | null): string {
  const code = String(rawLang || '').trim().toLowerCase().split(/[-_]/)[0];
  const map: Record<string, string> = {
    id: 'Indonesia',
    ind: 'Indonesia',
    en: 'Inggris',
    eng: 'Inggris',
    ko: 'Korea',
    kor: 'Korea',
    ja: 'Jepang',
    jpn: 'Jepang',
    zh: 'Mandarin',
    zho: 'Mandarin',
    es: 'Spanyol',
    fr: 'Prancis',
    de: 'Jerman',
    hi: 'Hindi',
    th: 'Thailand',
    tl: 'Tagalog',
    ms: 'Melayu',
  };
  const base = map[code] || String(rawLabel || '').trim() || 'Indonesia';
  return /\(default\)/i.test(base) ? base : `${base} (Default)`;
}

function getSubtitlePriority(sub: { language?: string; languageCode?: string }): number {
  const code = String(sub.languageCode || '').toLowerCase();
  const name = String(sub.language || '').toLowerCase();
  if (code.startsWith('id') || code === 'ind' || name.includes('indo')) return 0;
  if (code.startsWith('en') || code === 'eng' || name.includes('english') || name.includes('inggris')) return 1;
  if (code.startsWith('ms') || name.includes('melayu') || name.includes('malay')) return 2;
  return 3;
}

function getOfflineItemDir(mediaKey: string): Directory {
  return new Directory(Paths.document, 'fx_offline', sanitizeKey(mediaKey));
}

function deleteItemDirSafely(mediaKey: string): void {
  if (Platform.OS === 'web') return;
  try {
    const dir = getOfflineItemDir(mediaKey);
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // Abaikan jika sudah terhapus
  }
}

const DEFAULT_UPSTREAM_HEADERS: Record<string, string> = {
  Referer: 'https://vidlink.pro/',
  Origin: 'https://vidlink.pro',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
  Accept: '*/*',
};

function decodeBase64Url(input: string): string {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  if (typeof globalThis.atob === 'function') {
    return globalThis.atob(padded);
  }
  return '';
}

function resolveDirectCdnTarget(
  proxyOrUrl: string,
): { url: string; headers: Record<string, string> } | null {
  try {
    const match = proxyOrUrl.match(/\/api\/proxy\/([^/?]+)(\/[^?]*)?(\?.*)?$/);
    if (!match) return null;
    const rawJson = decodeBase64Url(match[1]);
    if (!rawJson) return null;
    const cfg = JSON.parse(rawJson) as {
      origin?: string;
      headers?: Record<string, string>;
    };
    if (!cfg?.origin || !/^https?:\/\//i.test(cfg.origin)) return null;
    const pathPart = match[2] || '/';
    const searchPart = match[3] || '';
    const mergedHeaders: Record<string, string> = {
      ...DEFAULT_UPSTREAM_HEADERS,
      ...(cfg.headers || {}),
    };
    return {
      url: `${cfg.origin}${pathPart}${searchPart}`,
      headers: mergedHeaders,
    };
  } catch {
    return null;
  }
}

function isTransientNetworkError(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err).toLowerCase();
  return (
    msg.includes('unknownhostexception') ||
    msg.includes('unable to resolve host') ||
    msg.includes('enotfound') ||
    msg.includes('eai_again') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('network') ||
    msg.includes('socket') ||
    msg.includes('connection')
  );
}

function humanizeDownloadError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (lower.includes('unknownhostexception') || lower.includes('unable to resolve host')) {
    return 'Gagal menghubungi server unduhan (DNS tidak merespons). Cek koneksi internet atau matikan VPN/Private DNS sebentar lalu coba lagi.';
  }
  if (lower.includes('timeout') || lower.includes('timed out')) {
    return 'Koneksi ke server unduhan terlalu lama (timeout). Pastikan internet stabil lalu coba lagi.';
  }
  if (lower.includes('404')) {
    return 'Endpoint unduhan tidak ditemukan di server. Pastikan server backend sudah terbaru.';
  }
  if (lower.includes('403') || lower.includes('401')) {
    return 'Akses unduhan ditolak atau sesi login kedaluwarsa. Silakan coba lagi.';
  }
  if (lower.includes('no space') || lower.includes('enospc')) {
    return 'Ruang penyimpanan perangkat tidak cukup untuk menyelesaikan unduhan.';
  }
  return raw || 'Gagal mengunduh video offline.';
}

interface DownloadState {
  items: MobileDownloadItem[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  startDownload: (params: {
    id: number;
    mediaType: MediaType;
    season?: number;
    episode?: number;
    title: string;
    posterPath?: string | null;
    backdropPath?: string | null;
    ageRating?: string;
    quality?: '480p' | '720p' | '1080p';
  }) => Promise<void>;
  cancelOrRemove: (mediaKey: string) => void;
  removeMany: (mediaKeys: string[]) => void;
}

const activeAbortFlags = new Map<string, { aborted: boolean }>();

function persistItems(items: MobileDownloadItem[]) {
  const saveable = items.filter((x) => x.status === 'completed' || x.status === 'error');
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saveable)).catch(() => {});
}

export const useDownloadStore = create<DownloadState>((set, get) => ({
  items: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MobileDownloadItem[];
        if (Array.isArray(parsed)) {
          const verified = parsed.filter((item) => {
            if (Platform.OS === 'web') return false;
            if (item.status === 'completed' && item.manifestUri) {
              try {
                return new File(item.manifestUri).exists;
              } catch {
                return false;
              }
            }
            return item.status === 'error';
          });
          set({ items: verified, hydrated: true });
          return;
        }
      }
    } catch {}
    set({ hydrated: true });
  },

  startDownload: async (params) => {
    if (!isOfflineDownloadSupportedMobile()) {
      throw new Error('Unduhan hanya tersedia di aplikasi Android/iOS, bukan versi web.');
    }

    const season = Math.max(1, Math.floor(params.season ?? 1));
    const episode = Math.max(1, Math.floor(params.episode ?? 1));
    const mediaKey =
      params.mediaType === 'movie'
        ? `movie:${params.id}`
        : `tv:${params.id}:s${season}e${episode}`;

    const prevFlag = activeAbortFlags.get(mediaKey);
    if (prevFlag) prevFlag.aborted = true;
    const cancelToken = { aborted: false };
    activeAbortFlags.set(mediaKey, cancelToken);

    const placeholder: MobileDownloadItem = {
      mediaKey,
      id: params.id,
      mediaType: params.mediaType,
      season,
      episode,
      title: params.title,
      posterPath: params.posterPath ?? null,
      backdropPath: params.backdropPath ?? null,
      qualityLabel: params.quality ?? '720p',
      ageRating: params.ageRating ?? '13+',
      totalSegments: 0,
      downloadedSegments: 0,
      sizeBytes: 0,
      progress: 1,
      status: 'downloading',
      createdAt: Date.now(),
    };

    set((state) => ({
      items: [placeholder, ...state.items.filter((x) => x.mediaKey !== mediaKey)],
    }));

    try {
      const plan = await requestMobileDownloadPlan({
        id: params.id,
        mediaType: params.mediaType === 'movie' ? 'movie' : 'tv',
        season,
        episode,
        quality: params.quality ?? '720p',
        lang: 'id',
      });

      if (cancelToken.aborted) {
        deleteItemDirSafely(mediaKey);
        return;
      }

      if (!plan.video?.segments?.length) {
        throw new Error('Daftar segmen video tidak tersedia untuk diunduh.');
      }

      const baseUrl = String(plan.streamBaseUrl || '').replace(/\/+$/, '');
      const rootDir = getOfflineItemDir(mediaKey);
      const videoDir = new Directory(rootDir, 'v');
      const audioDir = new Directory(rootDir, 'a');
      const subDir = new Directory(rootDir, 's');

      if (rootDir.exists) rootDir.delete();
      videoDir.create({ intermediates: true, idempotent: true });
      audioDir.create({ intermediates: true, idempotent: true });
      subDir.create({ intermediates: true, idempotent: true });

      const jobs: Array<{ url: string; dest: File }> = [];
      const toAbsolute = (u: string) => (u.startsWith('http') ? u : `${baseUrl}${u}`);

      if (plan.video.initUrl) {
        jobs.push({ url: toAbsolute(plan.video.initUrl), dest: new File(videoDir, 'init.fxseg') });
      }
      plan.video.segments.forEach((u, i) => {
        jobs.push({
          url: toAbsolute(u),
          dest: new File(videoDir, `${String(i).padStart(5, '0')}.fxseg`),
        });
      });

      if (plan.audio?.initUrl) {
        jobs.push({ url: toAbsolute(plan.audio.initUrl), dest: new File(audioDir, 'init.fxseg') });
      }
      if (Array.isArray(plan.audio?.segments)) {
        plan.audio.segments.forEach((u, i) => {
          jobs.push({
            url: toAbsolute(u),
            dest: new File(audioDir, `${String(i).padStart(5, '0')}.fxseg`),
          });
        });
      }

      const savedSubs: MobileSavedSubtitle[] = [];
      if (Array.isArray(plan.subtitles)) {
        const prioritizedSubs = [...plan.subtitles]
          .filter((s) => Boolean(s?.proxyUrl))
          .sort((a, b) => getSubtitlePriority(a) - getSubtitlePriority(b))
          .slice(0, 6);
        prioritizedSubs.forEach((s, i) => {
          const dest = new File(subDir, `sub_${i}.vtt`);
          jobs.push({ url: toAbsolute(s.proxyUrl), dest });
          savedSubs.push({
            language: s.language,
            languageCode: s.languageCode,
            uri: dest.uri,
          });
        });
      }

      const audioLabel = formatAudioTrackLabel(
        plan.audio?.lang || plan.audioTrack?.lang,
        plan.audioTrack?.label,
      );

      const qualityLabel = plan.selectedQuality?.height ? `${plan.selectedQuality.height}p` : '720p';
      const total = jobs.length;

      set((state) => ({
        items: state.items.map((x) =>
          x.mediaKey === mediaKey
            ? {
                ...x,
                qualityLabel,
                streamType: plan.streamType,
                durationSec: plan.durationSec,
                totalSegments: total,
                downloadedSegments: 0,
                progress: 2,
              }
            : x,
        ),
      }));

      let cursor = 0;
      let completed = 0;
      let totalBytes = 0;
      let directBlocked = false;
      const concurrency = Math.min(6, total);

      const worker = async () => {
        while (cursor < total) {
          if (cancelToken.aborted) return;
          const idx = cursor;
          cursor += 1;
          const job = jobs[idx];
          const direct = !directBlocked ? resolveDirectCdnTarget(job.url) : null;

          // Unduh langsung dari CDN upstream (6x+ lebih cepat & bebas bottleneck Vercel proxy),
          // otomatis fallback ke proxy jika CDN menolak akses langsung.
          let downloaded: File | null = null;
          let lastErr: unknown = null;
          for (let attempt = 0; attempt < 5; attempt += 1) {
            if (cancelToken.aborted) return;
            const useDirect = Boolean(direct && !directBlocked && attempt < 2);
            const targetUrl = useDirect && direct ? direct.url : job.url;
            const targetOpts =
              useDirect && direct
                ? { idempotent: true, headers: direct.headers }
                : { idempotent: true };
            try {
              downloaded = await File.downloadFileAsync(targetUrl, job.dest, targetOpts);
              if ((downloaded.size || 0) <= 0) {
                throw new Error('Segmen unduhan kosong.');
              }
              break;
            } catch (e) {
              lastErr = e;
              const msg = String(e instanceof Error ? e.message : e).toLowerCase();
              if (useDirect && (msg.includes('403') || msg.includes('401') || msg.includes('denied'))) {
                directBlocked = true;
                continue;
              }
              const baseDelay = isTransientNetworkError(e) ? 700 : 350;
              const delayMs = Math.min(5000, baseDelay * Math.pow(2, attempt));
              await new Promise((r) => setTimeout(r, delayMs));
            }
          }
          if (!downloaded) {
            throw lastErr ?? new Error('Gagal mengunduh segmen video.');
          }

          totalBytes += downloaded.size || 0;
          completed += 1;

          if (completed === total || completed % 8 === 0) {
            const pct = Math.min(99, Math.max(2, Math.round((completed / total) * 100)));
            set((state) => ({
              items: state.items.map((x) =>
                x.mediaKey === mediaKey
                  ? {
                      ...x,
                      downloadedSegments: completed,
                      sizeBytes: totalBytes,
                      progress: pct,
                    }
                  : x,
              ),
            }));
          }
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => worker()));

      if (cancelToken.aborted) {
        deleteItemDirSafely(mediaKey);
        return;
      }

      const manifestName = plan.streamType === 'dash' ? 'manifest.mpd' : 'manifest.m3u8';
      const manifestContent =
        plan.streamType === 'dash'
          ? buildLocalDashManifest(plan, rootDir.uri)
          : buildLocalHlsManifest(plan);

      const manifestFile = new File(rootDir, manifestName);
      manifestFile.create({ overwrite: true, intermediates: true });
      manifestFile.write(manifestContent);

      activeAbortFlags.delete(mediaKey);

      set((state) => {
        const next = state.items.map((x) =>
          x.mediaKey === mediaKey
            ? {
                ...x,
                streamType: plan.streamType,
                manifestUri: manifestFile.uri,
                durationSec: plan.durationSec,
                audioLabel,
                subtitles: savedSubs,
                downloadedSegments: total,
                totalSegments: total,
                sizeBytes: totalBytes,
                progress: 100,
                status: 'completed' as const,
              }
            : x,
        );
        persistItems(next);
        return { items: next };
      });
    } catch (err) {
      activeAbortFlags.delete(mediaKey);
      if (cancelToken.aborted) {
        deleteItemDirSafely(mediaKey);
        return;
      }
      deleteItemDirSafely(mediaKey);
      const msg = humanizeDownloadError(err);
      set((state) => {
        const next = state.items.map((x) =>
          x.mediaKey === mediaKey
            ? { ...x, status: 'error' as const, progress: 0, sizeBytes: 0, downloadedSegments: 0, error: msg }
            : x,
        );
        persistItems(next);
        return { items: next };
      });
      throw new Error(msg);
    }
  },

  cancelOrRemove: (mediaKey) => {
    const flag = activeAbortFlags.get(mediaKey);
    if (flag) {
      flag.aborted = true;
      activeAbortFlags.delete(mediaKey);
    }
    deleteItemDirSafely(mediaKey);
    set((state) => {
      const next = state.items.filter((x) => x.mediaKey !== mediaKey);
      persistItems(next);
      return { items: next };
    });
  },

  removeMany: (mediaKeys) => {
    const setKeys = new Set(mediaKeys);
    for (const k of mediaKeys) {
      const flag = activeAbortFlags.get(k);
      if (flag) {
        flag.aborted = true;
        activeAbortFlags.delete(k);
      }
      deleteItemDirSafely(k);
    }
    set((state) => {
      const next = state.items.filter((x) => !setKeys.has(x.mediaKey));
      persistItems(next);
      return { items: next };
    });
  },
}));
