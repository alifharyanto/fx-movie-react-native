import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { SAMPLE_CATALOG } from '@/constants/sampleCatalog';
import { apiDelete, apiGet, apiPut } from '@/services/api';
import {
  fetchTmdbHomeCatalog,
  fetchTmdbRecommended,
  searchTmdbMulti,
} from '@/services/tmdb';
import { VIDLINK_STORAGE_KEY } from '@/services/vidlink';
import type {
  EditorialShelf,
  MediaItem,
  VidlinkPlayerEventData,
  VidlinkProgressEntry,
  VidlinkProgressMap,
} from '@/types';

const WATCHLIST_KEY = '@fxmovie/watchlist';
const LIKES_KEY = '@fxmovie/likes';
const RATINGS_KEY = '@fxmovie/ratings';
const CATALOG_CACHE_KEY = '@fxmovie/catalog-cache';
const UNAVAILABLE_KEY = '@fxmovie/unavailable';

export type MediaRating = 'dislike' | 'like' | 'love';

function getProgressKey(mediaType: string, id: number): string {
  return `${mediaType}:${id}`;
}

interface CachedCatalog {
  featured: MediaItem | null;
  trending: MediaItem[];
  popularIndonesia: MediaItem[];
  popularMovies: MediaItem[];
  popularTv: MediaItem[];
  topSeries: MediaItem[];
  anime: MediaItem[];
  indonesian: MediaItem[];
  family: MediaItem[];
  genres: Record<string, MediaItem[]>;
  shelves?: EditorialShelf[];
}

/**
 * Merge aman untuk entry `MEDIA_DATA` Vidlink.pro agar tick awal `watched: 0`
 * saat iframe baru loading TIDAK PERNAH menimpa durasi tontonan lama yang valid!
 */
function mergeProgressEntry(
  existing: VidlinkProgressEntry | undefined,
  incoming: VidlinkProgressEntry,
): VidlinkProgressEntry {
  if (!existing) return incoming;

  const existingWatched = existing.progress?.watched ?? 0;
  const incomingWatched = incoming.progress?.watched ?? 0;
  const keepExistingMain = incomingWatched < 3 && existingWatched > 10;

  const mergedShowProgress: NonNullable<VidlinkProgressEntry['show_progress']> = {
    ...(existing.show_progress ?? {}),
  };

  if (incoming.show_progress) {
    for (const [epKey, epVal] of Object.entries(incoming.show_progress)) {
      const oldEp = mergedShowProgress[epKey];
      const oldW = oldEp?.progress?.watched ?? 0;
      const newW = epVal?.progress?.watched ?? 0;
      if (oldEp && newW < 3 && oldW > 10) {
        continue;
      }
      mergedShowProgress[epKey] = epVal;
    }
  }

  return {
    ...existing,
    ...incoming,
    progress: keepExistingMain ? existing.progress : incoming.progress,
    last_season_watched: keepExistingMain
      ? existing.last_season_watched ?? incoming.last_season_watched
      : incoming.last_season_watched ?? existing.last_season_watched,
    last_episode_watched: keepExistingMain
      ? existing.last_episode_watched ?? incoming.last_episode_watched
      : incoming.last_episode_watched ?? existing.last_episode_watched,
    show_progress:
      Object.keys(mergedShowProgress).length > 0 ? mergedShowProgress : undefined,
    last_updated: Math.max(existing.last_updated ?? 0, incoming.last_updated ?? Date.now()),
  };
}

interface MediaState {
  isHydrated: boolean;
  isLoadingCatalog: boolean;
  catalogLoadedFromBackend: boolean;

  featured: MediaItem | null;
  trending: MediaItem[];
  popularIndonesia: MediaItem[];
  popularMovies: MediaItem[];
  popularTv: MediaItem[];
  topSeries: MediaItem[];
  anime: MediaItem[];
  indonesian: MediaItem[];
  family: MediaItem[];
  genres: Record<string, MediaItem[]>;
  shelves: EditorialShelf[];
  recommendedList: MediaItem[];

  searchQuery: string;
  searchResults: MediaItem[];
  isSearching: boolean;
  searchError: string | null;

  watchlist: MediaItem[];
  likedKeys: string[];
  ratingsMap: Record<string, MediaRating>;
  unavailableKeys: string[];
  progressMap: VidlinkProgressMap;
  lastPlayerEvent: VidlinkPlayerEventData | null;

