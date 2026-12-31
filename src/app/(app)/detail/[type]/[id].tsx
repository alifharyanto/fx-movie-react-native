import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InlineTrailerPlayer } from '@/components/player/InlineTrailerPlayer';
import { buildCreditsDisplayMeta } from '@/lib/creditsMeta';
import { checkFxStreamAvailability } from '@/services/fxStream';
import { isOfflineDownloadSupportedMobile } from '@/services/offlineDownload';
import { useDownloadStore } from '@/store/downloadStore';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { LiquidGlass } from '@/components/ui/LiquidGlass';
import { MediaImage } from '@/components/ui/MediaImage';
import { SAMPLE_CATALOG } from '@/constants/sampleCatalog';
import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { useIsOnline } from '@/hooks/useIsOnline';
import {
  fetchTmdbDetail,
  fetchTmdbSeasonEpisodes,
  formatRuntimeMinutes,
} from '@/services/tmdb';
import { formatRemainingMinutes, getSavedStartTime } from '@/services/vidlink';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';
import type { EpisodeItem, MediaDetail, MediaItem, MediaType } from '@/types';

export default function DetailScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const language = useSettingsStore((s) => s.language);
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const isEn = language === 'en';
  const palette = useThemePalette();
  const isOnline = useIsOnline();
  const params = useLocalSearchParams<{
    type: string;
    id: string;
    title?: string;
    malId?: string;
  }>();

  const mediaType: MediaType =
    params.type === 'tv' ? 'tv' : params.type === 'anime' ? 'anime' : 'movie';
  const numericId = Number(params.id) || 0;
  const malId = params.malId
    ? Number(params.malId)
    : mediaType === 'anime'
      ? numericId
      : undefined;

  const isEpisodic = mediaType === 'tv' || mediaType === 'anime';

  const progressMap = useMediaStore((s) => s.progressMap);
  const watchlist = useMediaStore((s) => s.watchlist);
  const likedKeys = useMediaStore((s) => s.likedKeys);
  const unavailableKeys = useMediaStore((s) => s.unavailableKeys);
  const trending = useMediaStore((s) => s.trending);
  const toggleWatchlist = useMediaStore((s) => s.toggleWatchlist);
  const toggleLike = useMediaStore((s) => s.toggleLike);
  const syncFromServer = useMediaStore((s) => s.syncFromServer);

  useEffect(() => {
    void syncFromServer();
  }, [syncFromServer, numericId]);

  const [detail, setDetail] = useState<MediaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [castModalOpen, setCastModalOpen] = useState(false);
  const [trailerPlaying, setTrailerPlaying] = useState(false);
  const [trailerPausedByScroll, setTrailerPausedByScroll] = useState(false);
  const [selectedTrailerKey, setSelectedTrailerKey] = useState('');
  const [activeTab, setActiveTab] = useState<'episodes' | 'similar' | 'trailers'>(
    isEpisodic ? 'episodes' : 'similar',
  );

  useEffect(() => {
    setActiveTab(isEpisodic ? 'episodes' : 'similar');
    setTrailerPlaying(false);
    setTrailerPausedByScroll(false);
    setSelectedTrailerKey('');
  }, [isEpisodic, numericId]);

  const trailerList = useMemo(
    () => (detail?.videos ?? []).filter((v) => v.site === 'YouTube' && v.key),
    [detail?.videos],
  );

  const trailerKey = useMemo(() => {
    if (selectedTrailerKey && trailerList.some((v) => v.key === selectedTrailerKey)) {
      return selectedTrailerKey;
    }
    const yt =
      trailerList.find((v) => v.type === 'Trailer') ??
      trailerList[0];
    return yt?.key ?? '';
  }, [selectedTrailerKey, trailerList]);

  // Autoplay trailer langsung saat masuk halaman Detail (jika online & trailer tersedia)
  useEffect(() => {
    if (trailerKey && isOnline) {
      setTrailerPausedByScroll(false);
      setTrailerPlaying(true);
    } else {
      setTrailerPlaying(false);
    }
  }, [trailerKey, isOnline, numericId]);

  const savedInWatchlist = watchlist.some(
    (x) => x.id === numericId && x.mediaType === mediaType,
  );
  const isLiked = likedKeys.includes(`${mediaType}:${numericId}`);
  const progressEntry = progressMap[String(malId ?? numericId)];

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const fallbackSample = SAMPLE_CATALOG.find(
        (x) => x.id === numericId && x.mediaType === mediaType,
      );

      if (mediaType === 'anime') {
        if (active) {
          setDetail(
            fallbackSample
              ? {
                  ...fallbackSample,
                  genres: [],
                  cast: [],
                  directors: [],
                  videos: [],
                  seasons: [{ id: 1, seasonNumber: 1, name: `${t.detail.season} 1`, episodeCount: 12 }],
                  recommendations: trending.filter((x) => x.id !== numericId).slice(0, 12),
                  available: true,
                }
              : null,
          );
          setLoading(false);
        }
        return;
      }

      try {
        const fetched = await fetchTmdbDetail(mediaType, numericId);
        if (active) {
          setDetail(fetched);
          if (fetched.seasons.length > 0) {
            setSelectedSeason(fetched.seasons[0].seasonNumber);
          }
        }
      } catch {
        if (active) {
          const base = fallbackSample ?? trending.find((x) => x.id === numericId);
          setDetail(
            base
              ? {
                  ...base,
                  genres: [],
                  cast: [],
                  directors: [],
                  videos: [],
                  seasons:
                    mediaType === 'tv'
                      ? [{ id: 1, seasonNumber: 1, name: `${t.detail.season} 1`, episodeCount: 8 }]
                      : [],
                  recommendations: trending.filter((x) => x.id !== numericId).slice(0, 12),
                  available: true,
                }
              : null,
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [mediaType, numericId, malId, trending, t.detail.season]);

  useEffect(() => {
    if (mediaType !== 'tv' || !detail) return;
    let active = true;
    setLoadingEpisodes(true);
    fetchTmdbSeasonEpisodes(numericId, selectedSeason)
      .then((list) => {
        if (active) setEpisodes(list);
      })
      .catch(() => {
        if (active) setEpisodes([]);
      })
      .finally(() => {
        if (active) setLoadingEpisodes(false);
      });
    return () => {
      active = false;
    };
  }, [mediaType, numericId, selectedSeason, detail]);

  const [streamAvailability, setStreamAvailability] = useState<{
    available: boolean;
    reason?: string;
  }>({ available: true });

  useEffect(() => {
    if (!detail || !numericId || !isOnline) return;
    let active = true;
    setStreamAvailability({ available: true });
    checkFxStreamAvailability({
      mediaType,
      id: numericId,
      season: selectedSeason || 1,
      episode: 1,
      releaseDate: detail.releaseDate,
    })
      .then((res) => {
        if (!active) return;
        setStreamAvailability({
          available: Boolean(res.available),
          reason: res.reason,
        });
      })
      .catch(() => {
        // Jangan salah mengunci tombol jika backend sedang sibuk
      });
    return () => {
      active = false;
    };
  }, [detail, mediaType, numericId, selectedSeason, isOnline]);

  const isAvailable = streamAvailability.available;
  const canPlay = isOnline && isAvailable;

  const ageRating = detail?.contentRating?.trim() || (detail?.adult ? '18+' : '13+');
  const resumeSeason = Number(progressEntry?.last_season_watched) || selectedSeason || 1;
  const resumeEpisode = Number(progressEntry?.last_episode_watched) || 1;
  const mainEpTag = isEpisodic ? ` S${resumeSeason}:E${resumeEpisode}` : '';

  // Offline download terhubung ke Zustand downloadStore & halaman /downloads (hanya Android/iOS, bukan web)
  const canDownloadMobile = isOfflineDownloadSupportedMobile();
  const downloadItems = useDownloadStore((s) => s.items);
  const downloadHydrated = useDownloadStore((s) => s.hydrated);
  const hydrateDownloads = useDownloadStore((s) => s.hydrate);
  const startMobileDownload = useDownloadStore((s) => s.startDownload);
  const getMobileDownloadKey = (s: number, e: number) =>
    mediaType === 'movie' ? `movie:${numericId}` : `tv:${numericId}:s${s}e${e}`;
  const mobileDownloadKey = getMobileDownloadKey(resumeSeason, resumeEpisode);
  const activeDownload = downloadItems.find((x) => x.mediaKey === mobileDownloadKey);
  const [mobileDownloadError, setMobileDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (canDownloadMobile && !downloadHydrated) {
      void hydrateDownloads();
    }
  }, [canDownloadMobile, downloadHydrated, hydrateDownloads]);

  const handleMobileDownload = async (
    targetSeason = resumeSeason,
    targetEpisode = resumeEpisode,
  ) => {
    if (!detail || !canDownloadMobile) return;
    const targetKey = getMobileDownloadKey(targetSeason, targetEpisode);
    const existing = downloadItems.find((x) => x.mediaKey === targetKey);
    if (existing?.status === 'completed' && existing.manifestUri) {
      router.push({
        pathname: '/player/[type]/[id]',
        params: {
          type: mediaType,
          id: String(detail.id),
          title: detail.title,
          season: String(targetSeason),
          episode: String(targetEpisode),
          posterPath: detail.posterPath ?? '',
          backdropPath: detail.backdropPath ?? '',
          ageRating,
          offline: '1',
          mediaKey: existing.mediaKey,
          streamType: existing.streamType ?? 'dash',
          fromDetail: '1',
        },
      });
      return;
    }
    if (existing && (existing.status === 'downloading' || existing.status === 'completed')) {
      router.push('/(app)/downloads' as never);
      return;
    }
    setMobileDownloadError(null);
    try {
      await startMobileDownload({
        id: detail.id,
        mediaType,
        season: targetSeason,
        episode: targetEpisode,
        title: detail.title,
        posterPath: detail.posterPath,
        backdropPath: detail.backdropPath,
        ageRating,
        quality: '720p',
      });
    } catch (err) {
      setMobileDownloadError(
        err instanceof Error ? err.message : 'Gagal menyiapkan unduhan.',
      );
    }
  };

  const creditsMeta = useMemo(
    () => (detail ? buildCreditsDisplayMeta(detail, ageRating, language) : null),
    [detail, ageRating, language],
  );

  const activeProgress = useMemo(() => {
    if (!progressEntry) return null;
    const epKey = `s${resumeSeason}e${resumeEpisode}`;
    const raw =
      isEpisodic && progressEntry.show_progress?.[epKey]?.progress
        ? progressEntry.show_progress[epKey].progress
        : progressEntry.progress;
    if (!raw || raw.duration <= 0 || raw.watched < 5) return null;
    const ratio = Math.min(1, Math.max(0, raw.watched / raw.duration));
    return {
      watched: raw.watched,
      duration: raw.duration,
      percent: Math.round(ratio * 100),
      label: formatRemainingMinutes(raw.watched, raw.duration),
    };
  }, [progressEntry, isEpisodic, resumeSeason, resumeEpisode]);

  const openPlayer = (opts?: {
    season?: number;
    episode?: number;
    trailerKey?: string;
    trailerTitle?: string;
  }) => {
    if (!detail || !canPlay) return;
    // Pause trailer inline agar suara tidak bertabrakan dengan pemutar film utama
    setTrailerPausedByScroll(true);
    const targetSeason = opts?.season ?? (mediaType === 'tv' ? resumeSeason : 1);
    const targetEpisode = opts?.episode ?? (isEpisodic ? resumeEpisode : 1);
    const savedStart = getSavedStartTime(
      progressMap,
      mediaType,
      malId ?? detail.id,
      targetSeason,
      targetEpisode,
    );
    router.push({
      pathname: '/player/[type]/[id]',
      params: {
        type: mediaType,
        id: String(malId ?? detail.id),
        title: opts?.trailerTitle ?? detail.title,
        season: String(targetSeason),
        episode: String(targetEpisode),
        startAt: savedStart ? String(savedStart) : '',
        posterPath: detail.posterPath ?? '',
        backdropPath: detail.backdropPath ?? '',
        trailerKey: opts?.trailerKey ?? '',
        ageRating,
        fromDetail: '1',
      },
    });
  };

  const openSimilar = (item: MediaItem) => {
    router.push({
      pathname: '/detail/[type]/[id]',
      params: {
        type: item.mediaType,
        id: String(item.id),
        title: item.title,
        malId: item.malId ? String(item.malId) : undefined,
      },
    });
  };

  const runtimeLabel = formatRuntimeMinutes(detail?.runtime);
  const similarItems = useMemo(() => {
    const recs = detail?.recommendations ?? [];
    if (recs.length > 0) return recs.slice(0, 12);
    return trending.filter((x) => x.id !== numericId).slice(0, 12);
  }, [detail?.recommendations, trending, numericId]);

  const castPreview = useMemo(() => {
    if (!detail?.cast.length) return '';
    return (
      detail.cast
        .slice(0, 3)
        .map((c) => c.name)
        .join(', ') + (detail.cast.length > 3 ? '...' : '')
    );
  }, [detail?.cast]);

  const episodeCountText = useMemo(() => {
    if (mediaType === 'tv') {
      if (detail?.numberOfEpisodes) return `${detail.numberOfEpisodes} ${t.detail.episodeLabel}`;
      if (detail?.numberOfSeasons) return `${detail.numberOfSeasons} ${t.detail.season}`;
    }
    return runtimeLabel || '';
  }, [mediaType, detail?.numberOfEpisodes, detail?.numberOfSeasons, runtimeLabel, t]);

  return (
    <View style={[styles.root, { backgroundColor: palette.surfaceDim }]}>
      <View
        style={[
          styles.headerBar,
          { paddingTop: insets.top + 6, backgroundColor: palette.surfaceDim },
        ]}
      >
        <IconButton
          icon="arrow-back"
          accessibilityLabel="Back"
          variant="ghost"
          size={40}
          iconSize={24}
          onPress={() => router.back()}
        />
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          if (!trailerPlaying) return;
          const y = e.nativeEvent.contentOffset.y;
          if (y > 140 && !trailerPausedByScroll) {
            setTrailerPausedByScroll(true);
          } else if (y < 100 && trailerPausedByScroll) {
            setTrailerPausedByScroll(false);
          }
        }}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 24 }}
      >
        {/* Preview Stage 16:9 — Memutar Trailer YouTube inline dari TMDB (bukan film penuh) */}
        {trailerPlaying && trailerKey ? (
          <View style={styles.previewStage}>
            <InlineTrailerPlayer
              key={trailerKey}
              videoKey={trailerKey}
              paused={trailerPausedByScroll}
            />
          </View>
        ) : (
          <Pressable
            disabled={!trailerKey}
            onPress={() => {
              if (!trailerKey) return;
              setTrailerPausedByScroll(false);
              setTrailerPlaying(true);
            }}
            style={styles.previewStage}
          >
            <MediaImage
              path={detail?.backdropPath || detail?.posterPath}
              size="w1280"
              title={detail?.title ?? params.title}
            />
            {trailerKey ? (
              <View style={styles.previewDim}>
                <LiquidGlass
                  borderRadius={Radii.full}
                  intensity={45}
                  style={styles.playOverlayCircle}
                >
                  <Ionicons name="play" size={26} color="#FFFFFF" style={{ marginLeft: 3 }} />
                </LiquidGlass>
              </View>
            ) : null}
          </Pressable>
        )}

        {loading && !detail ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={Colors.accent} />
          </View>
        ) : detail ? (
          <View style={styles.content}>
            <Text style={[styles.title, { color: palette.onSurface }]}>
              {detail.title}
            </Text>

            <View style={styles.metaRow}>
              <Text style={[Typography.labelMd, { color: palette.onSurfaceVariant }]}>
                {detail.year}
              </Text>
              <View style={styles.metaPill}>
                <Text style={styles.metaPillText}>{ageRating}</Text>
              </View>
              {episodeCountText ? (
                <Text style={[Typography.labelMd, { color: palette.onSurfaceVariant }]}>
                  {episodeCountText}
                </Text>
              ) : null}
              <View style={styles.hdBadge}>
                <Text style={styles.hdBadgeText}>HD</Text>
              </View>
              {detail.voteAverage > 0 ? (
                <Text style={[Typography.labelMd, { color: Colors.warning }]}>
                  ★ {detail.voteAverage.toFixed(1)}
                </Text>
              ) : null}
            </View>

            {/* Primary CTA: Putar / Belum Tersedia / Offline */}
            {canPlay ? (
              <View style={styles.playSection}>
                <Pressable
                  onPress={() => openPlayer()}
                  style={({ pressed }) => [
                    styles.playButton,
                    { backgroundColor: palette.primary },
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="play" size={20} color={palette.onPrimary} />
                  <Text style={[styles.playButtonText, { color: palette.onPrimary }]}>
                    {mediaType === 'tv' && progressEntry?.last_episode_watched
                      ? `${t.detail.continuePrefix} S${resumeSeason}: E${resumeEpisode}`
                      : activeProgress
                        ? t.detail.continuePrefix
                        : t.detail.play}
                  </Text>
                </Pressable>

                {/* Tombol Unduh full-width tepat di bawah Putar (ala Netflix, disembunyikan di web) */}
                {canDownloadMobile ? (
                  <Pressable
                    onPress={() => void handleMobileDownload(resumeSeason, resumeEpisode)}
                    style={({ pressed }) => [
                      styles.downloadBtn,
                      liquidGlassEnabled && {
                        backgroundColor: 'rgba(255, 255, 255, 0.12)',
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.28)',
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    {activeDownload?.status === 'downloading' ? (
                      <>
                        <View style={styles.dlMiniRing}>
                          <View
                            style={[
                              styles.dlMiniRingFill,
                              { height: `${Math.max(8, activeDownload.progress)}%` },
                            ]}
                          />
                        </View>
                        <Text style={styles.downloadBtnText}>
                          {isEn ? `Downloading${mainEpTag}` : `Mengunduh${mainEpTag}`} ({activeDownload.progress}%)
                        </Text>
                      </>
                    ) : activeDownload?.status === 'completed' ? (
                      <>
                        <Ionicons name="checkmark-circle" size={19} color="#34D399" />
                        <Text style={styles.downloadBtnText}>
                          {isEn ? `Downloaded${mainEpTag}` : `Terunduh${mainEpTag}`}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Ionicons name="download-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.downloadBtnText}>
                          {isEn ? `Download${mainEpTag}` : `Unduh${mainEpTag}`}
                        </Text>
                      </>
                    )}
                  </Pressable>
                ) : null}

                {mobileDownloadError ? (
                  <Text style={[Typography.bodySm, { color: '#F87171' }]}>
                    {mobileDownloadError}
                  </Text>
                ) : null}

                {activeProgress ? (
                  <View style={styles.resumeBarRow}>
                    <View
                      style={[
                        styles.resumeTrack,
                        { backgroundColor: palette.outlineVariant },
                      ]}
                    >
                      <View
                        style={[
                          styles.resumeFill,
                          { width: `${activeProgress.percent}%` },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.resumeRemainingText,
                        { color: palette.onSurfaceVariant },
                      ]}
                    >
                      {activeProgress.label}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.unavailableWrap}>
                <View style={styles.unavailableButton}>
                  <Ionicons
                    name={!isOnline ? 'cloud-offline-outline' : 'time-outline'}
                    size={18}
                    color="#9CA3AF"
                  />
                  <Text style={styles.unavailableButtonText}>
                    {!isOnline ? 'Offline — Tidak Bisa Diputar' : t.detail.unavailable}
                  </Text>
                </View>
                <Text style={[Typography.bodySm, { color: palette.onSurfaceVariant }]}>
                  {!isOnline
                    ? 'Sambungkan internet untuk memutar film. Poster tetap tampil dari cache.'
                    : detail.unavailableReason === 'unreleased'
                      ? t.detail.unreleasedNote
                      : t.detail.unreleasedNote}
                </Text>
              </View>
            )}

            <Text style={[Typography.bodyMd, { color: palette.onSurface, lineHeight: 20 }]}>
              {detail.overview}
            </Text>

            {/* Dibintangi -> Tap membuka Modal Full Cast seperti screenshot Netflix */}
            {castPreview ? (
              <Pressable onPress={() => setCastModalOpen(true)}>
                <Text style={[Typography.bodySm, { color: palette.onSurfaceVariant, lineHeight: 18 }]}>
                  <Text style={{ color: palette.onSurface, fontWeight: '600' }}>
                    {t.detail.starring}{' '}
                  </Text>
                  {castPreview}{' '}
                  <Text style={{ color: palette.onSurface, fontWeight: '700' }}>
                    {t.detail.more}
                  </Text>
                </Text>
              </Pressable>
            ) : null}

            {/* Action Row: Daftar Saya & Suka */}
            <View style={styles.actionsRow}>
              <Pressable
                onPress={() => toggleWatchlist(detail)}
                style={({ pressed }) => [styles.actionItem, pressed && styles.pressed]}
              >
                <Ionicons
                  name={savedInWatchlist ? 'checkmark' : 'add'}
                  size={26}
                  color={savedInWatchlist ? Colors.accent : palette.onSurface}
                />
                <Text style={[styles.actionLabel, { color: palette.onSurfaceVariant }]}>
                  {savedInWatchlist ? t.detail.saved : t.detail.myList}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => toggleLike(mediaType, numericId)}
                style={({ pressed }) => [styles.actionItem, pressed && styles.pressed]}
              >
                <Ionicons
                  name={isLiked ? 'thumbs-up' : 'thumbs-up-outline'}
                  size={24}
                  color={isLiked ? Colors.accent : palette.onSurface}
                />
                <Text style={[styles.actionLabel, { color: palette.onSurfaceVariant }]}>
                  {isLiked ? t.detail.liked : t.detail.like}
                </Text>
              </Pressable>
            </View>

            {/* Tabs Bar */}
            <View style={[styles.tabsHeader, { borderTopColor: palette.outlineVariant }]}>
              {isEpisodic ? (
                <Pressable onPress={() => setActiveTab('episodes')} style={styles.tabBtn}>
                  <View
                    style={[
                      styles.tabTopIndicator,
                      activeTab === 'episodes' && styles.tabTopIndicatorActive,
                    ]}
                  />
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color:
                          activeTab === 'episodes'
                            ? palette.onSurface
                            : palette.onSurfaceVariant,
                      },
                    ]}
                  >
                    {t.detail.episodes}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable onPress={() => setActiveTab('similar')} style={styles.tabBtn}>
                <View
                  style={[
                    styles.tabTopIndicator,
                    activeTab === 'similar' && styles.tabTopIndicatorActive,
                  ]}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color:
                        activeTab === 'similar'
                          ? palette.onSurface
                          : palette.onSurfaceVariant,
                    },
                  ]}
                >
                  {t.detail.moreLikeThis}
                </Text>
              </Pressable>

              {trailerList.length > 0 ? (
                <Pressable onPress={() => setActiveTab('trailers')} style={styles.tabBtn}>
                  <View
                    style={[
                      styles.tabTopIndicator,
                      activeTab === 'trailers' && styles.tabTopIndicatorActive,
                    ]}
                  />
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color:
                          activeTab === 'trailers'
                            ? palette.onSurface
                            : palette.onSurfaceVariant,
                      },
                    ]}
                  >
                    Trailer
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {isEpisodic && activeTab === 'episodes' ? (
              <View style={styles.episodesBody}>
                <View style={styles.episodeSeriesHeader}>
                  <View style={styles.episodeSeriesTitleRow}>
                    <Text
                      style={[Typography.titleMd, { color: palette.onSurface, flex: 1 }]}
                      numberOfLines={1}
                    >
                      {detail.title}
                    </Text>
                    <Pressable
                      onPress={() => setCastModalOpen(true)}
                      hitSlop={10}
                      accessibilityLabel={isEn ? 'Title info' : 'Info tayangan'}
                      style={({ pressed }) => [pressed && styles.pressed]}
                    >
                      <Ionicons
                        name="information-circle"
                        size={24}
                        color={palette.onSurfaceVariant}
                      />
                    </Pressable>
                  </View>
                  {detail.seasons.length > 1 ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.seasonChips}
                    >
                      {detail.seasons.map((s) => (
                        <Chip
                          key={s.id}
                          label={s.name}
                          active={selectedSeason === s.seasonNumber}
                          onPress={() => setSelectedSeason(s.seasonNumber)}
                        />
                      ))}
                    </ScrollView>
                  ) : null}
                </View>

                {loadingEpisodes ? (
                  <ActivityIndicator size="small" color={Colors.accent} style={{ padding: 20 }} />
                ) : (
                  <View style={styles.episodeList}>
                    {episodes.map((ep) => {
                      const epKey = getMobileDownloadKey(ep.seasonNumber, ep.episodeNumber);
                      const epDownload = downloadItems.find((x) => x.mediaKey === epKey);
                      const epDurationLabel = ep.runtime
                        ? ep.runtime >= 60
                          ? `${Math.floor(ep.runtime / 60)} ${isEn ? 'h' : 'j'} ${ep.runtime % 60} min`
                          : `${ep.runtime} min`
                        : `Episode ${ep.episodeNumber}`;

                      return (
                        <Pressable
                          key={ep.id}
                          disabled={!canPlay}
                          onPress={() =>
                            openPlayer({ season: ep.seasonNumber, episode: ep.episodeNumber })
                          }
                          style={({ pressed }) => [
                            styles.episodeRow,
                            !canPlay && { opacity: 0.55 },
                            pressed && canPlay && styles.pressed,
                          ]}
                        >
                          <View style={styles.epTop}>
                            <View style={styles.epThumb}>
                              <MediaImage
                                path={ep.stillPath || detail.backdropPath || detail.posterPath}
                                size="w342"
                                title={`Ep ${ep.episodeNumber}`}
                              />
                              {canPlay ? (
                                <View style={styles.epThumbPlay}>
                                  <View style={styles.epPlayCircle}>
                                    <Ionicons
                                      name="play"
                                      size={16}
                                      color="#FFFFFF"
                                      style={{ marginLeft: 2 }}
                                    />
                                  </View>
                                </View>
                              ) : null}
                            </View>

                            <View style={styles.epMeta}>
                              <Text
                                style={[Typography.titleMd, { color: palette.onSurface }]}
                                numberOfLines={2}
                              >
                                {ep.episodeNumber}. {ep.name}
                              </Text>
                              <Text
                                style={[
                                  Typography.labelSm,
                                  { color: palette.onSurfaceVariant },
                                ]}
                              >
                                {epDurationLabel}
                              </Text>
                            </View>

                            {canDownloadMobile ? (
                              <Pressable
                                onPress={() =>
                                  void handleMobileDownload(ep.seasonNumber, ep.episodeNumber)
                                }
                                hitSlop={10}
                                accessibilityLabel={`Download S${ep.seasonNumber}:E${ep.episodeNumber}`}
                                style={({ pressed }) => [
                                  styles.epDownloadBtn,
                                  pressed && styles.pressed,
                                ]}
                              >
                                {epDownload?.status === 'downloading' ? (
                                  <View style={styles.dlEpRing}>
                                    <View
                                      style={[
                                        styles.dlEpRingFill,
                                        { height: `${Math.max(8, epDownload.progress)}%` },
                                      ]}
                                    />
                                  </View>
                                ) : epDownload?.status === 'completed' ? (
                                  <Ionicons
                                    name="checkmark-circle"
                                    size={24}
                                    color="#34D399"
                                  />
                                ) : (
                                  <Ionicons
                                    name="download-outline"
                                    size={24}
                                    color={palette.onSurface}
                                  />
                                )}
                              </Pressable>
                            ) : null}
                          </View>

                          {ep.overview ? (
                            <Text
                              style={[
                                Typography.bodySm,
                                { color: palette.onSurfaceVariant, lineHeight: 18 },
                              ]}
                            >
                              {ep.overview}
                            </Text>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            ) : activeTab === 'trailers' ? (
              <View style={styles.trailersList}>
                {trailerList.map((vid) => {
                  const isCurrent = vid.key === trailerKey;
                  return (
                    <Pressable
                      key={vid.id}
                      onPress={() => {
                        setSelectedTrailerKey(vid.key);
                        setTrailerPausedByScroll(false);
                        setTrailerPlaying(true);
                        scrollRef.current?.scrollTo({ y: 0, animated: true });
                      }}
                      style={({ pressed }) => [styles.trailerRow, pressed && styles.pressed]}
                    >
                      <View style={styles.trailerThumbWrap}>
                        <Image
                          source={{ uri: `https://img.youtube.com/vi/${vid.key}/hqdefault.jpg` }}
                          style={styles.trailerThumb}
                          resizeMode="cover"
                        />
                        <View style={styles.trailerThumbOverlay}>
                          <Ionicons
                            name={isCurrent ? 'volume-high' : 'play'}
                            size={18}
                            color="#FFFFFF"
                            style={!isCurrent ? { marginLeft: 2 } : undefined}
                          />
                        </View>
                      </View>

                      <View style={styles.trailerInfo}>
                        <Text
                          style={[
                            Typography.bodyMd,
                            {
                              color: isCurrent ? Colors.accent : palette.onSurface,
                              fontWeight: '600',
                            },
                          ]}
                          numberOfLines={2}
                        >
                          {vid.name}
                        </Text>
                        <View style={styles.trailerMetaRow}>
                          <Text style={[Typography.bodySm, { color: palette.onSurfaceVariant }]}>
                            {vid.type}
                          </Text>
                          {vid.official ? (
                            <View style={styles.officialBadge}>
                              <Text style={styles.officialBadgeText}>Official</Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View style={styles.similarGrid}>
                {similarItems.map((item) => (
                  <Pressable
                    key={`${item.mediaType}-${item.id}`}
                    onPress={() => openSimilar(item)}
                    style={({ pressed }) => [styles.similarCard, pressed && styles.pressed]}
                  >
                    <View style={styles.similarPoster}>
                      <MediaImage
                        path={item.posterPath || item.backdropPath}
                        size="w342"
                        title={item.title}
                      />
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Full-Screen Netflix Credits & Details Modal — 100% solid tanpa opacity tembus */}
      <Modal
        visible={castModalOpen}
        animationType="slide"
        transparent={false}
        presentationStyle="fullScreen"
        statusBarTranslucent
        onRequestClose={() => setCastModalOpen(false)}
      >
        <View style={styles.castModalOverlay}>
          <View
            style={[
              styles.castModalHeader,
              { paddingTop: Math.max(insets.top, 20) + 12 },
            ]}
          >
            <View style={{ width: 40 }} />
            <Text
              style={[Typography.headlineMd, styles.castModalTitle]}
              numberOfLines={1}
            >
              {detail?.title ?? ''}
            </Text>
            <Pressable
              onPress={() => setCastModalOpen(false)}
              hitSlop={10}
              accessibilityLabel="Close"
              style={styles.castCloseBtn}
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.castModalBody,
              { paddingBottom: Math.max(insets.bottom, 24) + 56 },
            ]}
          >
            {creditsMeta && creditsMeta.directors.length > 0 ? (
              <View style={styles.creditsSection}>
                <Text style={styles.castModalHeading}>
                  {isEn ? 'Director' : 'Sutradara'}
                </Text>
                {creditsMeta.directors.map((name) => (
                  <Text key={name} style={styles.castActorName}>
                    {name}
                  </Text>
                ))}
              </View>
            ) : null}

            {creditsMeta && creditsMeta.writers.length > 0 ? (
              <View style={styles.creditsSection}>
                <Text style={styles.castModalHeading}>
                  {isEn ? 'Writers' : 'Penulis'}
                </Text>
                {creditsMeta.writers.map((name) => (
                  <Text key={name} style={styles.castActorName}>
                    {name}
                  </Text>
                ))}
              </View>
            ) : null}

            {creditsMeta ? (
              <View style={styles.creditsSection}>
                <Text style={styles.castModalHeading}>
                  {isEn ? 'Age Rating' : 'Peringkat Usia'}
                </Text>
                <View style={styles.creditsAgeBox}>
                  <Text style={styles.creditsAgeText}>{creditsMeta.ageRating}</Text>
                </View>
                <Text style={styles.creditsAdvisoryText}>{creditsMeta.advisory}</Text>
              </View>
            ) : null}

            {creditsMeta && (creditsMeta.originLabel || creditsMeta.genres.length > 0) ? (
              <View style={styles.creditsSection}>
                <Text style={styles.castModalHeading}>
                  {isEn ? 'Genres' : 'Genre'}
                </Text>
                {creditsMeta.originLabel ? (
                  <Text style={styles.castActorName}>{creditsMeta.originLabel}</Text>
                ) : null}
                {creditsMeta.genres.map((g) => (
                  <Text key={g} style={styles.castActorName}>
                    {g}
                  </Text>
                ))}
              </View>
            ) : null}

            {creditsMeta && creditsMeta.moodTags.length > 0 ? (
              <View style={styles.creditsSection}>
                <Text style={styles.castModalHeading}>
                  {isEn ? 'This title is' : 'Judul ini adalah'}
                </Text>
                {creditsMeta.moodTags.map((mood) => (
                  <Text key={mood} style={styles.castActorName}>
                    {mood}
                  </Text>
                ))}
              </View>
            ) : null}

            {(detail?.cast ?? []).length > 0 ? (
              <View style={[styles.creditsSection, { marginTop: 8 }]}>
                <Text style={styles.castModalHeading}>{t.detail.castTitle}</Text>
                {(detail?.cast ?? []).map((actor) => (
                  <Text key={actor.id} style={styles.castActorName}>
                    {actor.name}
                  </Text>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBar: {
    paddingHorizontal: Spacing.gutterSm,
    paddingBottom: Spacing.gutterXs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewStage: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#121218',
    overflow: 'hidden',
  },
  previewDim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOverlayCircle: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingWrap: {
    padding: 48,
    alignItems: 'center',
  },
  content: {
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.gutterMd,
    gap: Spacing.gutterMd,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: '#2C2C36',
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  hdBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#6E727B',
  },
  hdBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D1D5DB',
    letterSpacing: 0.4,
  },
  playSection: {
    gap: 10,
  },
  downloadBtn: {
    width: '100%',
    height: 46,
    borderRadius: 6,
    backgroundColor: '#262629',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  downloadBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dlMiniRing: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.8,
    borderColor: 'rgba(255,255,255,0.45)',
    overflow: 'hidden',
  },
  dlMiniRingFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
  },
  playButton: {
    marginTop: 4,
    width: '100%',
    height: 46,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  playButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  resumeBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 2,
  },
  resumeTrack: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  resumeFill: {
    height: '100%',
    backgroundColor: '#E50914',
    borderRadius: 2,
  },
  resumeRemainingText: {
    fontSize: 12,
    fontWeight: '500',
  },
  unavailableWrap: {
    marginTop: 4,
    gap: 6,
  },
  unavailableButton: {
    width: '100%',
    height: 46,
    borderRadius: 6,
    backgroundColor: '#22222B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  unavailableButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#A0A4AB',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 32,
    paddingTop: 8,
    paddingBottom: 6,
  },
  actionItem: {
    alignItems: 'center',
    gap: 5,
    minWidth: 72,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  pressed: { opacity: 0.78 },
  tabsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    borderTopWidth: 1,
    marginTop: 4,
  },
  tabBtn: { paddingBottom: 10 },
  tabTopIndicator: {
    height: 3.5,
    width: '100%',
    backgroundColor: 'transparent',
    marginBottom: 10,
  },
  tabTopIndicatorActive: { backgroundColor: '#E50914' },
  tabLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  episodesBody: { gap: Spacing.gutterLg },
  episodeSeriesHeader: { gap: Spacing.gutterSm },
  episodeSeriesTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  seasonChips: { gap: Spacing.gutterSm },
  episodeList: { gap: 22 },
  episodeRow: { gap: 8 },
  epTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  epDownloadBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dlEpRing: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: 'rgba(255,255,255,0.45)',
    overflow: 'hidden',
  },
  dlEpRingFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
  },
  epThumb: {
    width: 132,
    aspectRatio: 16 / 9,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#18181F',
  },
  epThumbPlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  epPlayCircle: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  epMeta: {
    flex: 1,
    gap: 3,
  },
  similarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  similarCard: { width: '31.7%' },
  trailersList: {
    gap: 14,
  },
  trailerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trailerThumbWrap: {
    width: 142,
    aspectRatio: 16 / 9,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#1C1C24',
  },
  trailerThumb: {
    width: '100%',
    height: '100%',
  },
  trailerThumbOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trailerInfo: {
    flex: 1,
    gap: 4,
  },
  trailerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  officialBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#6E727B',
  },
  officialBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D1D5DB',
  },
  similarPoster: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#18181F',
  },
  castModalOverlay: {
    flex: 1,
    backgroundColor: '#1B1B1E',
  },
  castModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.pageMargin,
    paddingBottom: Spacing.gutterMd,
    backgroundColor: '#1B1B1E',
  },
  castModalTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontWeight: '800',
    marginHorizontal: Spacing.gutterSm,
  },
  castCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 9999,
    backgroundColor: '#2E2E34',
    alignItems: 'center',
    justifyContent: 'center',
  },
  castModalBody: {
    alignItems: 'center',
    paddingHorizontal: Spacing.gutterXl,
    paddingTop: Spacing.gutterMd,
    gap: 30,
  },
  creditsSection: {
    alignItems: 'center',
    gap: 10,
  },
  creditsAgeBox: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 4,
    backgroundColor: '#3D3D42',
    marginTop: 2,
  },
  creditsAgeText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  creditsAdvisoryText: {
    fontSize: 15,
    color: '#B3B3BA',
    textAlign: 'center',
  },
  castModalHeading: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  castActorName: {
    fontSize: 16,
    fontWeight: '400',
    color: '#B3B3BA',
    textAlign: 'center',
  },
});
