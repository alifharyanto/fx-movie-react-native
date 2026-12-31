import type {
  AnimeAudioType,
  MediaType,
  VidlinkMessage,
  VidlinkPlayerEventData,
  VidlinkProgressMap,
} from '@/types';

export const VIDLINK_ORIGIN = 'https://vidlink.pro';
export const VIDLINK_STORAGE_KEY = 'vidLinkProgress';

export interface BuildVidlinkUrlParams {
  mediaType: MediaType;
  id: number | string;
  season?: number;
  episode?: number;
  audioType?: AnimeAudioType;
  fallback?: boolean;
  /** Posisi awal (dalam detik) agar lanjut otomatis dari durasi terakhir ditonton */
  startAt?: number;
  /** Tampilkan tombol Next Episode otomatis dari Vidlink (~90% durasi) */
  nextButton?: boolean;
  primaryColor?: string;
  secondaryColor?: string;
  iconColor?: string;
  icons?: 'vid' | 'default';
  showTitle?: boolean;
  autoplay?: boolean;
}

/**
 * Membangun URL embed Vidlink.pro sesuai dokumentasi resmi:
 * - Movie : https://vidlink.pro/movie/{tmdbId}
 * - TV    : https://vidlink.pro/tv/{tmdbId}/{season}/{episode}
 * - Anime : https://vidlink.pro/anime/{MALid}/{number}/{subOrDub}?fallback=true
 * Mendukung `startAt`, `nextbutton=true`, `icons=vid`, `title=false` sesuai dokumentasi.
 */
export function buildVidlinkUrl({
  mediaType,
  id,
  season = 1,
  episode = 1,
  audioType = 'sub',
  fallback = true,
  startAt,
  nextButton = true,
  primaryColor = 'E50914',
  secondaryColor = '2C2C36',
  iconColor = 'FFFFFF',
  icons = 'vid',
  showTitle = false,
  autoplay = true,
}: BuildVidlinkUrlParams): string {
  const safeId = encodeURIComponent(String(id).trim());
  const params = new URLSearchParams();

  if (mediaType === 'anime' && fallback) {
    params.set('fallback', 'true');
  }
  if (primaryColor) params.set('primaryColor', primaryColor);
  if (secondaryColor) params.set('secondaryColor', secondaryColor);
  if (iconColor) params.set('iconColor', iconColor);
  if (icons) params.set('icons', icons);
  params.set('title', showTitle ? 'true' : 'false');
  if (autoplay) params.set('autoplay', 'true');
  if (mediaType !== 'movie' && nextButton) {
    params.set('nextbutton', 'true');
  }
  if (typeof startAt === 'number' && Number.isFinite(startAt) && startAt >= 5) {
    params.set('startAt', String(Math.floor(startAt)));
  }

  const query = params.toString();
  const suffix = query ? `?${query}` : '';

  if (mediaType === 'tv') {
    const safeSeason = Math.max(1, Math.floor(Number(season) || 1));
    const safeEpisode = Math.max(1, Math.floor(Number(episode) || 1));
    return `${VIDLINK_ORIGIN}/tv/${safeId}/${safeSeason}/${safeEpisode}${suffix}`;
  }

  if (mediaType === 'anime') {
    const safeEpisode = Math.max(1, Math.floor(Number(episode) || 1));
    const safeAudio = audioType === 'dub' ? 'dub' : 'sub';
    return `${VIDLINK_ORIGIN}/anime/${safeId}/${safeEpisode}/${safeAudio}${suffix}`;
  }

  return `${VIDLINK_ORIGIN}/movie/${safeId}${suffix}`;
}

