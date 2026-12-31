import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { useSettingsStore } from '@/store/settingsStore';

interface LiquidGlassSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  activeTrackColor?: string;
  inactiveTrackColor?: string;
}

const STAGE_PAD_X = 8;
const STAGE_PAD_Y = 8;
const TRACK_W = 56;
const TRACK_H = 30;
const THUMB_PAD = 3;
// Ukuran thumb saat diam (kapsul/bulat putih di dalam track)
const THUMB_REST_W = 28;
const THUMB_REST_H = 24;
// Ukuran thumb saat ditahan/digeser (membesar keluar melewati track seperti lensa Liquid Glass iOS 26!)
const THUMB_POP_EXTRA_W = 14;
const THUMB_POP_EXTRA_H = 12;

const MAX_TRAVEL = TRACK_W - THUMB_PAD * 2 - THUMB_REST_W;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Toggle Switch adaptif:
 * - Saat `liquidGlassEnabled` OFF: memakai `<Switch>` bawaan sistem (default).
 * - Saat `liquidGlassEnabled` ON: toggle iOS 26 Liquid Glass dengan indikator kapsul
 *   yang bisa ditekan atau ditahan & digeser horizontal, membesar keluar melewati track
 *   dan berubah menjadi lensa kaca transparan saat digeser.
 */
