export type MediaType = 'movie' | 'tv' | 'anime';
export type ContentFilter = 'all' | 'movie' | 'tv' | 'anime' | 'indonesia' | 'family';
export type AnimeAudioType = 'sub' | 'dub';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  hasPassword?: boolean;
  hasGoogleLinked?: boolean;
  timezone: string;
}

export interface MediaItem {
  id: number;
  mediaType: MediaType;
  /** Khusus anime bila diputar lewat Vidlink /anime/{malId}/{ep}/{sub|dub} */
  malId?: number;
  title: string;
  originalTitle?: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  year: string;
  voteAverage: number;
  genreIds: number[];
  originalLanguage?: string;
  originCountry?: string[];
  adult?: boolean;
  popularity?: number;
}

export interface GenreInfo {
  id: number;
  name: string;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
}

export interface VideoTrailer {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
}

export interface SeasonSummary {
  id: number;
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate?: string;
  overview?: string;
  posterPath?: string | null;
}

export interface EpisodeItem {
  id: number;
  episodeNumber: number;
  seasonNumber: number;
  name: string;
  overview: string;
  stillPath: string | null;
  runtime: number | null;
  airDate?: string;
}

export interface MediaDetail extends MediaItem {
  contentRating?: string;
  contentAdvisory?: string;
  originCountries?: string[];
  moodTags?: string[];
  tagline?: string;
  runtime?: number | null;
  numberOfSeasons?: number;
  numberOfEpisodes?: number;
  status?: string;
  genres: GenreInfo[];
  cast: CastMember[];
  directors: string[];
  writers?: string[];
  videos: VideoTrailer[];
  seasons: SeasonSummary[];
  recommendations: MediaItem[];
  available?: boolean;
  unavailableReason?: 'unreleased' | 'not_found';
}

export interface EditorialShelf {
  key: string;
  title: string;
  badgeLabel?: string;
  showRank?: boolean;
  aiCurated?: boolean;
  aiReason?: string;
  items: MediaItem[];
}

export interface AiGenreOption {
  id: string;
  label: string;
  emoji: string;
  description: string;
  mediaType: 'movie' | 'tv' | 'mixed';
  genreIds: number[];
  originCountry?: string;
}

export interface VidlinkProgressEntry {
  id: number;
  type: 'movie' | 'tv' | 'anime';
  title: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  progress?: {
    watched: number;
    duration: number;
  };
  last_season_watched?: string;
  last_episode_watched?: string;
  show_progress?: Record<
    string,
    {
      season: string;
      episode: string;
      progress: {
        watched: number;
        duration: number;
      };
    }
  >;
  last_updated?: number;
}

export type VidlinkProgressMap = Record<string, VidlinkProgressEntry>;

export type VidlinkPlayerEventType = 'play' | 'pause' | 'seeked' | 'ended' | 'timeupdate';

export interface VidlinkPlayerEventData {
  event: VidlinkPlayerEventType;
  currentTime: number;
  duration: number;
  mtmdbId?: number;
  tmdbId?: number;
  mediaType?: 'movie' | 'tv' | 'anime';
  season?: number;
  episode?: number;
}

export type VidlinkMessage =
  | { type: 'MEDIA_DATA'; data: VidlinkProgressMap }
  | { type: 'PLAYER_EVENT'; data: VidlinkPlayerEventData };
