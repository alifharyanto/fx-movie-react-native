import { Feather, Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { MediaRatingValue } from '@/services/fxStream';
import type { MobileSavedSubtitle } from '@/store/downloadStore';
import type { VidlinkPlayerEventData } from '@/types';

interface OfflineVideoPlayerProps {
  manifestUri: string;
  streamType: 'dash' | 'hls';
  title: string;
  subtitleLabel?: string;
  audioLabel?: string;
  subtitles?: MobileSavedSubtitle[];
  startAt?: number;
  initialUserRating?: MediaRatingValue;
  onRatingChange?: (rating: MediaRatingValue) => void;
  onBrightnessChange?: (value: number) => void;
  onRequestExit: () => void;
  onPlayerEvent: (event: VidlinkPlayerEventData) => void;
}

interface VttCue {
  start: number;
  end: number;
  lines: string[];
}

const SPEED_STOPS = [0.5, 0.75, 1, 1.25, 1.5];

function formatClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function normalizeExpoFileUri(uri: string): string {
  if (!uri) return '';
  try {
    if (new File(uri).exists) return uri;
  } catch {}
  if (/\/ExperienceData\/%40/.test(uri)) {
    const reEncoded = uri.replace('/ExperienceData/%40', '/ExperienceData/%2540');
    try {
      if (new File(reEncoded).exists) return reEncoded;
    } catch {}
    return reEncoded;
  }
  return uri;
}

function parseVttTime(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function parseVttCues(rawText: string): VttCue[] {
  const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: VttCue[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const timingIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingIdx < 0) continue;
    const [startRaw, endPart] = lines[timingIdx].split('-->');
    const endRaw = (endPart || '').trim().split(/\s+/)[0];
    const start = parseVttTime(startRaw || '0');
    const end = parseVttTime(endRaw || '0');
    if (end <= start) continue;

    const textLines = lines
      .slice(timingIdx + 1)
      .map((l) => l.replace(/<[^>]+>/g, '').trim())
      .filter(Boolean);
    if (textLines.length > 0) {
      cues.push({ start, end, lines: textLines });
    }
  }
  cues.sort((a, b) => a.start - b.start);
  return cues;
}

function findActiveCueLines(cues: VttCue[], timeSec: number): string[] {
  if (!cues.length) return [];
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = cues[mid];
    if (timeSec < c.start) hi = mid - 1;
    else if (timeSec > c.end) lo = mid + 1;
    else return c.lines;
  }
  return [];
}

function findDefaultSubtitleIndex(list: MobileSavedSubtitle[]): string {
  if (!list.length) return 'off';
  const idIdx = list.findIndex((s) => {
    const code = String(s.languageCode || '').toLowerCase();
    const lang = String(s.language || '').toLowerCase();
    return code.startsWith('id') || code === 'ind' || lang.includes('indo');
  });
  return String(idIdx >= 0 ? idIdx : 0);
}