  hydrateMedia: () => Promise<void>;
  syncFromServer: () => Promise<void>;
  resetUserData: () => void;
  loadCatalog: (force?: boolean) => Promise<void>;
  loadRecommended: () => Promise<void>;
  searchMedia: (query: string) => Promise<void>;
  clearSearch: () => void;

  toggleWatchlist: (item: MediaItem) => void;
  removeFromWatchlist: (mediaType: string, id: number) => void;
  toggleLike: (mediaType: string, id: number) => void;
  setMediaRating: (mediaType: string, id: number, rating: MediaRating | null) => void;
  markUnavailable: (mediaType: string, id: number) => void;

  mergeVidlinkProgress: (incoming: VidlinkProgressMap) => void;
  flushProgressNow: () => void;
  removeProgressItem: (id: number | string) => void;
  recordPlayerEvent: (
    event: VidlinkPlayerEventData,
    meta?: {
      id: number;
      mediaType: 'movie' | 'tv' | 'anime';
      title: string;
      posterPath?: string | null;
      backdropPath?: string | null;
      season?: number;
      episode?: number;
    },
  ) => void;
  clearProgress: () => void;
}

function persistProgress(map: VidlinkProgressMap): void {
  const serialized = JSON.stringify(map);
  void AsyncStorage.setItem(VIDLINK_STORAGE_KEY, serialized).catch(() => {});
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(VIDLINK_STORAGE_KEY, serialized);
    } catch {
      // Abaikan jika localStorage diblokir
    }
  }
}

let progressSyncTimer: ReturnType<typeof setTimeout> | null = null;
const pendingProgressKeys = new Set<string>();

export function flushApkProgressSyncNow(getMap: () => VidlinkProgressMap): void {
  if (progressSyncTimer) {
    clearTimeout(progressSyncTimer);
    progressSyncTimer = null;
  }
  const batch: VidlinkProgressMap = {};
  const current = getMap();
  for (const key of pendingProgressKeys) {
    if (current[key]) batch[key] = current[key];
  }
  pendingProgressKeys.clear();
  if (Object.keys(batch).length > 0) {
    void apiPut('/movies/me/progress', { progressMap: batch }).catch(() => {});
  }
}

function queueProgressSync(mediaId: string, _getMap: () => VidlinkProgressMap): void {
  // Simpan terus di AsyncStorage/localStorage saat menonton; flush ke DB saat keluar player
  pendingProgressKeys.add(mediaId);
}

