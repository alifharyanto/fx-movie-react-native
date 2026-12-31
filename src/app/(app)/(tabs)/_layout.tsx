import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Tabs, useFocusEffect, useSegments } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import {
  Animated,
  Keyboard,
  type LayoutChangeEvent,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  GlassBlurTarget,
  NativeGlassSurface,
  TABS_BLUR_TARGET_ID,
  TabsBlurTargetProvider,
} from '@/components/ui/NativeGlassSurface';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';

interface SlotLayout {
  x: number;
  width: number;
  height: number;
}

const TAB_ROUTES = [
  { name: 'index', href: '/(app)/(tabs)' },
  { name: 'search', href: '/(app)/(tabs)/search' },
  { name: 'profile', href: '/(app)/(tabs)/profile' },
] as const;

const HOLD_DELAY_MS = 100;
const BAR_PADDING = 6;
// Ruang transparan ekstra agar pill yang membesar keluar dari track TIDAK terpotong di Android
const STAGE_PAD_X = 16;
const STAGE_PAD_Y = 14;
// Ekstra ukuran pill aktif saat ditahan/digeser (keluar melewati batas atas, bawah, kiri & kanan bar)
const POP_EXTRA_HEIGHT = 24;
const POP_EXTRA_WIDTH = 22;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function PillTabBar({
  expoTargetRef,
}: {
  expoTargetRef: RefObject<ComponentRef<typeof View> | null>;
}) {
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const t = useT();
  const palette = useThemePalette();
  const isLight = useSettingsStore((s) => s.theme === 'light');
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);

  const activeIndex = useMemo(() => {
    const segs = segments as string[];
    const last = segs[segs.length - 1];
    if (last === 'search') return 1;
    if (last === 'profile') return 2;
    return 0;
  }, [segments]);

  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [slots, setSlots] = useState<Record<number, SlotLayout>>({});
  const [focusBlurKey, setFocusBlurKey] = useState(0);

  // Remount ringan native BlurView tiap kali tab kembali fokus (mis. pulang dari halaman Detail)
  // supaya Android tidak kehilangan snapshot BlurTarget & jadi transparan doang
  useFocusEffect(
    useCallback(() => {
      setFocusBlurKey((k) => k + 1);
    }, []),
  );

  const slotsRef = useRef<Record<number, SlotLayout>>({});
  const activeIndexRef = useRef(activeIndex);
  const itemsRowRef = useRef<React.ComponentRef<typeof View>>(null);
  const rowWinXRef = useRef(0);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartPillCenterRef = useRef(0);
  const activeHoverRef = useRef<number>(activeIndex);
  const hasInitAnimRef = useRef(false);

  activeIndexRef.current = activeIndex;

  const pillCenterX = useRef(new Animated.Value(50)).current;
  const pillBaseW = useRef(new Animated.Value(100)).current;
  const dragProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  const findNearestIndex = useCallback((centerX: number): number => {
    let bestIdx = activeIndexRef.current;
    let bestDist = Infinity;
    for (let i = 0; i < TAB_ROUTES.length; i++) {
      const slot = slotsRef.current[i];
      if (!slot) continue;
      const dist = Math.abs(centerX - (slot.x + slot.width / 2));
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }, []);

  const animatePillToIndex = useCallback(
    (index: number, immediate = false) => {
      const slot = slotsRef.current[index];
      if (!slot) return;
      const targetCenter = slot.x + slot.width / 2;
      if (immediate) {
        pillCenterX.setValue(targetCenter);
        pillBaseW.setValue(slot.width);
        return;
      }
      Animated.parallel([
        Animated.spring(pillCenterX, {
          toValue: targetCenter,
          friction: 7,
          tension: 95,
          useNativeDriver: false,
        }),
        Animated.spring(pillBaseW, {
          toValue: slot.width,
          friction: 7,
          tension: 95,
          useNativeDriver: false,
        }),
      ]).start();
    },
    [pillCenterX, pillBaseW],
  );

  const activateDragVisuals = useCallback(() => {
    if (isDraggingRef.current) return;
    isDraggingRef.current = true;
    setDragging(true);
    Animated.spring(dragProgress, {
      toValue: 1,
      friction: 6,
      tension: 120,
      useNativeDriver: false,
    }).start();
  }, [dragProgress]);

  const releaseDragVisuals = useCallback(() => {
    isDraggingRef.current = false;
    setDragging(false);
    setHoverIndex(null);
    Animated.spring(dragProgress, {
      toValue: 0,
      friction: 6,
      tension: 105,
      useNativeDriver: false,
    }).start();
  }, [dragProgress]);

  const goToTab = useCallback((index: number) => {
    const target = TAB_ROUTES[index];
    if (!target || index === activeIndexRef.current) return;
    router.navigate(target.href as never);
  }, []);

  const allMeasured = TAB_ROUTES.every((_, i) => Boolean(slots[i]));
  const activeSlot = slots[activeIndex];
  const activeSlotX = activeSlot?.x ?? -1;
  const activeSlotW = activeSlot?.width ?? -1;
  const prevActiveIndexRef = useRef(activeIndex);

  useEffect(() => {
    if (!allMeasured || isDraggingRef.current || activeSlotW <= 0) return;
    const indexChanged = prevActiveIndexRef.current !== activeIndex;
    prevActiveIndexRef.current = activeIndex;
    if (!hasInitAnimRef.current) {
      hasInitAnimRef.current = true;
      animatePillToIndex(activeIndex, true);
    } else if (indexChanged) {
      animatePillToIndex(activeIndex, false);
    } else {
      // Sinkronkan ulang ukuran & posisi pill saat Android selesai me-layout font/teks tab aktif
      animatePillToIndex(activeIndex, true);
    }
  }, [allMeasured, activeIndex, activeSlotX, activeSlotW, animatePillToIndex]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,

        onPanResponderGrant: (evt) => {
          if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
          const pageX = evt.nativeEvent.pageX;
          const localFallbackX = pageX - rowWinXRef.current;
          const touchedIdx = findNearestIndex(localFallbackX);
          const touchedSlot = slotsRef.current[touchedIdx];
          activeHoverRef.current = touchedIdx;
          dragStartPillCenterRef.current = touchedSlot
            ? touchedSlot.x + touchedSlot.width / 2
            : localFallbackX;

          itemsRowRef.current?.measureInWindow((wx) => {
            rowWinXRef.current = wx;
            const exactIdx = findNearestIndex(pageX - wx);
            const exactSlot = slotsRef.current[exactIdx];
            if (exactSlot && !isDraggingRef.current) {
              activeHoverRef.current = exactIdx;
              dragStartPillCenterRef.current = exactSlot.x + exactSlot.width / 2;
            }
          });

          holdTimerRef.current = setTimeout(() => {
            activateDragVisuals();
            setHoverIndex(activeHoverRef.current);
            const s = slotsRef.current[activeHoverRef.current];
            if (s) {
              Animated.parallel([
                Animated.spring(pillCenterX, {
                  toValue: s.x + s.width / 2,
                  friction: 7,
                  tension: 120,
                  useNativeDriver: false,
                }),
                Animated.spring(pillBaseW, {
                  toValue: s.width,
                  friction: 7,
                  tension: 120,
                  useNativeDriver: false,
                }),
              ]).start();
            }
          }, HOLD_DELAY_MS);
        },

        onPanResponderMove: (_evt, gestureState) => {
          if (Math.abs(gestureState.dx) > 5 && !isDraggingRef.current) {
            if (holdTimerRef.current) {
              clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
            activateDragVisuals();
          }
          if (!isDraggingRef.current) return;

          const firstSlot = slotsRef.current[0];
          const lastSlot = slotsRef.current[TAB_ROUTES.length - 1];
          if (!firstSlot || !lastSlot) return;

          const minCenter = firstSlot.x + firstSlot.width / 2;
          const maxCenter = lastSlot.x + lastSlot.width / 2;
          const rawCenter = dragStartPillCenterRef.current + gestureState.dx;
          const clampedCenter = clamp(rawCenter, minCenter - 10, maxCenter + 10);

          const nearestIdx = findNearestIndex(clampedCenter);
          if (nearestIdx !== activeHoverRef.current) {
            activeHoverRef.current = nearestIdx;
            setHoverIndex(nearestIdx);
            const ns = slotsRef.current[nearestIdx];
            if (ns) {
              Animated.spring(pillBaseW, {
                toValue: ns.width,
                friction: 8,
                tension: 120,
                useNativeDriver: false,
              }).start();
            }
          }

          pillCenterX.setValue(clampedCenter);
        },

        onPanResponderRelease: (_evt, gestureState) => {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }

          const wasDragging = isDraggingRef.current;
          const targetIdx = activeHoverRef.current;

          if (wasDragging) {
            releaseDragVisuals();
            goToTab(targetIdx);
            animatePillToIndex(targetIdx, false);
            return;
          }

          const isTap = Math.abs(gestureState.dx) <= 6;
          if (isTap) {
            goToTab(targetIdx);
            animatePillToIndex(targetIdx, false);
          } else {
            animatePillToIndex(activeIndexRef.current, false);
          }
        },

        onPanResponderTerminate: () => {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          releaseDragVisuals();
          animatePillToIndex(activeIndexRef.current, false);
        },
      }),
    [
      activateDragVisuals,
      animatePillToIndex,
      findNearestIndex,
      goToTab,
      pillBaseW,
      pillCenterX,
      releaseDragVisuals,
    ],
  );

  if (keyboardOpen) return null;

  const bottomOffset =
    Math.max(insets.bottom, Platform.OS === 'web' ? 16 : 12) + 8 - STAGE_PAD_Y;
  const visualActiveIndex = dragging && hoverIndex !== null ? hoverIndex : activeIndex;
  const baseHeight = slots[visualActiveIndex]?.height || 40;
  const trackRadius = Math.round((baseHeight + BAR_PADDING * 2) / 2);
  const indicatorNativeRadius = dragging
    ? Math.round((baseHeight + POP_EXTRA_HEIGHT) / 2)
    : Math.round(baseHeight / 2);

  const extraW = dragProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, POP_EXTRA_WIDTH],
  });
  const extraH = dragProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, POP_EXTRA_HEIGHT],
  });
  const indicatorWidth = Animated.add(pillBaseW, extraW);
  const indicatorHeight = Animated.add(baseHeight, extraH);
  // Radius selalu tepat setengah tinggi agar lengkungan kapsul halus (tidak pernah lurus/terpotong)
  const indicatorRadius = Animated.divide(indicatorHeight, 2);
  const indicatorLeft = Animated.add(
    Animated.subtract(pillCenterX, Animated.divide(indicatorWidth, 2)),
    STAGE_PAD_X + BAR_PADDING,
  );
  const indicatorTop = Animated.subtract(
    STAGE_PAD_Y + BAR_PADDING,
    Animated.divide(extraH, 2),
  );

  const tabMeta: Record<
    string,
    {
      label: string;
      activeIcon: keyof typeof Ionicons.glyphMap;
      inactiveIcon: keyof typeof Ionicons.glyphMap;
    }
  > = {
    index: {
      label: t.tabs.home,
      activeIcon: 'home',
      inactiveIcon: 'home-outline',
    },
    search: {
      label: t.tabs.search,
      activeIcon: 'search',
      inactiveIcon: 'search-outline',
    },
    profile: {
      label: t.tabs.profile,
      activeIcon: 'person',
      inactiveIcon: 'person-outline',
    },
  };

  const handleSlotLayout = (index: number) => (e: LayoutChangeEvent) => {
    const { x, width, height } = e.nativeEvent.layout;
    slotsRef.current[index] = { x, width, height };
    if (index === activeIndexRef.current && !isDraggingRef.current && width > 0) {
      pillCenterX.setValue(x + width / 2);
      pillBaseW.setValue(width);
    }
    setSlots((prev) => {
      const cur = prev[index];
      if (
        cur &&
        Math.abs(cur.x - x) < 0.5 &&
        Math.abs(cur.width - width) < 0.5 &&
        Math.abs(cur.height - height) < 0.5
      ) {
        return prev;
      }
      return { ...prev, [index]: { x, width, height } };
    });
  };

  // Mode OFF (default): desain solid putih bersih. Mode ON: Liquid Glass transparan.
  const activeColor = liquidGlassEnabled
    ? isLight
      ? '#09090B'
      : '#FFFFFF'
    : palette.onPrimary;
  const inactiveColor = liquidGlassEnabled
    ? isLight
      ? 'rgba(20, 20, 24, 0.62)'
      : 'rgba(255, 255, 255, 0.68)'
    : palette.onSurfaceVariant;

  const webBlurTrackStyle =
    liquidGlassEnabled && Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px) saturate(160%)',
          WebkitBackdropFilter: 'blur(16px) saturate(160%)',
        } as object)
      : null;
  const webBlurLensStyle =
    liquidGlassEnabled && Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(10px) saturate(185%)',
          WebkitBackdropFilter: 'blur(10px) saturate(185%)',
        } as object)
      : null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.floatingWrapper, { bottom: bottomOffset }]}
    >
      <View {...panResponder.panHandlers} style={styles.barStage}>
        {/* Layer 0: Track kapsul navigasi (solid saat OFF, Liquid Glass saat ON) */}
        <View
          pointerEvents="none"
          style={[
            styles.trackBg,
            {
              borderRadius: trackRadius,
              backgroundColor: liquidGlassEnabled
                ? 'transparent'
                : palette.surfaceContainerLow,
              borderColor: liquidGlassEnabled
                ? isLight
                  ? 'rgba(255, 255, 255, 0.78)'
                  : 'rgba(255, 255, 255, 0.24)'
                : palette.outlineVariant,
            },
            webBlurTrackStyle,
          ]}
        >
          {liquidGlassEnabled ? (
            <>
              <NativeGlassSurface
                key={`track-glass-${focusBlurKey}`}
                isLight={isLight}
                glassVariant="regular"
                glassTint={
                  isLight ? 'rgba(255, 255, 255, 0.28)' : 'rgba(18, 18, 24, 0.34)'
                }
                blurRadius={12}
                blurIntensityFallback={48}
                borderRadius={trackRadius}
                blurTargetId={TABS_BLUR_TARGET_ID}
                expoTargetRef={expoTargetRef}
              />
              <LinearGradient
                colors={
                  isLight
                    ? ['rgba(255,255,255,0.40)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.14)']
                    : ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0.06)']
                }
                locations={[0, 0.52, 1]}
                style={[StyleSheet.absoluteFill, { borderRadius: trackRadius }]}
              />
            </>
          ) : null}
        </View>

        {/* Layer 1: Indikator pill aktif — solid putih saat OFF, lensa kaca transparan saat ON, keduanya membesar keluar dari track saat digeser */}
        {allMeasured ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              {
                left: indicatorLeft,
                top: indicatorTop,
                width: indicatorWidth,
                height: indicatorHeight,
                borderRadius: indicatorRadius,
                backgroundColor: liquidGlassEnabled ? 'transparent' : palette.primary,
                // Murni Liquid Glass tanpa garis border pada indicator navigasi!
                borderWidth: 0,
                borderColor: 'transparent',
              },
              webBlurLensStyle,
            ]}
          >
            {liquidGlassEnabled ? (
              <>
                {/* Saat diam cukup pakai tint frosted (track di belakang sudah ter-blur); aktifkan blur ganda hanya saat digeser */}
                {dragging ? (
                  <NativeGlassSurface
                    isLight={isLight}
                    glassVariant="clear"
                    glassTint={
                      isLight
                        ? 'rgba(255, 255, 255, 0.16)'
                        : 'rgba(255, 255, 255, 0.10)'
                    }
                    blurRadius={4}
                    blurIntensityFallback={18}
                    borderRadius={indicatorNativeRadius}
                    interactive
                    blurTargetId={TABS_BLUR_TARGET_ID}
                    expoTargetRef={expoTargetRef}
                  />
                ) : (
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        backgroundColor: isLight
                          ? 'rgba(255, 255, 255, 0.34)'
                          : 'rgba(255, 255, 255, 0.18)',
                      },
                    ]}
                  />
                )}
                <LinearGradient
                  colors={
                    dragging
                      ? [
                          'rgba(255, 255, 255, 0.38)',
                          'rgba(255, 255, 255, 0.02)',
                          'rgba(255, 255, 255, 0.18)',
                        ]
                      : [
                          'rgba(255, 255, 255, 0.24)',
                          'rgba(255, 255, 255, 0.02)',
                          'rgba(255, 255, 255, 0.10)',
                        ]
                  }
                  locations={[0, 0.48, 1]}
                  style={StyleSheet.absoluteFill}
                />
              </>
            ) : null}
          </Animated.View>
        ) : null}

        {/* Layer 2: Ikon & teks tab */}
        <View
          ref={itemsRowRef}
          onLayout={() => {
            itemsRowRef.current?.measureInWindow((wx) => {
              rowWinXRef.current = wx;
            });
          }}
          style={styles.itemsRow}
        >
          {TAB_ROUTES.map((route, index) => {
            const isFocused = visualActiveIndex === index;
            const meta = tabMeta[route.name] ?? {
              label: route.name,
              activeIcon: 'ellipse',
              inactiveIcon: 'ellipse-outline',
            };
            const itemColor = isFocused ? activeColor : inactiveColor;

            return (
              <View
                key={route.name}
                onLayout={handleSlotLayout(index)}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeIndex === index }}
                accessibilityLabel={meta.label}
                style={[
                  styles.pillItem,
                  !allMeasured && activeIndex === index && {
                    backgroundColor: liquidGlassEnabled
                      ? isLight
                        ? 'rgba(255, 255, 255, 0.34)'
                        : 'rgba(255, 255, 255, 0.18)'
                      : palette.primary,
                  },
                ]}
              >
                <Ionicons
                  name={isFocused ? meta.activeIcon : meta.inactiveIcon}
                  size={18}
                  color={itemColor}
                />
                <Text
                  style={[
                    Typography.labelSm,
                    {
                      color: itemColor,
                      fontWeight: isFocused ? '700' : '500',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {meta.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const expoTargetRef = useRef<ComponentRef<typeof View> | null>(null);

  return (
    <TabsBlurTargetProvider targetRef={expoTargetRef}>
      <View style={styles.root}>
        {/* Satu GlassBlurTarget bersama untuk seluruh tab (tidak nested agar Android ringan & stabil) */}
        <GlassBlurTarget
          id={TABS_BLUR_TARGET_ID}
          expoTargetRef={expoTargetRef}
          style={styles.root}
        >
          <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
            <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
            <Tabs.Screen name="search" options={{ title: 'Pencarian' }} />
            <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
          </Tabs>
        </GlassBlurTarget>

        <PillTabBar expoTargetRef={expoTargetRef} />
      </View>
    </TabsBlurTargetProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  floatingWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.pageMargin,
    zIndex: 50,
  },
  barStage: {
    paddingHorizontal: STAGE_PAD_X + BAR_PADDING,
    paddingVertical: STAGE_PAD_Y + BAR_PADDING,
    position: 'relative',
  },
  trackBg: {
    position: 'absolute',
    left: STAGE_PAD_X,
    right: STAGE_PAD_X,
    top: STAGE_PAD_Y,
    bottom: STAGE_PAD_Y,
    borderRadius: Radii.full,
    borderWidth: 1,
    overflow: 'hidden',
    zIndex: 0,
  },
  activeIndicator: {
    position: 'absolute',
    overflow: 'hidden',
    zIndex: 1,
  },
  itemsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 2,
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: Radii.full,
  },
});
