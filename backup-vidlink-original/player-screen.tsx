import { Ionicons } from '@expo/vector-icons';
import * as NavigationBar from 'expo-navigation-bar';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VidlinkPlayer } from '@/components/player/VidlinkPlayer';
import { Radii, Typography } from '@/constants/theme';
import {
  buildVidlinkUrl,
  buildYouTubeTrailerUrl,
  formatPlaybackTime,
  getSavedStartTime,
} from '@/services/vidlink';
import { useMediaStore } from '@/store/mediaStore';
import { useT } from '@/store/settingsStore';
import type {
  AnimeAudioType,
  MediaType,
  VidlinkPlayerEventData,
  VidlinkProgressMap,
} from '@/types';

async function lockDualLandscape() {
  if (Platform.OS === 'web') return;
  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
  } catch {
    try {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE_LEFT);
    } catch {
      // Abaikan jika OS memblokir
    }
  }
}

async function setSystemBarsHidden(hidden: boolean) {
  if (Platform.OS !== 'android') return;
  try {
    await NavigationBar.setVisibilityAsync(hidden ? 'hidden' : 'visible');
  } catch {
    // Abaikan jika perangkat membatasi immersive bar
  }
}

async function restorePortrait() {
  if (Platform.OS === 'web') return;
  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  } catch {
    // Abaikan
  }
}

