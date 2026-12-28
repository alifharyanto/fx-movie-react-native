import { apiGet } from '@/services/api';
import { useSettingsStore } from '@/store/settingsStore';
import type { EditorialShelf, EpisodeItem, MediaDetail, MediaItem, MediaType } from '@/types';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

function getLangParam(): 'id-ID' | 'en-US' {
  return useSettingsStore.getState().language === 'en' ? 'en-US' : 'id-ID';
}

export function getTmdbImageUrl(
  path: string | null | undefined,
  size: 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original' = 'w500',
): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${TMDB_IMAGE_BASE}/${size}${clean}`;
}

export interface TmdbHomeCatalog {
  featured: MediaItem | null;
  trending: MediaItem[];
  popularIndonesia?: MediaItem[];
  popularMovies: MediaItem[];
  popularTv: MediaItem[];
  topSeries?: MediaItem[];
  anime: MediaItem[];
  indonesian: MediaItem[];
  family: MediaItem[];
  genres?: Record<string, MediaItem[]>;
  shelves?: EditorialShelf[];
}

export async function fetchTmdbHomeCatalog(): Promise<TmdbHomeCatalog> {
  const { data } = await apiGet<TmdbHomeCatalog>(
    `/movies/catalog?lang=${getLangParam()}`,
  );
  return data;
}

export async function fetchTmdbRecommended(): Promise<MediaItem[]> {
  const { data } = await apiGet<{ items: MediaItem[] }>(
    `/movies/recommended?lang=${getLangParam()}`,
  );
  return data.items ?? [];
}

export async function searchTmdbMulti(query: string): Promise<MediaItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const { data } = await apiGet<{ items: MediaItem[] }>(
    `/movies/search?q=${encodeURIComponent(trimmed)}&lang=${getLangParam()}`,
  );
  return data.items ?? [];
}

export async function fetchTmdbDetail(
  mediaType: MediaType,
  id: number,
): Promise<MediaDetail> {
  const endpointType = mediaType === 'tv' ? 'tv' : 'movie';
  const { data } = await apiGet<{ detail: MediaDetail }>(
    `/movies/${endpointType}/${id}?lang=${getLangParam()}`,
  );
  return data.detail;
}

export async function fetchTmdbSeasonEpisodes(
  tvId: number,
  seasonNumber: number,
): Promise<EpisodeItem[]> {
  const { data } = await apiGet<{ episodes: EpisodeItem[] }>(
    `/movies/tv/${tvId}/season/${seasonNumber}?lang=${getLangParam()}`,
  );
  return data.episodes ?? [];
}

export function formatRuntimeMinutes(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return '';
  const lang = useSettingsStore.getState().language;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hUnit = lang === 'en' ? 'h' : 'j';
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}${hUnit}`;
  return `${h}${hUnit} ${m}m`;
}