export function buildYouTubeTrailerUrl(youtubeKey: string): string {
  const safeKey = encodeURIComponent(youtubeKey.trim());
  return `https://www.youtube-nocookie.com/embed/${safeKey}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;
}

/**
 * Validasi & parsing payload postMessage dari origin https://vidlink.pro
 * (mendukung MEDIA_DATA dan PLAYER_EVENT sesuai dokumentasi).
 */
export function parseVidlinkPayload(raw: unknown): VidlinkMessage | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!obj || typeof obj !== 'object') return null;
  const candidate = obj as { type?: unknown; data?: unknown };

  if (candidate.type === 'MEDIA_DATA' && candidate.data && typeof candidate.data === 'object') {
    return {
      type: 'MEDIA_DATA',
      data: candidate.data as VidlinkProgressMap,
    };
  }

  if (candidate.type === 'PLAYER_EVENT' && candidate.data && typeof candidate.data === 'object') {
    const ev = candidate.data as Partial<VidlinkPlayerEventData>;
    const allowedEvents = new Set(['play', 'pause', 'seeked', 'ended', 'timeupdate']);
    if (typeof ev.event !== 'string' || !allowedEvents.has(ev.event)) {
      return null;
    }
    return {
      type: 'PLAYER_EVENT',
      data: {
        event: ev.event as VidlinkPlayerEventData['event'],
        currentTime: typeof ev.currentTime === 'number' ? ev.currentTime : 0,
        duration: typeof ev.duration === 'number' ? ev.duration : 0,
        mtmdbId: ev.mtmdbId,
        tmdbId: ev.tmdbId,
        mediaType: ev.mediaType,
        season: ev.season,
        episode: ev.episode,
      },
    };
  }

  return null;
}

/**
 * Ambil posisi waktu terakhir yang aman untuk dilanjutkan (detik) dari progressMap.
 */
export function getSavedStartTime(
  progressMap: VidlinkProgressMap,
  mediaType: MediaType,
  id: number | string,
  season = 1,
  episode = 1,
): number | undefined {
  const entry = progressMap[String(id)];
  if (!entry) return undefined;

  let watched = 0;
  let duration = 0;

  if (mediaType !== 'movie' && entry.show_progress) {
    const epKey = `s${season}e${episode}`;
    const epProg = entry.show_progress[epKey]?.progress;
    if (epProg) {
      watched = epProg.watched ?? 0;
      duration = epProg.duration ?? 0;
    } else if (
      entry.last_season_watched === String(season) &&
      entry.last_episode_watched === String(episode) &&
      entry.progress
    ) {
      watched = entry.progress.watched ?? 0;
      duration = entry.progress.duration ?? 0;
    }
  } else if (entry.progress) {
    watched = entry.progress.watched ?? 0;
    duration = entry.progress.duration ?? 0;
  }

  if (watched < 5) return undefined;
  // Jika sudah hampir tamat (> 95% atau sisa < 30 detik), mulai dari awal
  if (duration > 60 && duration - watched < 30) return undefined;
  return Math.floor(watched);
}

/**
 * Script injeksi WebView agar event MEDIA_DATA, PLAYER_EVENT, dan sentuhan user
 * diteruskan ke React Native, sekaligus memulihkan `vidLinkProgress` di localStorage.
 */
export function buildWebViewBridgeJs(initialProgressJson?: string): string {
  const safeJson = initialProgressJson
    ? JSON.stringify(initialProgressJson)
    : 'null';

  return `
(function() {
  try {
    var seed = ${safeJson};
    if (seed && window.localStorage && !window.localStorage.getItem('${VIDLINK_STORAGE_KEY}')) {
      window.localStorage.setItem('${VIDLINK_STORAGE_KEY}', seed);
    }
  } catch (e) {}

  if (window.__fxVidlinkBridgeInstalled) return true;
  window.__fxVidlinkBridgeInstalled = true;

  function emit(msg) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(msg));
      }
    } catch (e) {}
  }

  window.addEventListener('message', function(event) {
    try {
      if (event.origin !== '${VIDLINK_ORIGIN}') return;
      var payload = event.data;
      if (!payload || (payload.type !== 'MEDIA_DATA' && payload.type !== 'PLAYER_EVENT')) return;
      emit({ origin: event.origin, payload: payload });
    } catch (e) {}
  });

  // Teruskan interaksi layar/tap agar tombol kembali & judul muncul kembali
  window.addEventListener('touchstart', function() {
    emit({ origin: 'fx-local', payload: { type: 'USER_INTERACTION' } });
  }, { passive: true });
  window.addEventListener('click', function() {
    emit({ origin: 'fx-local', payload: { type: 'USER_INTERACTION' } });
  }, { passive: true });

  return true;
})();
`;
}

export function getEntryProgressStats(entry: {
  type?: string;
  last_season_watched?: string;
  last_episode_watched?: string;
  progress?: { watched: number; duration: number };
  show_progress?: Record<
    string,
    { season: string; episode: string; progress: { watched: number; duration: number } }
  >;
}): { watched: number; duration: number; percent: number } {
  let active = entry.progress;
  if (entry.type !== 'movie' && entry.show_progress) {
    const s = entry.last_season_watched;
    const e = entry.last_episode_watched;
    if (s && e && entry.show_progress[`s${s}e${e}`]?.progress) {
      active = entry.show_progress[`s${s}e${e}`].progress;
    }
  }
  const watched = active?.watched ?? 0;
  const duration = active?.duration ?? 0;
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(watched) || watched <= 0) {
    return { watched: 0, duration: 0, percent: 0 };
  }
  const rawPct = (watched / duration) * 100;
  const percent = Math.min(100, Math.max(0.5, Number(rawPct.toFixed(2))));
  return { watched, duration, percent };
}

export function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatRemainingMinutes(watched: number, duration: number): string {
  if (!duration || duration <= 0) return 'Lanjutkan';
  const remaining = Math.max(0, duration - watched);
  const mins = Math.ceil(remaining / 60);
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `Sisa ${h}j ${m}m` : `Sisa ${h}j`;
  }
  return mins <= 0 ? 'Selesai' : `Sisa ${mins}m`;
}