export default function PlayerScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const isExitingRef = useRef(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const ratingOpacity = useRef(new Animated.Value(0)).current;
  const ratingTranslateX = useRef(new Animated.Value(-24)).current;
  const ratingBarScaleY = useRef(new Animated.Value(0)).current;

  const [showInitialRating, setShowInitialRating] = useState(true);
  const [overlayVisible, setOverlayVisible] = useState(true);

  const params = useLocalSearchParams<{
    type: string;
    id: string;
    title?: string;
    season?: string;
    episode?: string;
    audioType?: string;
    posterPath?: string;
    backdropPath?: string;
    trailerKey?: string;
    ageRating?: string;
    startAt?: string;
    fromDetail?: string;
  }>();

  const mediaType: MediaType =
    params.type === 'tv' ? 'tv' : params.type === 'anime' ? 'anime' : 'movie';
  const id = params.id;
  const numericId = Number(id) || 0;
  const title = params.title ?? 'Pemutar Video';
  const [season, setSeason] = useState(() => Math.max(1, Number(params.season) || 1));
  const [episode, setEpisode] = useState(() => Math.max(1, Number(params.episode) || 1));
  const audioType: AnimeAudioType = params.audioType === 'dub' ? 'dub' : 'sub';
  const trailerKey = (params.trailerKey ?? '').trim();
  const ageRating = (params.ageRating ?? '13+').trim();
  const cameFromDetail = params.fromDetail === '1';

  const progressMap = useMediaStore((s) => s.progressMap);
  const mergeVidlinkProgress = useMediaStore((s) => s.mergeVidlinkProgress);
  const flushProgressNow = useMediaStore((s) => s.flushProgressNow);
  const recordPlayerEvent = useMediaStore((s) => s.recordPlayerEvent);
  const markUnavailable = useMediaStore((s) => s.markUnavailable);

  const explicitStartAt = Number(params.startAt);
  const initialStartAtRef = useRef<number | undefined>(
    Number.isFinite(explicitStartAt) && explicitStartAt >= 5
      ? Math.floor(explicitStartAt)
      : getSavedStartTime(progressMap, mediaType, id, season, episode),
  );
  const initialSeasonRef = useRef(season);
  const initialEpisodeRef = useRef(episode);
  const initialProgressJsonRef = useRef<string>(JSON.stringify(progressMap));
  const [resumeToastVisible, setResumeToastVisible] = useState(
    Boolean(initialStartAtRef.current && initialStartAtRef.current >= 5 && !trailerKey),
  );

  const embedUrl = useMemo(() => {
    if (trailerKey) return buildYouTubeTrailerUrl(trailerKey);
    return buildVidlinkUrl({
      mediaType,
      id,
      season: initialSeasonRef.current,
      episode: initialEpisodeRef.current,
      audioType,
      fallback: true,
      nextButton: mediaType !== 'movie',
      startAt: initialStartAtRef.current,
    });
  }, [trailerKey, mediaType, id, audioType]);

  // Animasi intro Netflix untuk Content Rating (muncul SEKALI saat masuk player)
  useEffect(() => {
    const enterAnim = Animated.parallel([
      Animated.timing(ratingBarScaleY, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(ratingOpacity, {
        toValue: 1,
        duration: 420,
        delay: 140,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(ratingTranslateX, {
        toValue: 0,
        duration: 480,
        delay: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const exitAnim = Animated.parallel([
      Animated.timing(ratingOpacity, {
        toValue: 0,
        duration: 480,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(ratingTranslateX, {
        toValue: -18,
        duration: 480,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const sequence = Animated.sequence([
      Animated.delay(350),
      enterAnim,
      Animated.delay(3300),
      exitAnim,
    ]);

    sequence.start(({ finished }) => {
      if (finished) {
        setShowInitialRating(false);
        setResumeToastVisible(false);
      }
    });

    return () => sequence.stop();
  }, [ratingBarScaleY, ratingOpacity, ratingTranslateX]);

  const scheduleHideOverlay = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setOverlayVisible(false);
      });
    }, 5000);
  }, [overlayOpacity]);

  const revealControlsOnly = useCallback(() => {
    setShowInitialRating(false);
    setOverlayVisible(true);
    Animated.timing(overlayOpacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
    scheduleHideOverlay();
  }, [overlayOpacity, scheduleHideOverlay]);

  useEffect(() => {
    scheduleHideOverlay();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [scheduleHideOverlay]);

  // Kunci strictly ke Landscape (kiri & kanan) + sembunyikan navigation bar HP selama player aktif
  useEffect(() => {
    void lockDualLandscape();
    void setSystemBarsHidden(true);

    if (Platform.OS === 'web') return () => {
      void setSystemBarsHidden(false);
    };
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

    // Kirim durasi terakhir dari penyimpanan lokal ke Neon DB saat keluar player
    flushProgressNow();

    // Navigasi segera tanpa menunggu lockAsync agar tombol kembali selalu responsif!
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

  const handleMediaData = useCallback(
    (data: VidlinkProgressMap) => {
      mergeVidlinkProgress(data);
      // Ikuti perubahan Season / Episode otomatis saat user klik Next Episode bawaan Vidlink
      const entry = data[String(id)];
      if (entry && mediaType !== 'movie') {
        const nextSeason = Number(entry.last_season_watched);
        const nextEpisode = Number(entry.last_episode_watched);
        if (Number.isFinite(nextSeason) && nextSeason >= 1 && nextSeason !== season) {
          setSeason(Math.floor(nextSeason));
        }
        if (Number.isFinite(nextEpisode) && nextEpisode >= 1 && nextEpisode !== episode) {
          setEpisode(Math.floor(nextEpisode));
          revealControlsOnly();
        }
      }
    },
    [mergeVidlinkProgress, id, mediaType, season, episode, revealControlsOnly],
  );

  const handlePlayerEvent = useCallback(
    (event: VidlinkPlayerEventData) => {
      let currentSeason = season;
      let currentEpisode = episode;
      if (mediaType !== 'movie') {
        if (typeof event.season === 'number' && event.season >= 1 && event.season !== season) {
          currentSeason = Math.floor(event.season);
          setSeason(currentSeason);
        }
        if (typeof event.episode === 'number' && event.episode >= 1 && event.episode !== episode) {
          currentEpisode = Math.floor(event.episode);
          setEpisode(currentEpisode);
        }
      }

      recordPlayerEvent(event, {
        id: numericId,
        mediaType,
        title,
        posterPath: params.posterPath || null,
        backdropPath: params.backdropPath || null,
        season: currentSeason,
        episode: currentEpisode,
      });

      if (event.event === 'pause' || event.event === 'seeked' || event.event === 'play') {
        revealControlsOnly();
      }
    },
    [
      recordPlayerEvent,
      numericId,
      mediaType,
      title,
      params.posterPath,
      params.backdropPath,
      season,
      episode,
      revealControlsOnly,
    ],
  );

  const handleEpisodeUrlChange = useCallback(
    (nextSeason: number | undefined, nextEpisode: number | undefined) => {
      if (mediaType === 'movie') return;
      if (typeof nextSeason === 'number' && nextSeason >= 1 && nextSeason !== season) {
        setSeason(nextSeason);
      }
      if (typeof nextEpisode === 'number' && nextEpisode >= 1 && nextEpisode !== episode) {
        setEpisode(nextEpisode);
        revealControlsOnly();
      }
    },
    [mediaType, season, episode, revealControlsOnly],
  );

  return (
    <View
      style={styles.root}
      onStartShouldSetResponderCapture={() => {
        // Mengamati sentuhan di seluruh layar (termasuk di atas WebView/iframe Vidlink)
        // lalu mengembalikan `false` agar klik tidak pernah diblokir oleh React Native!
        revealControlsOnly();
        return false;
      }}
    >
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar.NavigationBar hidden /> : null}

      <VidlinkPlayer
        key={embedUrl}
        url={embedUrl}
        title={title}
        startAt={initialStartAtRef.current}
        initialProgressJson={initialProgressJsonRef.current}
        onMediaData={handleMediaData}
        onPlayerEvent={handlePlayerEvent}
        onUserInteraction={revealControlsOnly}
        onRequestExit={handleExitToDetail}
        onEpisodeUrlChange={handleEpisodeUrlChange}
        onContentNotFound={() => {
          if (numericId > 0 && !trailerKey) {
            markUnavailable(mediaType, numericId);
          }
        }}
      />

      {resumeToastVisible && initialStartAtRef.current ? (
        <View
          pointerEvents="none"
          style={[
            styles.resumeToast,
            {
              bottom: Math.max(insets.bottom, 18) + 18,
              right: Math.max(insets.right, 20),
            },
          ]}
        >
          <Ionicons name="play-forward" size={14} color="#FFFFFF" />
          <Text style={styles.resumeToastText}>
            Melanjutkan dari {formatPlaybackTime(initialStartAtRef.current)}
          </Text>
        </View>
      ) : null}

      {/* Hotspot tipis di tepi atas agar tap layar atas selalu memunculkan <- & judul */}
      {!overlayVisible ? (
        <Pressable
          onPress={revealControlsOnly}
          style={[
            styles.topRevealHotspot,
            { height: Math.max(insets.top, 14) + 56 },
          ]}
        />
      ) : null}

      {/* Overlay atas auto-hide 5 detik: tombol PANAH <- + Judul Film */}
      <Animated.View
        pointerEvents={overlayVisible ? 'box-none' : 'none'}
        style={[
          styles.topOverlay,
          {
            opacity: overlayOpacity,
            paddingTop: Math.max(insets.top, 14),
            paddingHorizontal: Math.max(insets.left, 20),
          },
        ]}
      >
        <View style={styles.topRow}>
          <Pressable
            onPress={handleExitToDetail}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Back to movie details"
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Pressable>

          <View style={styles.titleMeta}>
            <Text style={[Typography.titleMd, styles.videoTitle]} numberOfLines={1}>
              {title}
            </Text>
            {mediaType !== 'movie' ? (
              <Text style={styles.epSub} numberOfLines={1}>
                {mediaType === 'tv' ? `S${season}: E${episode}` : `Episode ${episode}`}
              </Text>
            ) : null}
          </View>
        </View>
      </Animated.View>

      {/* Animated Content Rating Badge ala Netflix (HANYA muncul 1x saat masuk player) */}
      {showInitialRating ? (
        <View
          pointerEvents="none"
          style={[
            styles.ratingAnchor,
            {
              top: Math.max(insets.top, 14) + 54,
              left: Math.max(insets.left, 20),
            },
          ]}
        >
          <Animated.View
            style={[
              styles.ratingAccentBar,
              { transform: [{ scaleY: ratingBarScaleY }] },
            ]}
          />
          <Animated.View
            style={[
              styles.ratingTextBox,
              {
                opacity: ratingOpacity,
                transform: [{ translateX: ratingTranslateX }],
              },
            ]}
          >
            <Text style={styles.ratingValue}>{ageRating}</Text>
            <Text style={styles.ratingHint}>{t.player.ratingHint}</Text>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topRevealHotspot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 15,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 40,
    elevation: 40,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
  titleMeta: {
    flex: 1,
    gap: 1,
  },
  videoTitle: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  epSub: {
    fontSize: 12,
    color: '#D1D5DB',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  ratingAnchor: {
    position: 'absolute',
    zIndex: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ratingAccentBar: {
    width: 3.5,
    height: 38,
    borderRadius: 2,
    backgroundColor: '#E50914',
  },
  ratingTextBox: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  ratingValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  ratingHint: {
    fontSize: 11,
    color: '#E5E7EB',
  },
  resumeToast: {
    position: 'absolute',
    zIndex: 25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  resumeToastText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  nextEpBtn: {
    position: 'absolute',
    zIndex: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 10,
  },
  nextEpBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000000',
  },
});