export const useMediaStore = create<MediaState>((set, get) => ({
  isHydrated: false,
  isLoadingCatalog: false,
  catalogLoadedFromBackend: false,

  featured: SAMPLE_CATALOG[0],
  trending: SAMPLE_CATALOG,
  popularIndonesia: SAMPLE_CATALOG,
  popularMovies: SAMPLE_CATALOG.filter((item) => item.mediaType === 'movie'),
  popularTv: SAMPLE_CATALOG.filter((item) => item.mediaType === 'tv'),
  topSeries: [],
  anime: SAMPLE_CATALOG.filter((item) => item.mediaType === 'anime'),
  indonesian: [],
  family: [],
  genres: {},
  shelves: [],
  recommendedList: SAMPLE_CATALOG,

  searchQuery: '',
  searchResults: [],
  isSearching: false,
  searchError: null,

  watchlist: [],
  likedKeys: [],
  ratingsMap: {},
  unavailableKeys: [],
  progressMap: {},
  lastPlayerEvent: null,

  hydrateMedia: async () => {
    try {
      const [
        savedWatchlist,
        savedLikes,
        savedRatings,
        savedUnavailable,
        savedProgress,
        savedCatalog,
      ] = await Promise.all([
        AsyncStorage.getItem(WATCHLIST_KEY),
        AsyncStorage.getItem(LIKES_KEY),
        AsyncStorage.getItem(RATINGS_KEY),
        AsyncStorage.getItem(UNAVAILABLE_KEY),
        AsyncStorage.getItem(VIDLINK_STORAGE_KEY),
        AsyncStorage.getItem(CATALOG_CACHE_KEY),
      ]);

      let progressMap: VidlinkProgressMap = {};
      if (savedProgress) {
        progressMap = JSON.parse(savedProgress) as VidlinkProgressMap;
      } else if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        const rawWeb = window.localStorage.getItem(VIDLINK_STORAGE_KEY);
        if (rawWeb) {
          progressMap = JSON.parse(rawWeb) as VidlinkProgressMap;
        }
      }

      const cached = savedCatalog ? (JSON.parse(savedCatalog) as Partial<CachedCatalog>) : null;

      set({
        watchlist: savedWatchlist ? (JSON.parse(savedWatchlist) as MediaItem[]) : [],
        likedKeys: savedLikes ? (JSON.parse(savedLikes) as string[]) : [],
        ratingsMap: savedRatings
          ? (JSON.parse(savedRatings) as Record<string, MediaRating>)
          : {},
        unavailableKeys: savedUnavailable
          ? (JSON.parse(savedUnavailable) as string[])
          : [],
        progressMap,
        ...(cached && cached.trending && cached.trending.length > 0
          ? {
              featured: cached.featured ?? cached.trending[0],
              trending: cached.trending,
              popularIndonesia: cached.popularIndonesia ?? cached.trending.slice(0, 10),
              popularMovies: cached.popularMovies ?? [],
              popularTv: cached.popularTv ?? [],
              topSeries: cached.topSeries ?? [],
              anime: cached.anime ?? [],
              indonesian: cached.indonesian ?? [],
              family: cached.family ?? [],
              genres: cached.genres ?? {},
              shelves: cached.shelves ?? [],
            }
          : {}),
        isHydrated: true,
      });
    } catch {
      set({ isHydrated: true });
    }
  },

  loadCatalog: async (force = false) => {
    if (get().isLoadingCatalog && !force) return;
    set({ isLoadingCatalog: true });

    try {
      const catalog = await fetchTmdbHomeCatalog();
      const nextCache: CachedCatalog = {
        featured: catalog.featured ?? SAMPLE_CATALOG[0],
        trending: catalog.trending.length > 0 ? catalog.trending : SAMPLE_CATALOG,
        popularIndonesia:
          catalog.popularIndonesia && catalog.popularIndonesia.length > 0
            ? catalog.popularIndonesia
            : catalog.trending.slice(0, 10),
        popularMovies: catalog.popularMovies,
        popularTv: catalog.popularTv,
        topSeries: catalog.topSeries ?? [],
        anime: catalog.anime,
        indonesian: catalog.indonesian,
        family: catalog.family,
        genres: catalog.genres ?? {},
        shelves: Array.isArray(catalog.shelves) ? catalog.shelves : [],
      };

      set({
        catalogLoadedFromBackend: true,
        ...nextCache,
      });

      void AsyncStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(nextCache)).catch(() => {});
    } catch {
      // Tetap pertahankan cache poster & metadata lokal saat offline
      set({ catalogLoadedFromBackend: false });
    } finally {
      set({ isLoadingCatalog: false });
    }
  },

  loadRecommended: async () => {
    try {
      const items = await fetchTmdbRecommended();
      if (items.length > 0) {
        set({ recommendedList: items });
      }
    } catch {
      // Fallback otomatis ke trending + popular bila endpoint belum tersedia
      const s = get();
      const combined = [...s.trending, ...s.popularMovies, ...s.popularTv];
      const seen = new Set<string>();
      const deduped: MediaItem[] = [];
      for (const item of combined) {
        const k = `${item.mediaType}:${item.id}`;
        if (!seen.has(k)) {
          seen.add(k);
          deduped.push(item);
        }
      }
      if (deduped.length > 0) {
        set({ recommendedList: deduped.slice(0, 50) });
      }
    }
  },

  searchMedia: async (query) => {
    const trimmed = query.trim();
    set({ searchQuery: query, searchError: null });

    if (!trimmed) {
      set({ searchResults: [], isSearching: false });
      return;
    }

    set({ isSearching: true });
    try {
      const results = await searchTmdbMulti(trimmed);
      set({ searchResults: results });
    } catch {
      const q = trimmed.toLowerCase();
      const filtered = get().trending.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.overview.toLowerCase().includes(q),
      );
      set({ searchResults: filtered });
    } finally {
      set({ isSearching: false });
    }
  },

  clearSearch: () => set({ searchQuery: '', searchResults: [], searchError: null }),

  syncFromServer: async () => {
    try {
      const { data } = await apiGet<{
        watchlist: MediaItem[];
        ratingsMap: Record<string, MediaRating>;
        likedKeys: string[];
        progressMap: VidlinkProgressMap;
      }>('/movies/me/sync');

      const localProgress = get().progressMap;
      const mergedProgress: VidlinkProgressMap = { ...localProgress };
      for (const [k, entry] of Object.entries(data.progressMap ?? {})) {
        if (!entry || typeof entry !== 'object') continue;
        mergedProgress[k] = mergeProgressEntry(localProgress[k], entry);
      }

      const localWatchlist = get().watchlist;
      const remoteWatchlist = Array.isArray(data.watchlist) ? data.watchlist : [];
      const seenWl = new Set<string>();
      const mergedWatchlist: MediaItem[] = [];
      for (const item of [...remoteWatchlist, ...localWatchlist]) {
        const k = `${item.mediaType}:${item.id}`;
        if (!seenWl.has(k)) {
          seenWl.add(k);
          mergedWatchlist.push(item);
        }
      }

      const mergedRatings: Record<string, MediaRating> = {
        ...get().ratingsMap,
        ...(data.ratingsMap ?? {}),
      };
      const mergedLiked = Array.from(
        new Set([...(data.likedKeys ?? []), ...get().likedKeys]),
      );

      set({
        watchlist: mergedWatchlist,
        ratingsMap: mergedRatings,
        likedKeys: mergedLiked,
        progressMap: mergedProgress,
      });

      void AsyncStorage.setItem(WATCHLIST_KEY, JSON.stringify(mergedWatchlist)).catch(() => {});
      void AsyncStorage.setItem(RATINGS_KEY, JSON.stringify(mergedRatings)).catch(() => {});
      void AsyncStorage.setItem(LIKES_KEY, JSON.stringify(mergedLiked)).catch(() => {});
      persistProgress(mergedProgress);
    } catch {
      // Tetap gunakan cache lokal saat offline
    }
  },

  resetUserData: () => {
    if (progressSyncTimer) clearTimeout(progressSyncTimer);
    pendingProgressKeys.clear();
    set({
      watchlist: [],
      likedKeys: [],
      ratingsMap: {},
      progressMap: {},
      lastPlayerEvent: null,
    });
    void AsyncStorage.multiRemove([
      WATCHLIST_KEY,
      LIKES_KEY,
      RATINGS_KEY,
      VIDLINK_STORAGE_KEY,
    ]).catch(() => {});
  },

  toggleWatchlist: (item) => {
    const current = get().watchlist;
    const exists = current.some(
      (x) => x.id === item.id && x.mediaType === item.mediaType,
    );
    const next = exists
      ? current.filter((x) => !(x.id === item.id && x.mediaType === item.mediaType))
      : [item, ...current];
    set({ watchlist: next });
    void AsyncStorage.setItem(WATCHLIST_KEY, JSON.stringify(next)).catch(() => {});
    if (exists) {
      void apiDelete(`/movies/me/watchlist/${item.mediaType}/${item.id}`).catch(() => {});
    } else {
      void apiPut('/movies/me/watchlist', {
        mediaType: item.mediaType,
        id: item.id,
        item,
      }).catch(() => {});
    }
  },

  removeFromWatchlist: (mediaType, id) => {
    const next = get().watchlist.filter(
      (x) => !(x.id === id && x.mediaType === mediaType),
    );
    set({ watchlist: next });
    void AsyncStorage.setItem(WATCHLIST_KEY, JSON.stringify(next)).catch(() => {});
    void apiDelete(`/movies/me/watchlist/${mediaType}/${id}`).catch(() => {});
  },

  toggleLike: (mediaType, id) => {
    const key = getProgressKey(mediaType, id);
    const current = get().likedKeys;
    const isCurrentlyLiked = current.includes(key);
    const next = isCurrentlyLiked
      ? current.filter((k) => k !== key)
      : [...current, key];
    const nextRatings = { ...get().ratingsMap };
    const nextRatingValue: MediaRating | null = isCurrentlyLiked ? null : 'like';
    if (isCurrentlyLiked) {
      delete nextRatings[key];
    } else {
      nextRatings[key] = 'like';
    }
    set({ likedKeys: next, ratingsMap: nextRatings });
    void AsyncStorage.setItem(LIKES_KEY, JSON.stringify(next)).catch(() => {});
    void AsyncStorage.setItem(RATINGS_KEY, JSON.stringify(nextRatings)).catch(() => {});
    void apiPut('/movies/me/ratings', {
      mediaType,
      id,
      rating: nextRatingValue,
    }).catch(() => {});
  },

  setMediaRating: (mediaType, id, rating) => {
    const key = getProgressKey(mediaType, id);
    const nextRatings = { ...get().ratingsMap };
    if (rating === null) {
      delete nextRatings[key];
    } else {
      nextRatings[key] = rating;
    }

    const likedSet = new Set(get().likedKeys);
    if (rating === 'like' || rating === 'love') {
      likedSet.add(key);
    } else {
      likedSet.delete(key);
    }
    const nextLiked = Array.from(likedSet);

    set({ ratingsMap: nextRatings, likedKeys: nextLiked });
    void AsyncStorage.setItem(RATINGS_KEY, JSON.stringify(nextRatings)).catch(() => {});
    void AsyncStorage.setItem(LIKES_KEY, JSON.stringify(nextLiked)).catch(() => {});
    void apiPut('/movies/me/ratings', { mediaType, id, rating }).catch(() => {});
  },

  markUnavailable: (mediaType, id) => {
    const key = getProgressKey(mediaType, id);
    const current = get().unavailableKeys;
    if (current.includes(key)) return;
    const next = [...current, key];
    set({ unavailableKeys: next });
    void AsyncStorage.setItem(UNAVAILABLE_KEY, JSON.stringify(next)).catch(() => {});
  },

  removeProgressItem: (id) => {
    const nextMap = { ...get().progressMap };
    delete nextMap[String(id)];
    set({ progressMap: nextMap });
    persistProgress(nextMap);
    void apiDelete(`/movies/me/progress/${encodeURIComponent(String(id))}`).catch(() => {});
  },

  mergeVidlinkProgress: (incoming) => {
    const current = get().progressMap;
    const merged: VidlinkProgressMap = { ...current };

    for (const [key, entry] of Object.entries(incoming)) {
      if (!entry || typeof entry !== 'object') continue;
      merged[key] = mergeProgressEntry(current[key], entry);
      queueProgressSync(key, () => get().progressMap);
    }

    set({ progressMap: merged });
    persistProgress(merged);
  },

  flushProgressNow: () => {
    flushApkProgressSyncNow(() => get().progressMap);
  },

  recordPlayerEvent: (event, meta) => {
    set({ lastPlayerEvent: event });
    if (!meta || event.duration <= 0) return;

    const idKey = String(meta.id);
    const existing = get().progressMap[idKey];
    const now = Date.now();
    const seasonStr = String(meta.season ?? event.season ?? 1);
    const episodeStr = String(meta.episode ?? event.episode ?? 1);
    const epKey = `s${seasonStr}e${episodeStr}`;

    const existingWatched =
      meta.mediaType !== 'movie'
        ? (existing?.show_progress?.[epKey]?.progress?.watched ??
          (existing?.last_season_watched === seasonStr &&
          existing?.last_episode_watched === episodeStr
            ? existing?.progress?.watched ?? 0
            : 0))
        : (existing?.progress?.watched ?? 0);

    // Jangan timpa progres lama yang valid (> 10s) dengan tick awal < 3s
    if (event.currentTime < 3 && existingWatched > 10) {
      return;
    }

    const nextEntry: VidlinkProgressEntry = {
      id: meta.id,
      type: meta.mediaType,
      title: meta.title || existing?.title || 'Tayangan',
      poster_path: meta.posterPath ?? existing?.poster_path ?? null,
      backdrop_path: meta.backdropPath ?? existing?.backdrop_path ?? null,
      progress: {
        watched: event.currentTime,
        duration: event.duration,
      },
      ...(meta.mediaType !== 'movie'
        ? {
            last_season_watched: seasonStr,
            last_episode_watched: episodeStr,
            show_progress: {
              ...(existing?.show_progress ?? {}),
              [epKey]: {
                season: seasonStr,
                episode: episodeStr,
                progress: {
                  watched: event.currentTime,
                  duration: event.duration,
                },
              },
            },
          }
        : {}),
      last_updated: now,
    };

    const nextMap: VidlinkProgressMap = {
      ...get().progressMap,
      [idKey]: nextEntry,
    };
    set({ progressMap: nextMap });
    persistProgress(nextMap);
    queueProgressSync(idKey, () => get().progressMap);
  },

  clearProgress: () => {
    set({ progressMap: {}, lastPlayerEvent: null });
    void AsyncStorage.removeItem(VIDLINK_STORAGE_KEY).catch(() => {});
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(VIDLINK_STORAGE_KEY);
      } catch {
        // Abaikan
      }
    }
  },
}));
