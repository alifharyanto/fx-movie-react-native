import { BlurTargetView, BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import {
  AppState,
  Platform,
  StyleSheet,
  UIManager,
  View,
  type ColorValue,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

export const TABS_BLUR_TARGET_ID = 'fx-tabs-target';

// Satu BlurTarget bersama untuk seluruh tab agar Android tidak merender nested BlurTargetView yang bikin lag
const TabsBlurTargetContext = createContext<RefObject<ComponentRef<typeof View> | null> | null>(
  null,
);

export function TabsBlurTargetProvider({
  targetRef,
  children,
}: {
  targetRef: RefObject<ComponentRef<typeof View> | null>;
  children: React.ReactNode;
}) {
  return (
    <TabsBlurTargetContext.Provider value={targetRef}>
      {children}
    </TabsBlurTargetContext.Provider>
  );
}

export function useTabsBlurTargetRef() {
  return useContext(TabsBlurTargetContext);
}

type BlurOverlayModule = {
  default: React.ComponentType<{
    visible?: boolean;
    blurMode?: 'snapshot' | 'live' | 'glass';
    blurTargetId?: string;
    blurRadius?: number;
    downsampling?: number;
    maxUpdateFps?: number;
    saturation?: number;
    glassVariant?: 'regular' | 'clear';
    glassTint?: ColorValue;
    interactive?: boolean;
    fadeDuration?: number;
    blurStyle?: string;
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
  }>;
  BlurTarget: React.ComponentType<ViewProps & { id?: string; children?: React.ReactNode }>;
};

let cachedModule: BlurOverlayModule | null | undefined;

function getBlurOverlayModule(): BlurOverlayModule | null {
  if (cachedModule !== undefined) return cachedModule;
  if (Platform.OS === 'web') {
    cachedModule = null;
    return null;
  }
  try {
    const hasConfig =
      typeof UIManager.hasViewManagerConfig === 'function'
        ? UIManager.hasViewManagerConfig('SajjadBlurOverlay')
        : Boolean(UIManager.getViewManagerConfig?.('SajjadBlurOverlay'));
    if (!hasConfig) {
      cachedModule = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-blur-overlay') as BlurOverlayModule;
    cachedModule = mod?.default && mod?.BlurTarget ? mod : null;
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}

export function isNativeBlurOverlayAvailable(): boolean {
  return getBlurOverlayModule() !== null;
}

function checkExpoNativeLiquidGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

export function GlassBlurTarget({
  id = TABS_BLUR_TARGET_ID,
  expoTargetRef,
  children,
  style,
  ...rest
}: ViewProps & {
  id?: string;
  expoTargetRef?: RefObject<ComponentRef<typeof View> | null>;
}) {
  const mod = useMemo(() => getBlurOverlayModule(), []);
  if (mod) {
    const NativeTarget = mod.BlurTarget;
    return (
      <NativeTarget id={id} style={style} {...rest}>
        {children}
      </NativeTarget>
    );
  }
  if (Platform.OS === 'android') {
    return (
      <BlurTargetView ref={expoTargetRef} style={style} {...rest}>
        {children}
      </BlurTargetView>
    );
  }
  return (
    <View style={style} {...rest}>
      {children}
    </View>
  );
}

interface NativeGlassSurfaceProps {
  isLight: boolean;
  glassVariant?: 'regular' | 'clear';
  glassTint: string;
  blurRadius: number;
  blurIntensityFallback: number;
  borderRadius: number;
  interactive?: boolean;
  blurTargetId?: string;
  expoTargetRef?: RefObject<ComponentRef<typeof View> | null>;
}

/**
 * Surface Liquid Glass teroptimasi untuk Android:
 * - Memakai `dimezisBlurViewSdk31Plus` + `blurReductionFactor={6}` (GPU RenderEffect, jauh lebih ringan).
 * - Di APK Dev Build / EAS Build memakai `react-native-blur-overlay` dengan `downsampling={3}` & `maxUpdateFps={24}`.
 */
export function NativeGlassSurface({
  isLight,
  glassVariant = 'regular',
  glassTint,
  blurRadius,
  blurIntensityFallback,
  borderRadius,
  interactive = false,
  blurTargetId = TABS_BLUR_TARGET_ID,
  expoTargetRef,
}: NativeGlassSurfaceProps) {
  const mod = useMemo(() => getBlurOverlayModule(), []);
  const useExpoGlass = useMemo(() => checkExpoNativeLiquidGlass(), []);
  const ctxRef = useTabsBlurTargetRef();
  const resolvedRef = expoTargetRef ?? ctxRef ?? undefined;
  const [blurEpoch, setBlurEpoch] = useState(0);

  // Re-attach native BlurView pada Android saat app kembali dari background / layar lain
  // agar efek blur tidak berubah menjadi transparan polos
  useEffect(() => {
    if (Platform.OS !== 'android' || mod) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setBlurEpoch((n) => n + 1);
      }
    });
    const timer = setTimeout(() => setBlurEpoch((n) => n + 1), 120);
    return () => {
      sub.remove();
      clearTimeout(timer);
    };
  }, [mod]);

  if (mod) {
    const NativeOverlay = mod.default;
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <NativeOverlay
          visible
          blurMode="glass"
          blurTargetId={blurTargetId}
          glassVariant={glassVariant}
          glassTint={glassTint}
          blurRadius={blurRadius}
          downsampling={2}
          maxUpdateFps={30}
          saturation={1.8}
          interactive={interactive}
          fadeDuration={0}
          blurStyle={isLight ? 'systemThinMaterial' : 'systemUltraThinMaterial'}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {useExpoGlass ? (
        <GlassView
          glassEffectStyle={glassVariant}
          colorScheme={isLight ? 'light' : 'dark'}
          tintColor={glassTint}
          isInteractive={interactive}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      ) : (
        <BlurView
          key={`blur-${blurEpoch}-${isLight ? 'l' : 'd'}`}
          blurTarget={Platform.OS === 'android' ? resolvedRef : undefined}
          intensity={blurIntensityFallback}
          tint={isLight ? 'light' : 'dark'}
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : 'none'}
          blurReductionFactor={3}
          style={[StyleSheet.absoluteFill, { borderRadius, overflow: 'hidden' }]}
        />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: glassTint, borderRadius },
        ]}
      />
    </View>
  );
}
