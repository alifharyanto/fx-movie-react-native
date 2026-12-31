import * as NavigationBar from 'expo-navigation-bar';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { OfflineVideoPlayer } from '@/components/player/OfflineVideoPlayer';
import { VidlinkPlayer } from '@/components/player/VidlinkPlayer';
import { fetchFxEmbedUrl, type MediaRatingValue } from '@/services/fxStream';
import { buildYouTubeTrailerUrl, getSavedStartTime } from '@/services/vidlink';
import { useDownloadStore } from '@/store/downloadStore';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { MediaType, VidlinkPlayerEventData } from '@/types';

async function lockDualLandscape() {
  if (Platform.OS === 'web') return;
  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
  } catch {
    try {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE_LEFT);
    } catch {}
  }
}

async function setSystemBarsHidden(hidden: boolean) {
  if (Platform.OS !== 'android') return;
  try {
    await NavigationBar.setVisibilityAsync(hidden ? 'hidden' : 'visible');
  } catch {}
}

async function restorePortrait() {
  if (Platform.OS === 'web') return;
  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  } catch {}
}

export default function PlayerScreen() {
  const isExitingRef = useRef(false);
  const language = useSettingsStore((s) => s.language);

  const params = useLocalSearchParams<{
    type: string;
    id: string;
    title?: string;
    season?: string;
    episode?: string;
    posterPath?: string;
    backdropPath?: string;
    trailerKey?: string;
    ageRating?: string;
    startAt?: string;
    fromDetail?: string;
    offline?: string;
    mediaKey?: string;
    manifestUri?: string;
    streamType?: string;
  }>();

  const mediaType: MediaType =
    params.type === 'tv' ? 'tv' : params.type === 'anime' ? 'anime' : 'movie';
  const id = params.id;
  const numericId = Number(id) || 0;
  const title = params.title ?? 'FX Movie Player';
  const [season, setSeason] = useState(() => Math.max(1, Number(params.season) || 1));
  const [episode, setEpisode] = useState(() => Math.max(1, Number(params.episode) || 1));

  // Ambil manifestUri langsung dari store (bukan query param router) agar karakter `%40` di Expo Go tidak ter-decode
  const offlineLookupKey =
    params.mediaKey ||
    (mediaType === 'movie'
      ? `movie:${id}`
      : `tv:${id}:s${season}e${episode}`);
  const downloadHydrated = useDownloadStore((s) => s.hydrated);
  const hydrateDownloads = useDownloadStore((s) => s.hydrate);
  const offlineRecord = useDownloadStore((s) =>
    s.items.find((x) => x.mediaKey === offlineLookupKey && x.manifestUri),
  );
  useEffect(() => {
    if (params.offline === '1' && !downloadHydrated) {
      void hydrateDownloads();
    }
  }, [params.offline, downloadHydrated, hydrateDownloads]);

  const offlineManifestUri = offlineRecord?.manifestUri ?? params.manifestUri ?? '';
  const isOfflineMode = params.offline === '1' && Boolean(offlineManifestUri);
  const offlineStreamType: 'dash' | 'hls' =
    (offlineRecord?.streamType ?? params.streamType) === 'hls' ? 'hls' : 'dash';
  const initialSeasonRef = useRef(season);
  const initialEpisodeRef = useRef(episode);
  const trailerKey = (params.trailerKey ?? '').trim();
  const ageRating = (params.ageRating ?? '13+').trim();
  const cameFromDetail = params.fromDetail === '1';

  const progressMap = useMediaStore((s) => s.progressMap);
  const ratingsMap = useMediaStore((s) => s.ratingsMap);
  const setMediaRating = useMediaStore((s) => s.setMediaRating);
  const flushProgressNow = useMediaStore((s) => s.flushProgressNow);
  const recordPlayerEvent = useMediaStore((s) => s.recordPlayerEvent);
  const markUnavailable = useMediaStore((s) => s.markUnavailable);

  const explicitStartAt = Number(params.startAt);
  const initialStartAtRef = useRef<number | undefined>(
    Number.isFinite(explicitStartAt) && explicitStartAt >= 5
      ? Math.floor(explicitStartAt)
      : getSavedStartTime(progressMap, mediaType, id, season, episode),
  );
  const initialUserRatingRef = useRef<MediaRatingValue>(
    ratingsMap[`${mediaType}:${numericId}`] ?? null,
  );

  const [embedUrl, setEmbedUrl] = useState<string>('');
  const [streamOrigin, setStreamOrigin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [brightnessOverlayOpacity, setBrightnessOverlayOpacity] = useState(0);

  // Ambil URL embed resmi dari backend-fx-developer (lewati saat mode offline!)
  useEffect(() => {
    if (isOfflineMode) {
      setErrorMsg(null);
      return;
    }
    let active = true;
    setErrorMsg(null);
    if (trailerKey) {
      setEmbedUrl(buildYouTubeTrailerUrl(trailerKey));
      setStreamOrigin('https://www.youtube-nocookie.com');
      return;
    }

    fetchFxEmbedUrl({
      mediaType,
      id,
      season: initialSeasonRef.current,
      episode: initialEpisodeRef.current,
      startAt: initialStartAtRef.current,
      lang: language,
      title,
      rating: ageRating,
      userRating: initialUserRatingRef.current,
    })
      .then((res) => {
        if (!active) return;
        setEmbedUrl(res.embedUrl);
        setStreamOrigin(res.streamOrigin);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'Gagal menghubungi server pemutar.',
        );
      });

    return () => {
      active = false;
    };
  }, [isOfflineMode, trailerKey, mediaType, id, language, title, ageRating]);

  useEffect(() => {
    void lockDualLandscape();
    void setSystemBarsHidden(true);

    if (Platform.OS === 'web') {
      return () => {
        void setSystemBarsHidden(false);
      };
    }

    const orientationSub = ScreenOrientation.addOrientationChangeListener((ev) => {
      if (isExitingRef.current) return;
      const o = ev.orientationInfo.orientation;
      if (
        o === ScreenOrientation.Orientation.PORTRAIT_UP ||
        o === ScreenOrientation.Orientation.PORTRAIT_DOWN
      ) {
        void lockDualLandscape();
      }
    });

    const navSub =
      Platform.OS === 'android'
        ? NavigationBar.addVisibilityListener((ev) => {
            if (!isExitingRef.current && ev.visibility === 'visible') {
              setTimeout(() => {
                if (!isExitingRef.current) {
                  void setSystemBarsHidden(true);
                }
              }, 2500);
            }
          })
        : null;

    return () => {
      ScreenOrientation.removeOrientationChangeListener(orientationSub);
      navSub?.remove();
      flushProgressNow();
      void setSystemBarsHidden(false);
      void restorePortrait();
    };
  }, [flushProgressNow]);

  const handleExitToDetail = useCallback(() => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    flushProgressNow();
    void setSystemBarsHidden(false);
    void restorePortrait();
    if (cameFromDetail && router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: '/detail/[type]/[id]',
        params: { type: mediaType, id, title },
      });
    }
  }, [cameFromDetail, mediaType, id, title, flushProgressNow]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleExitToDetail();
      return true;
    });
    return () => sub.remove();
  }, [handleExitToDetail]);

  const handlePlayerEvent = useCallback(
    (event: VidlinkPlayerEventData) => {
      recordPlayerEvent(event, {
        id: numericId,
        mediaType,
        title,
        posterPath: params.posterPath || null,
        backdropPath: params.backdropPath || null,
        season,
        episode,
      });
    },
    [recordPlayerEvent, numericId, mediaType, title, params.posterPath, params.backdropPath, season, episode],
  );

  const handleRatingChange = useCallback(
    (rating: MediaRatingValue) => {
      if (numericId > 0) {
        setMediaRating(mediaType, numericId, rating);
      }
    },
    [setMediaRating, mediaType, numericId],
  );

  // Kecerahan layar dari slider kiri platform=mobile (overlay dimmer langsung jalan tanpa butuh native module ekstra)
  const handleBrightnessChange = useCallback((value: number) => {
    const clamped = Math.max(0.05, Math.min(1, value));
    setBrightnessOverlayOpacity(Number(((1 - clamped) * 0.72).toFixed(2)));
  }, []);

  if (errorMsg) {
    return (
      <View style={styles.errorRoot}>
        <StatusBar hidden />
        <Text style={styles.errorText}>{errorMsg}</Text>
        <Pressable onPress={handleExitToDetail} style={styles.retryBtn}>
          <Text style={styles.retryBtnText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar.NavigationBar hidden /> : null}

      {isOfflineMode && offlineManifestUri ? (
        <OfflineVideoPlayer
          manifestUri={offlineManifestUri}
          streamType={offlineStreamType}
          title={title}
          subtitleLabel={mediaType !== 'movie' ? `S${season}:E${episode} · Episode ${episode}` : undefined}
          audioLabel={offlineRecord?.audioLabel}
          subtitles={offlineRecord?.subtitles}
          startAt={initialStartAtRef.current}
          initialUserRating={initialUserRatingRef.current}
          onRatingChange={handleRatingChange}
          onBrightnessChange={handleBrightnessChange}
          onRequestExit={handleExitToDetail}
          onPlayerEvent={handlePlayerEvent}
        />
      ) : embedUrl ? (
        <VidlinkPlayer
          url={embedUrl}
          streamOrigin={streamOrigin}
          title={title}
          onPlayerEvent={handlePlayerEvent}
          onRequestExit={handleExitToDetail}
          onRatingChange={handleRatingChange}
          onBrightnessChange={handleBrightnessChange}
          onNextEpisode={(ns, ne) => {
            setSeason(ns);
            setEpisode(ne);
          }}
          onContentNotFound={() => {
            if (numericId > 0 && !trailerKey) {
              markUnavailable(mediaType, numericId);
            }
          }}
        />
      ) : null}

      {brightnessOverlayOpacity > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.brightnessDimmer,
            { opacity: brightnessOverlayOpacity },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  brightnessDimmer: {
    position: 'absolute',
    inset: 0,
    backgroundColor: '#000000',
    zIndex: 50,
  },
  errorRoot: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 24,
  },
  errorText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  retryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 6,
    backgroundColor: '#E50914',
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