export function OfflineVideoPlayer({
  manifestUri,
  streamType,
  title,
  subtitleLabel,
  audioLabel = 'Indonesia (Default)',
  subtitles = [],
  startAt,
  initialUserRating = null,
  onRatingChange,
  onRequestExit,
  onPlayerEvent,
}: OfflineVideoPlayerProps) {
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [showRemaining, setShowRemaining] = useState(true);
  const [locked, setLocked] = useState(false);
  const [showUnlockBtn, setShowUnlockBtn] = useState(false);
  const [activeModal, setActiveModal] = useState<null | 'audioSub' | 'speed' | 'quality'>(null);
  const [userRating, setUserRating] = useState<MediaRatingValue>(initialUserRating);
  const [isMutedIcon, setIsMutedIcon] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [scrubLabel, setScrubLabel] = useState('0:00');

  // Subtitle state
  const [selectedSub, setSelectedSub] = useState<string>(() => findDefaultSubtitleIndex(subtitles));
  const [draftSub, setDraftSub] = useState<string>(() => findDefaultSubtitleIndex(subtitles));
  const [cues, setCues] = useState<VttCue[]>([]);

  // ── UI-Thread Shared Values (Reanimated 60/120fps, ZERO JS lag saat drag!) ──
  const chromeOpacitySv = useSharedValue(1);
  const brightnessSv = useSharedValue(1);
  const brightnessHeightSv = useSharedValue(130);
  const volumeSv = useSharedValue(1);
  const volumeHeightSv = useSharedValue(130);
  const lastPushedVolSv = useSharedValue(1);
  const scrubRatioSv = useSharedValue(0);
  const scrubWidthSv = useSharedValue(1);
  const scrubActiveSv = useSharedValue(0);
  const durationSv = useSharedValue(0);
  const lastScrubSecSv = useSharedValue(-1);
  const speedIdxSv = useSharedValue(Math.max(0, SPEED_STOPS.indexOf(1)));
  const speedRatioSv = useSharedValue(0.5);
  const speedWidthSv = useSharedValue(1);
  const isPlayingSv = useSharedValue(1);
  const controlsVisibleSv = useSharedValue(1);
  const isDraggingSv = useSharedValue(0);

  // Refs for JS callbacks
  const hasSeekedInitialRef = useRef(false);
  const isPlayingRef = useRef(true);
  const speedRef = useRef(1);
  const mutedRef = useRef(false);
  const lastVolumeRef = useRef(1);
  const lastEventTimeRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resolvedManifestUri = useMemo(
    () => normalizeExpoFileUri(manifestUri),
    [manifestUri],
  );

  const player = useVideoPlayer(
    {
      uri: resolvedManifestUri,
      contentType: streamType === 'dash' ? 'dash' : 'hls',
    },
    (p) => {
      p.loop = false;
      p.timeUpdateEventInterval = 0.5;
      p.volume = 1;
      p.play();
    },
  );

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const setChromeVisible = useCallback(
    (visible: boolean) => {
      controlsVisibleSv.value = visible ? 1 : 0;
      chromeOpacitySv.value = withTiming(visible ? 1 : 0, { duration: 110 });
      setControlsVisible(visible);
    },
    [chromeOpacitySv, controlsVisibleSv],
  );

  const scheduleAutoHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      if (isPlayingRef.current && isDraggingSv.value === 0) {
        setChromeVisible(false);
      }
    }, 3500);
  }, [clearHideTimer, isDraggingSv, setChromeVisible]);

  // Sinkronkan subtitle default
  useEffect(() => {
    const def = findDefaultSubtitleIndex(subtitles);
    setSelectedSub(def);
    setDraftSub(def);
  }, [subtitles]);

  // Baca & parse file .vtt lokal
  useEffect(() => {
    let active = true;
    if (selectedSub === 'off') {
      setCues([]);
      return;
    }
    const target = subtitles[Number(selectedSub)];
    if (!target?.uri) {
      setCues([]);
      return;
    }
    new File(normalizeExpoFileUri(target.uri))
      .text()
      .then((raw) => {
        if (active) setCues(parseVttCues(raw));
      })
      .catch(() => {
        if (active) setCues([]);
      });
    return () => {
      active = false;
    };
  }, [selectedSub, subtitles]);

  const activeCueLines = useMemo(
    () => (selectedSub === 'off' ? [] : findActiveCueLines(cues, currentTime)),
    [cues, currentTime, selectedSub],
  );

  // Player listeners
  useEffect(() => {
    const subPlay = player.addListener('playingChange', (ev) => {
      isPlayingRef.current = ev.isPlaying;
      isPlayingSv.value = ev.isPlaying ? 1 : 0;
      setIsPlaying(ev.isPlaying);
      if (!ev.isPlaying) {
        clearHideTimer();
        setChromeVisible(true);
        onPlayerEvent({
          event: 'pause',
          currentTime: player.currentTime,
          duration: player.duration,
        });
      }
    });

    const subStatus = player.addListener('statusChange', (ev) => {
      if (ev.status === 'readyToPlay') {
        setErrorText(null);
        if (player.duration > 0) {
          durationSv.value = player.duration;
          setDuration(player.duration);
        }
        if (!hasSeekedInitialRef.current && startAt && startAt >= 5) {
          hasSeekedInitialRef.current = true;
          player.currentTime = startAt;
        }
      } else if (ev.status === 'error') {
        setErrorText(ev.error?.message || 'Gagal memutar berkas offline di perangkat.');
      }
    });

    const subTime = player.addListener('timeUpdate', (ev) => {
      if (player.duration > 0 && Math.abs(player.duration - durationSv.value) > 0.5) {
        durationSv.value = player.duration;
        setDuration(player.duration);
      }
      if (isDraggingSv.value === 0) {
        const dur = durationSv.value;
        if (dur > 0) {
          scrubRatioSv.value = Math.max(0, Math.min(1, ev.currentTime / dur));
        }
        setCurrentTime(ev.currentTime);
      }
      const now = Date.now();
      if (now - lastEventTimeRef.current >= 1500) {
        lastEventTimeRef.current = now;
        onPlayerEvent({
          event: 'timeupdate',
          currentTime: ev.currentTime,
          duration: player.duration,
        });
      }
    });

    const subEnd = player.addListener('playToEnd', () => {
      onPlayerEvent({
        event: 'ended',
        currentTime: player.duration,
        duration: player.duration,
      });
      setChromeVisible(true);
    });

    return () => {
      subPlay.remove();
      subStatus.remove();
      subTime.remove();
      subEnd.remove();
      clearHideTimer();
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    };
  }, [player, startAt, onPlayerEvent, clearHideTimer, setChromeVisible, durationSv, isDraggingSv, isPlayingSv, scrubRatioSv]);

  useEffect(() => {
    if (controlsVisible && isPlaying && !activeModal && !locked) scheduleAutoHide();
    return () => clearHideTimer();
  }, [controlsVisible, isPlaying, activeModal, locked, scheduleAutoHide, clearHideTimer]);

  // ── JS bridge helpers (dipanggil hemat dari worklet) ──
  const commitVolume = useCallback(
    (vol: number) => {
      lastVolumeRef.current = vol;
      const shouldMute = vol <= 0.01;
      player.volume = vol;
      player.muted = shouldMute;
      if (shouldMute !== mutedRef.current) {
        mutedRef.current = shouldMute;
        setIsMutedIcon(shouldMute);
      }
    },
    [player],
  );

  const commitSeek = useCallback(
    (target: number) => {
      player.currentTime = target;
      setCurrentTime(target);
      scheduleAutoHide();
    },
    [player, scheduleAutoHide],
  );

  const updateScrubLabelFromSec = useCallback((sec: number) => {
    setScrubLabel(formatClock(sec));
  }, []);

  const commitSpeedIdx = useCallback(
    (idx: number) => {
      const clampedIdx = Math.max(0, Math.min(SPEED_STOPS.length - 1, idx));
      const next = SPEED_STOPS[clampedIdx];
      if (next !== undefined) {
        speedRef.current = next;
        setSpeed(next);
        try {
          player.playbackRate = next;
        } catch {}
      }
    },
    [player],
  );

  // Jaga sinkronisasi visual speed slider setiap kali speed / modal berubah
  useEffect(() => {
    const idx = Math.max(0, SPEED_STOPS.indexOf(speed));
    speedRef.current = speed;
    speedIdxSv.value = idx;
    speedRatioSv.value = idx / (SPEED_STOPS.length - 1);
  }, [speed, activeModal, speedIdxSv, speedRatioSv]);

  const syncTapState = useCallback(
    (show: boolean) => {
      setControlsVisible(show);
      if (show) {
        if (isPlayingRef.current) scheduleAutoHide();
      } else {
        clearHideTimer();
      }
    },
    [clearHideTimer, scheduleAutoHide],
  );

  const onDragStartJS = useCallback(() => {
    clearHideTimer();
  }, [clearHideTimer]);

  const onDragEndJS = useCallback(() => {
    scheduleAutoHide();
  }, [scheduleAutoHide]);

  // ── Native UI-Thread Gestures (ZERO JS lag!) ──
  const stageTapGesture = useMemo(
    () =>
      Gesture.Tap().onEnd(() => {
        if (controlsVisibleSv.value === 1 && isPlayingSv.value === 1) {
          controlsVisibleSv.value = 0;
          chromeOpacitySv.value = withTiming(0, { duration: 110 });
          runOnJS(syncTapState)(false);
        } else {
          controlsVisibleSv.value = 1;
          chromeOpacitySv.value = withTiming(1, { duration: 110 });
          runOnJS(syncTapState)(true);
        }
      }),
    [chromeOpacitySv, controlsVisibleSv, isPlayingSv, syncTapState],
  );

  const brightnessGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin((e) => {
          isDraggingSv.value = 1;
          const h = Math.max(1, brightnessHeightSv.value);
          const next = Math.max(0.05, Math.min(1, 1 - e.y / h));
          brightnessSv.value = next;
          runOnJS(onDragStartJS)();
        })
        .onUpdate((e) => {
          const h = Math.max(1, brightnessHeightSv.value);
          brightnessSv.value = Math.max(0.05, Math.min(1, 1 - e.y / h));
        })
        .onFinalize(() => {
          isDraggingSv.value = 0;
          runOnJS(onDragEndJS)();
        }),
    [brightnessHeightSv, brightnessSv, isDraggingSv, onDragEndJS, onDragStartJS],
  );

  const volumeGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin((e) => {
          isDraggingSv.value = 1;
          const h = Math.max(1, volumeHeightSv.value);
          const next = Math.max(0, Math.min(1, 1 - e.y / h));
          volumeSv.value = next;
          lastPushedVolSv.value = next;
          runOnJS(onDragStartJS)();
          runOnJS(commitVolume)(next);
        })
        .onUpdate((e) => {
          const h = Math.max(1, volumeHeightSv.value);
          const next = Math.max(0, Math.min(1, 1 - e.y / h));
          volumeSv.value = next;
          if (Math.abs(next - lastPushedVolSv.value) >= 0.03) {
            lastPushedVolSv.value = next;
            runOnJS(commitVolume)(next);
          }
        })
        .onFinalize(() => {
          isDraggingSv.value = 0;
          runOnJS(commitVolume)(volumeSv.value);
          runOnJS(onDragEndJS)();
        }),
    [commitVolume, isDraggingSv, lastPushedVolSv, onDragEndJS, onDragStartJS, volumeHeightSv, volumeSv],
  );

  const scrubGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin((e) => {
          isDraggingSv.value = 1;
          scrubActiveSv.value = withTiming(1, { duration: 80 });
          const w = Math.max(1, scrubWidthSv.value);
          const frac = Math.max(0, Math.min(1, e.x / w));
          scrubRatioSv.value = frac;
          const sec = Math.floor(frac * durationSv.value);
          lastScrubSecSv.value = sec;
          runOnJS(onDragStartJS)();
          runOnJS(updateScrubLabelFromSec)(sec);
        })
        .onUpdate((e) => {
          const w = Math.max(1, scrubWidthSv.value);
          const frac = Math.max(0, Math.min(1, e.x / w));
          scrubRatioSv.value = frac;
          const sec = Math.floor(frac * durationSv.value);
          if (sec !== lastScrubSecSv.value) {
            lastScrubSecSv.value = sec;
            runOnJS(updateScrubLabelFromSec)(sec);
          }
        })
        .onFinalize(() => {
          const target = scrubRatioSv.value * durationSv.value;
          isDraggingSv.value = 0;
          scrubActiveSv.value = withTiming(0, { duration: 90 });
          if (durationSv.value > 0) {
            runOnJS(commitSeek)(target);
          } else {
            runOnJS(onDragEndJS)();
          }
        }),
    [
      commitSeek,
      durationSv,
      isDraggingSv,
      lastScrubSecSv,
      onDragEndJS,
      onDragStartJS,
      scrubActiveSv,
      scrubRatioSv,
      scrubWidthSv,
      updateScrubLabelFromSec,
    ],
  );

  const speedGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin((e) => {
          if (speedWidthSv.value <= 10) return;
          const frac = Math.max(0, Math.min(1, e.x / speedWidthSv.value));
          const idx = Math.round(frac * (SPEED_STOPS.length - 1));
          speedRatioSv.value = frac;
          if (idx !== speedIdxSv.value) {
            speedIdxSv.value = idx;
            runOnJS(commitSpeedIdx)(idx);
          }
        })
        .onUpdate((e) => {
          if (speedWidthSv.value <= 10) return;
          const frac = Math.max(0, Math.min(1, e.x / speedWidthSv.value));
          const idx = Math.round(frac * (SPEED_STOPS.length - 1));
          speedRatioSv.value = frac;
          if (idx !== speedIdxSv.value) {
            speedIdxSv.value = idx;
            runOnJS(commitSpeedIdx)(idx);
          }
        })
        .onEnd(() => {
          const snapped = speedIdxSv.value / (SPEED_STOPS.length - 1);
          speedRatioSv.value = withTiming(snapped, { duration: 90 });
          runOnJS(commitSpeedIdx)(speedIdxSv.value);
        })
        .onFinalize(() => {
          const snapped = speedIdxSv.value / (SPEED_STOPS.length - 1);
          speedRatioSv.value = withTiming(snapped, { duration: 90 });
        }),
    [commitSpeedIdx, speedIdxSv, speedRatioSv, speedWidthSv],
  );

  // ── Pure GPU Animated Styles (ZERO layout thrashing!) ──
  const chromeStyle = useAnimatedStyle(() => ({
    opacity: chromeOpacitySv.value,
  }));

  const dimmerStyle = useAnimatedStyle(() => ({
    opacity: (1 - brightnessSv.value) * 0.72,
  }));

  const brightnessFillStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - brightnessSv.value) * brightnessHeightSv.value }],
  }));

  const volumeFillStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - volumeSv.value) * volumeHeightSv.value }],
  }));

  const scrubFillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -(1 - scrubRatioSv.value) * scrubWidthSv.value }],
  }));

  const scrubThumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: scrubRatioSv.value * scrubWidthSv.value },
      { scale: 1 + scrubActiveSv.value * 0.24 },
    ],
  }));

  const scrubTooltipStyle = useAnimatedStyle(() => ({
    opacity: scrubActiveSv.value,
    transform: [
      {
        translateX: Math.min(
          Math.max(26, scrubWidthSv.value - 26),
          Math.max(26, scrubRatioSv.value * scrubWidthSv.value),
        ),
      },
    ],
  }));

  const speedFillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -(1 - speedRatioSv.value) * speedWidthSv.value }],
  }));

  const speedDividerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: speedRatioSv.value * speedWidthSv.value }],
  }));

  // Optimistic instant togglePlay (ikon & kontrol langsung berubah tanpa menunggu round-trip Expo/ExoPlayer!)
  const togglePlay = useCallback(() => {
    const nextPlaying = !isPlayingRef.current;
    isPlayingRef.current = nextPlaying;
    isPlayingSv.value = nextPlaying ? 1 : 0;
    setIsPlaying(nextPlaying);
    if (nextPlaying) {
      try {
        player.playbackRate = speedRef.current;
      } catch {}
      player.play();
      scheduleAutoHide();
    } else {
      clearHideTimer();
      controlsVisibleSv.value = 1;
      chromeOpacitySv.value = withTiming(1, { duration: 100 });
      setControlsVisible(true);
      player.pause();
    }
  }, [chromeOpacitySv, clearHideTimer, controlsVisibleSv, isPlayingSv, player, scheduleAutoHide]);

  const seekBy = useCallback(
    (delta: number) => {
      const next = Math.max(
        0,
        Math.min(durationSv.value || Number.MAX_SAFE_INTEGER, player.currentTime + delta),
      );
      player.currentTime = next;
      if (durationSv.value > 0) scrubRatioSv.value = Math.max(0, Math.min(1, next / durationSv.value));
      setCurrentTime(next);
      scheduleAutoHide();
    },
    [durationSv, player, scheduleAutoHide, scrubRatioSv],
  );

  const handleRate = useCallback(
    (val: Exclude<MediaRatingValue, null>) => {
      const next: MediaRatingValue = userRating === val ? null : val;
      setUserRating(next);
      onRatingChange?.(next);
      scheduleAutoHide();
    },
    [userRating, onRatingChange, scheduleAutoHide],
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setIsMutedIcon(nextMuted);
    player.muted = nextMuted;
    volumeSv.value = nextMuted ? 0 : Math.max(0.2, lastVolumeRef.current);
    scheduleAutoHide();
  }, [player, scheduleAutoHide, volumeSv]);

  const openAudioSubModal = useCallback(() => {
    clearHideTimer();
    setDraftSub(selectedSub);
    setActiveModal('audioSub');
  }, [clearHideTimer, selectedSub]);

  const openSpeedModal = useCallback(() => {
    clearHideTimer();
    const idx = Math.max(0, SPEED_STOPS.indexOf(speed));
    speedIdxSv.value = idx;
    speedRatioSv.value = idx / (SPEED_STOPS.length - 1);
    setActiveModal('speed');
  }, [clearHideTimer, speed, speedIdxSv, speedRatioSv]);

  const showChrome = !errorText && !locked && !activeModal && (controlsVisible || !isPlaying);
  const remaining = Math.max(0, duration - currentTime);
  const speedIdx = Math.max(0, SPEED_STOPS.indexOf(speed));

  return (
    <View style={styles.root}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        nativeControls={false}
        contentFit="cover"
      />

      {/* Subtitle overlay transparan */}
      {!errorText && !activeModal && activeCueLines.length > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.subtitleOverlay,
            !locked && (controlsVisible || !isPlaying) ? styles.subtitleUp : styles.subtitleDown,
          ]}
        >
          {activeCueLines.map((line, i) => (
            <Text key={`${i}-${line}`} style={styles.subtitleLine}>
              {line}
            </Text>
          ))}
        </View>
      ) : null}

      {/* Full-screen UI-Thread Tap Gesture */}
      {!errorText && !locked && !activeModal ? (
        <GestureDetector gesture={stageTapGesture}>
          <View style={StyleSheet.absoluteFill} />
        </GestureDetector>
      ) : null}

      {/* Lock overlay */}
      {!errorText && locked ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            setShowUnlockBtn(true);
            if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
            lockTimerRef.current = setTimeout(() => setShowUnlockBtn(false), 2800);
          }}
        >
          {showUnlockBtn ? (
            <View style={styles.lockOverlayCenter}>
              <Pressable
                onPress={() => {
                  setLocked(false);
                  setShowUnlockBtn(false);
                  setChromeVisible(true);
                  scheduleAutoHide();
                }}
                style={styles.unlockPill}
              >
                <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
                <Text style={styles.unlockPillText}>Layar Terkunci · Ketuk untuk membuka</Text>
              </Pressable>
            </View>
          ) : null}
        </Pressable>
      ) : null}

      {/* Error state */}
      {errorText ? (
        <View style={styles.errorOverlay}>
          <Ionicons name="alert-circle-outline" size={38} color="#F87171" />
          <Text style={styles.errorText}>{errorText}</Text>
          <Pressable onPress={onRequestExit} style={styles.backPill}>
            <Text style={styles.backPillText}>Kembali</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Chrome (mounted permanently + UI-thread opacity fade) */}
      <Animated.View
        pointerEvents={showChrome ? 'box-none' : 'none'}
        style={[styles.chrome, chromeStyle]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.82)', 'rgba(0,0,0,0)']}
          style={styles.topGradient}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.86)']}
          style={styles.bottomGradient}
        />

        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <Pressable onPress={onRequestExit} hitSlop={12} style={styles.iconBtn}>
              <Feather name="arrow-left" size={24} color="#FFFFFF" />
            </Pressable>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.titleText} numberOfLines={1}>
                {title}
              </Text>
              {subtitleLabel ? (
                <Text style={styles.subtitleTopText} numberOfLines={1}>
                  {subtitleLabel}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.ratingGroup}>
            <Pressable
              onPress={() => handleRate('dislike')}
              hitSlop={8}
              style={[styles.rateCircle, userRating === 'dislike' && styles.rateCircleActive]}
            >
              <Ionicons
                name={userRating === 'dislike' ? 'thumbs-down' : 'thumbs-down-outline'}
                size={20}
                color={userRating === 'dislike' ? '#000000' : '#FFFFFF'}
              />
            </Pressable>
            <Pressable
              onPress={() => handleRate('like')}
              hitSlop={8}
              style={[styles.rateCircle, userRating === 'like' && styles.rateCircleActive]}
            >
              <Ionicons
                name={userRating === 'like' ? 'thumbs-up' : 'thumbs-up-outline'}
                size={20}
                color={userRating === 'like' ? '#000000' : '#FFFFFF'}
              />
            </Pressable>
            <Pressable
              onPress={() => handleRate('love')}
              hitSlop={8}
              style={[styles.rateCircle, userRating === 'love' && styles.rateCircleLove]}
            >
              <MaterialCommunityIcons
                name={userRating === 'love' ? 'thumb-up' : 'thumb-up-outline'}
                size={20}
                color="#FFFFFF"
              />
            </Pressable>
          </View>

          <View style={styles.topRight}>
            <Pressable onPress={scheduleAutoHide} hitSlop={10} style={styles.iconBtn}>
              <MaterialIcons name="cast" size={22} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => {
                setLocked(true);
                setShowUnlockBtn(true);
                setChromeVisible(false);
                clearHideTimer();
                if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
                lockTimerRef.current = setTimeout(() => setShowUnlockBtn(false), 2500);
              }}
              hitSlop={10}
              style={styles.iconBtn}
            >
              <Feather name="lock" size={21} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {/* Left Brightness Slider (UI-thread Gesture.Pan + GPU translateY) */}
        <View style={styles.sideSliderLeft}>
          <Feather name="sun" size={21} color="#FFFFFF" />
          <GestureDetector gesture={brightnessGesture}>
            <View
              onLayout={(e) => {
                if (e.nativeEvent.layout.height > 0) {
                  brightnessHeightSv.value = e.nativeEvent.layout.height;
                }
              }}
              style={styles.sideTouchZone}
            >
              <View style={styles.sideTrack}>
                <Animated.View style={[styles.sideFillFull, brightnessFillStyle]} />
              </View>
            </View>
          </GestureDetector>
        </View>

        {/* Right Volume Slider (UI-thread Gesture.Pan + GPU translateY) */}
        <View style={styles.sideSliderRight}>
          <Pressable onPress={toggleMute} hitSlop={8}>
            <Ionicons
              name={isMutedIcon ? 'volume-mute-outline' : 'volume-high-outline'}
              size={22}
              color="#FFFFFF"
            />
          </Pressable>
          <GestureDetector gesture={volumeGesture}>
            <View
              onLayout={(e) => {
                if (e.nativeEvent.layout.height > 0) {
                  volumeHeightSv.value = e.nativeEvent.layout.height;
                }
              }}
              style={styles.sideTouchZone}
            >
              <View style={styles.sideTrack}>
                <Animated.View style={[styles.sideFillFull, volumeFillStyle]} />
              </View>
            </View>
          </GestureDetector>
        </View>

        {/* Center Controls */}
        <View style={styles.centerControls}>
          <Pressable onPress={() => seekBy(-10)} hitSlop={14} style={styles.skipCircle}>
            <MaterialIcons name="replay-10" size={50} color="#FFFFFF" />
          </Pressable>

          <Pressable onPress={togglePlay} hitSlop={14} style={styles.playBtn}>
            <Ionicons name={isPlaying ? 'pause' : 'play'} size={62} color="#FFFFFF" />
          </Pressable>

          <Pressable onPress={() => seekBy(10)} hitSlop={14} style={styles.skipCircle}>
            <MaterialIcons name="forward-10" size={50} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Bottom Bar (UI-thread Gesture.Pan scrubber + GPU translateX) */}
        <View style={styles.bottomBar}>
          <View style={styles.scrubberRow}>
            <GestureDetector gesture={scrubGesture}>
              <View
                onLayout={(e) => {
                  if (e.nativeEvent.layout.width > 0) {
                    scrubWidthSv.value = e.nativeEvent.layout.width;
                  }
                }}
                style={styles.scrubberHit}
              >
                <Animated.View pointerEvents="none" style={[styles.scrubTooltip, scrubTooltipStyle]}>
                  <Text style={styles.scrubTooltipText}>{scrubLabel}</Text>
                </Animated.View>
                <View style={styles.scrubberTrack}>
                  <Animated.View style={[styles.scrubberFillFull, scrubFillStyle]} />
                </View>
                <Animated.View style={[styles.scrubberThumb, scrubThumbStyle]} />
              </View>
            </GestureDetector>

            <Pressable onPress={() => setShowRemaining((v) => !v)} hitSlop={8}>
              <Text style={styles.remainingText}>
                {showRemaining
                  ? formatClock(remaining)
                  : `${formatClock(currentTime)} / ${formatClock(duration)}`}
              </Text>
            </Pressable>
          </View>

          <View style={styles.actionsBar}>
            <Pressable onPress={openSpeedModal} hitSlop={10} style={styles.actionItem}>
              <Ionicons name="speedometer-outline" size={21} color="#FFFFFF" />
              <Text style={styles.actionText}>Kecepatan ({speed}x)</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                clearHideTimer();
                setActiveModal('quality');
              }}
              hitSlop={10}
              style={styles.actionItem}
            >
              <MaterialIcons name="hd" size={23} color="#FFFFFF" />
              <Text style={styles.actionText}>Kualitas (Otomatis)</Text>
            </Pressable>

            <Pressable onPress={openAudioSubModal} hitSlop={10} style={styles.actionItem}>
              <MaterialCommunityIcons name="message-text-outline" size={21} color="#FFFFFF" />
              <Text style={styles.actionText}>Audio & Subtitle</Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>

      {/* Quality Selector Overlay */}
      {activeModal === 'quality' ? (
        <View style={styles.modalBackdrop}>
          <View style={styles.splitGrid}>
            <View style={styles.splitCol}>
              <Text style={styles.splitHeading}>Kualitas</Text>
              <View style={styles.splitItem}>
                <View style={styles.splitCheck}>
                  <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                </View>
                <Text style={[styles.splitItemText, styles.splitItemTextActive]}>
                  Otomatis (Default Offline)
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.modalFooter}>
            <Pressable
              onPress={() => {
                setActiveModal(null);
                scheduleAutoHide();
              }}
              style={styles.pillCancel}
            >
              <Text style={styles.pillCancelText}>Batal</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setActiveModal(null);
                scheduleAutoHide();
              }}
              style={styles.pillApply}
            >
              <Text style={styles.pillApplyText}>Terapkan</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Full-Screen Horizontal Speed Bar Overlay (UI-thread Gesture.Pan + GPU translateX) */}
      {activeModal === 'speed' ? (
        <Pressable
          style={styles.speedBackdrop}
          onPress={() => {
            setActiveModal(null);
            scheduleAutoHide();
          }}
        >
          <Pressable
            onPress={() => {
              setActiveModal(null);
              scheduleAutoHide();
            }}
            hitSlop={12}
            style={styles.speedCloseBtn}
          >
            <Feather name="x" size={24} color="#FFFFFF" />
          </Pressable>

          <Pressable onPress={(e) => e.stopPropagation()} style={styles.speedDock}>
            <GestureDetector gesture={speedGesture}>
              <View
                onLayout={(e) => {
                  if (e.nativeEvent.layout.width > 0) {
                    speedWidthSv.value = e.nativeEvent.layout.width;
                  }
                }}
                style={styles.speedTrackWrap}
              >
                <View style={styles.speedBarBg}>
                  <Animated.View style={[styles.speedBarFillFull, speedFillStyle]} />
                  {speedIdx < SPEED_STOPS.length - 1 ? <View style={styles.speedEndDot} /> : null}
                </View>
                <Animated.View style={[styles.speedDivider, speedDividerStyle]} />
              </View>
            </GestureDetector>

            <View style={styles.speedLabelsRow}>
              {SPEED_STOPS.map((rate, idx) => {
                const active = speed === rate;
                return (
                  <Pressable
                    key={rate}
                    onPress={() => {
                      speedIdxSv.value = idx;
                      speedRatioSv.value = withTiming(idx / (SPEED_STOPS.length - 1), {
                        duration: 90,
                      });
                      setSpeed(rate);
                      player.playbackRate = rate;
                    }}
                    hitSlop={8}
                    style={styles.speedLabelBtn}
                  >
                    <Text style={[styles.speedLabelText, active && styles.speedLabelTextActive]}>
                      {rate}x
                    </Text>
                    {rate === 1 ? <Text style={styles.speedNormalTag}>Normal</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      ) : null}

      {/* Full-Screen Split Audio & Subtitle Modal */}
      {activeModal === 'audioSub' ? (
        <View style={styles.modalBackdrop}>
          <View style={styles.splitGrid}>
            <View style={styles.splitCol}>
              <Text style={styles.splitHeading}>Audio</Text>
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.splitItem}>
                  <Ionicons name="checkmark" size={20} color="#FFFFFF" style={styles.splitCheck} />
                  <Text style={[styles.splitItemText, styles.splitItemTextActive]}>
                    {audioLabel}
                  </Text>
                </View>
              </ScrollView>
            </View>

            <View style={styles.splitCol}>
              <Text style={styles.splitHeading}>Subtitle</Text>
              <ScrollView showsVerticalScrollIndicator={false}>
                <Pressable onPress={() => setDraftSub('off')} style={styles.splitItem}>
                  <View style={styles.splitCheck}>
                    {draftSub === 'off' ? (
                      <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.splitItemText,
                      draftSub === 'off' && styles.splitItemTextActive,
                    ]}
                  >
                    Mati
                  </Text>
                </Pressable>

                {subtitles.map((sub, idx) => {
                  const val = String(idx);
                  const active = draftSub === val;
                  return (
                    <Pressable
                      key={`${sub.uri}-${idx}`}
                      onPress={() => setDraftSub(val)}
                      style={styles.splitItem}
                    >
                      <View style={styles.splitCheck}>
                        {active ? <Ionicons name="checkmark" size={20} color="#FFFFFF" /> : null}
                      </View>
                      <Text
                        style={[styles.splitItemText, active && styles.splitItemTextActive]}
                        numberOfLines={1}
                      >
                        {sub.language || `Subtitle ${idx + 1}`}
                      </Text>
                    </Pressable>
                  );
                })}
                {subtitles.length === 0 ? (
                  <Text style={styles.emptySubText}>Tidak ada subtitle tersimpan.</Text>
                ) : null}
              </ScrollView>
            </View>
          </View>

          <View style={styles.modalFooter}>
            <Pressable
              onPress={() => {
                setActiveModal(null);
                scheduleAutoHide();
              }}
              style={styles.pillCancel}
            >
              <Text style={styles.pillCancelText}>Batal</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setSelectedSub(draftSub);
                setActiveModal(null);
                scheduleAutoHide();
              }}
              style={styles.pillApply}
            >
              <Text style={styles.pillApplyText}>Terapkan</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* GPU Brightness Dimmer */}
      <Animated.View pointerEvents="none" style={[styles.localDimmer, dimmerStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  localDimmer: {
    position: 'absolute',
    inset: 0,
    backgroundColor: '#000000',
    zIndex: 40,
  },
  chrome: {
    position: 'absolute',
    inset: 0,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  topGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 110,
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 140,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 4,
    gap: 12,
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  subtitleTopText: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.72)',
    marginTop: 2,
  },
  ratingGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rateCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rateCircleActive: {
    backgroundColor: '#FFFFFF',
  },
  rateCircleLove: {
    backgroundColor: '#E50914',
  },
  sideSliderLeft: {
    position: 'absolute',
    left: 26,
    top: '26%',
    bottom: '28%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    zIndex: 5,
  },
  sideSliderRight: {
    position: 'absolute',
    right: 26,
    top: '26%',
    bottom: '28%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    zIndex: 5,
  },
  sideTouchZone: {
    width: 44,
    flex: 1,
    maxHeight: 168,
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideTrack: {
    width: 6,
    height: '100%',
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.32)',
    overflow: 'hidden',
  },
  sideFillFull: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
  },
  centerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 88,
    zIndex: 4,
  },
  skipCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    gap: 12,
    zIndex: 4,
  },
  scrubberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  scrubberHit: {
    flex: 1,
    height: 30,
    justifyContent: 'center',
  },
  scrubberTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.34)',
    overflow: 'hidden',
  },
  scrubberFillFull: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#E50914',
    borderRadius: 2,
  },
  scrubberThumb: {
    position: 'absolute',
    left: -9,
    top: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#E50914',
  },
  scrubTooltip: {
    position: 'absolute',
    left: -26,
    bottom: 30,
    minWidth: 52,
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: 'rgba(16,16,18,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  scrubTooltipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  remainingText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
    fontVariant: ['tabular-nums'],
    minWidth: 54,
    textAlign: 'right',
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 54,
    paddingBottom: 4,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  subtitleOverlay: {
    position: 'absolute',
    left: 44,
    right: 44,
    alignItems: 'center',
    zIndex: 3,
  },
  subtitleUp: {
    bottom: 92,
  },
  subtitleDown: {
    bottom: 24,
  },
  subtitleLine: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 22,
    textShadowColor: 'rgba(0,0,0,0.95)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  lockOverlayCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 38,
  },
  unlockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(20,20,24,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  unlockPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  modalBackdrop: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.94)',
    zIndex: 20,
    justifyContent: 'space-between',
    paddingHorizontal: 56,
    paddingTop: 30,
    paddingBottom: 24,
  },
  speedBackdrop: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.92)',
    zIndex: 20,
    justifyContent: 'flex-end',
    paddingHorizontal: 64,
    paddingBottom: 46,
  },
  speedCloseBtn: {
    position: 'absolute',
    top: 22,
    right: 26,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedDock: {
    width: '100%',
  },
  speedTrackWrap: {
    width: '100%',
    height: 52,
    justifyContent: 'center',
  },
  speedBarBg: {
    width: '100%',
    height: 18,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  speedBarFillFull: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
  },
  speedDivider: {
    position: 'absolute',
    left: -2.5,
    top: 0,
    width: 5,
    height: 52,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  speedEndDot: {
    position: 'absolute',
    right: 6,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  speedLabelsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  speedLabelBtn: {
    alignItems: 'center',
    minWidth: 54,
    gap: 3,
  },
  speedLabelText: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.78)',
  },
  speedLabelTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  speedNormalTag: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  splitGrid: {
    flex: 1,
    flexDirection: 'row',
    gap: 56,
    paddingBottom: 14,
  },
  splitCol: {
    flex: 1,
  },
  splitHeading: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    paddingLeft: 32,
    marginBottom: 16,
  },
  splitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 6,
    gap: 12,
  },
  splitCheck: {
    width: 22,
    alignItems: 'center',
  },
  splitItemText: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.68)',
  },
  splitItemTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  emptySubText: {
    fontSize: 13.5,
    color: '#6B7280',
    marginTop: 8,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    paddingTop: 14,
  },
  pillCancel: {
    paddingHorizontal: 28,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#2b2b2e',
  },
  pillCancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pillApply: {
    paddingHorizontal: 30,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  pillApplyText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#000000',
  },
  errorOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 28,
    zIndex: 30,
  },
  errorText: {
    fontSize: 14,
    color: '#F3F4F6',
    textAlign: 'center',
  },
  backPill: {
    marginTop: 4,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#E50914',
  },
  backPillText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