export function LiquidGlassSwitch({
  value,
  onValueChange,
  disabled = false,
  activeTrackColor = '#E50914',
  inactiveTrackColor = 'rgba(120, 120, 128, 0.42)',
}: LiquidGlassSwitchProps) {
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const isLight = useSettingsStore((s) => s.theme === 'light');

  const [dragging, setDragging] = useState(false);
  const [previewOn, setPreviewOn] = useState(value);

  const valueRef = useRef(value);
  const disabledRef = useRef(disabled);
  const onChangeRef = useRef(onValueChange);
  const isDraggingRef = useRef(false);
  const startCenterRef = useRef(value ? THUMB_PAD + MAX_TRAVEL + THUMB_REST_W / 2 : THUMB_PAD + THUMB_REST_W / 2);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragValueRef = useRef(value ? 1 : 0);

  valueRef.current = value;
  disabledRef.current = disabled;
  onChangeRef.current = onValueChange;

  // progress: 0 = OFF (kiri), 1 = ON (kanan)
  const progress = useRef(new Animated.Value(value ? 1 : 0)).current;
  // pop: 0 = diam di dalam track, 1 = membesar keluar jadi lensa kaca bening
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setPreviewOn(value);
    if (isDraggingRef.current) return;
    dragValueRef.current = value ? 1 : 0;
    Animated.spring(progress, {
      toValue: value ? 1 : 0,
      friction: 7,
      tension: 110,
      useNativeDriver: false,
    }).start();
  }, [value, progress]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  const setPopState = (active: boolean) => {
    isDraggingRef.current = active;
    setDragging(active);
    Animated.spring(pop, {
      toValue: active ? 1 : 0,
      friction: 6,
      tension: 130,
      useNativeDriver: false,
    }).start();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabledRef.current,
        onMoveShouldSetPanResponder: () => !disabledRef.current,
        onPanResponderTerminationRequest: () => false,

        onPanResponderGrant: () => {
          if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
          const cur = valueRef.current;
          startCenterRef.current =
            THUMB_PAD + (cur ? MAX_TRAVEL : 0) + THUMB_REST_W / 2;
          dragValueRef.current = cur ? 1 : 0;

          holdTimerRef.current = setTimeout(() => {
            setPopState(true);
          }, 80);
        },

        onPanResponderMove: (_evt, gs) => {
          if (Math.abs(gs.dx) > 3 && !isDraggingRef.current) {
            if (holdTimerRef.current) {
              clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
            setPopState(true);
          }

          const rawCenter = startCenterRef.current + gs.dx;
          const minCenter = THUMB_PAD + THUMB_REST_W / 2;
          const maxCenter = THUMB_PAD + MAX_TRAVEL + THUMB_REST_W / 2;
          const clampedRatio = clamp(
            (rawCenter - minCenter) / (maxCenter - minCenter),
            -0.12,
            1.12,
          );
          progress.setValue(clampedRatio);
          const nextBool = clampedRatio >= 0.5;
          dragValueRef.current = nextBool ? 1 : 0;
          setPreviewOn(nextBool);
        },

        onPanResponderRelease: (_evt, gs) => {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          const wasDragging = isDraggingRef.current;
          setPopState(false);

          const isTap = Math.abs(gs.dx) <= 5;
          const target = isTap ? !valueRef.current : dragValueRef.current >= 0.5;

          setPreviewOn(target);
          Animated.spring(progress, {
            toValue: target ? 1 : 0,
            friction: 7,
            tension: 115,
            useNativeDriver: false,
          }).start();

          if (target !== valueRef.current || (!wasDragging && isTap)) {
            onChangeRef.current(target);
          }
        },

        onPanResponderTerminate: () => {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          setPopState(false);
          const cur = valueRef.current;
          setPreviewOn(cur);
          Animated.spring(progress, {
            toValue: cur ? 1 : 0,
            friction: 7,
            tension: 115,
            useNativeDriver: false,
          }).start();
        },
      }),
    [progress],
  );

  // Mode OFF: kembali 100% ke Switch bawaan sistem
  if (!liquidGlassEnabled) {
    return (
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: '#52525B', true: activeTrackColor }}
        thumbColor="#FFFFFF"
      />
    );
  }

  const thumbW = Animated.add(
    THUMB_REST_W,
    pop.interpolate({ inputRange: [0, 1], outputRange: [0, THUMB_POP_EXTRA_W] }),
  );
  const thumbH = Animated.add(
    THUMB_REST_H,
    pop.interpolate({ inputRange: [0, 1], outputRange: [0, THUMB_POP_EXTRA_H] }),
  );
  const thumbRadius = Animated.divide(thumbH, 2);
  const centerOffset = progress.interpolate({
    inputRange: [-0.2, 0, 1, 1.2],
    outputRange: [
      STAGE_PAD_X + THUMB_PAD + THUMB_REST_W / 2 - 4,
      STAGE_PAD_X + THUMB_PAD + THUMB_REST_W / 2,
      STAGE_PAD_X + THUMB_PAD + MAX_TRAVEL + THUMB_REST_W / 2,
      STAGE_PAD_X + THUMB_PAD + MAX_TRAVEL + THUMB_REST_W / 2 + 4,
    ],
  });
  const thumbLeft = Animated.subtract(centerOffset, Animated.divide(thumbW, 2));
  const thumbTop = Animated.subtract(
    STAGE_PAD_Y + TRACK_H / 2,
    Animated.divide(thumbH, 2),
  );

  const webBlur =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px) saturate(180%)',
          WebkitBackdropFilter: 'blur(12px) saturate(180%)',
        } as object)
      : null;

  return (
    <View
      {...panResponder.panHandlers}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      style={[styles.stage, disabled && { opacity: 0.5 }]}
    >
      {/* Layer 0: Track kapsul */}
      <View
        pointerEvents="none"
        style={[
          styles.track,
          {
            backgroundColor: previewOn
              ? activeTrackColor
              : isLight
                ? 'rgba(120, 120, 128, 0.30)'
                : inactiveTrackColor,
            borderColor: previewOn
              ? 'rgba(255, 255, 255, 0.30)'
              : isLight
                ? 'rgba(0, 0, 0, 0.12)'
                : 'rgba(255, 255, 255, 0.22)',
          },
        ]}
      >
        <LinearGradient
          colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.0)', 'rgba(255,255,255,0.08)']}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Layer 1: Indikator kapsul — putih solid saat diam -> lensa Liquid Glass bening membesar keluar saat ditahan/digeser */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            left: thumbLeft,
            top: thumbTop,
            width: thumbW,
            height: thumbH,
            borderRadius: thumbRadius,
            backgroundColor: dragging
              ? 'rgba(255, 255, 255, 0.22)'
              : 'rgba(255, 255, 255, 0.94)',
            borderWidth: dragging ? 1.5 : 0.75,
            borderColor: dragging
              ? 'rgba(255, 255, 255, 0.88)'
              : 'rgba(255, 255, 255, 0.65)',
            boxShadow: dragging
              ? 'inset 0px 0px 14px -2px rgba(255, 255, 255, 0.65)'
              : undefined,
          },
          dragging ? webBlur : null,
        ]}
      >
        <LinearGradient
          colors={
            dragging
              ? [
                  'rgba(255, 255, 255, 0.48)',
                  'rgba(255, 255, 255, 0.04)',
                  'rgba(255, 255, 255, 0.24)',
                ]
              : [
                  'rgba(255, 255, 255, 0.35)',
                  'rgba(255, 255, 255, 0.0)',
                  'rgba(210, 220, 240, 0.18)',
                ]
          }
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: TRACK_W + STAGE_PAD_X * 2,
    height: TRACK_H + STAGE_PAD_Y * 2,
    marginRight: -STAGE_PAD_X,
    marginVertical: -STAGE_PAD_Y,
    position: 'relative',
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    left: STAGE_PAD_X,
    top: STAGE_PAD_Y,
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
    borderWidth: 1,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    overflow: 'hidden',
    zIndex: 2,
  },
});
