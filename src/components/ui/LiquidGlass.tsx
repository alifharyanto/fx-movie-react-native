import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSettingsStore, useThemePalette } from '@/store/settingsStore';

interface LiquidGlassProps {
  children: React.ReactNode;
  intensity?: number;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
  tintOverride?: 'dark' | 'light' | 'default';
  bordered?: boolean;
  liveBlur?: boolean;
}

/**
 * Container permukaan adaptif:
 * - Saat `liquidGlassEnabled` OFF (default): permukaan solid bersih sesuai tema.
 * - Saat `liquidGlassEnabled` ON: efek kaca transparan (sheen LinearGradient + rim border + backdropFilter web).
 */
export function LiquidGlass({
  children,
  style,
  borderRadius = 16,
  tintOverride = 'default',
  bordered = true,
}: LiquidGlassProps) {
  const palette = useThemePalette();
  const theme = useSettingsStore((s) => s.theme);
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const isLight = tintOverride === 'default' ? theme === 'light' : tintOverride === 'light';

  if (!liquidGlassEnabled) {
    return (
      <View
        style={[
          styles.container,
          {
            borderRadius,
            backgroundColor: palette.surfaceContainer,
            borderColor: bordered ? palette.outlineVariant : 'transparent',
            borderWidth: bordered ? 1 : 0,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  const webBlur =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px) saturate(160%)',
          WebkitBackdropFilter: 'blur(16px) saturate(160%)',
        } as object)
      : null;

  return (
    <View
      style={[
        styles.container,
        {
          borderRadius,
          backgroundColor: isLight
            ? 'rgba(255, 255, 255, 0.28)'
            : 'rgba(22, 22, 28, 0.42)',
          borderColor: bordered
            ? isLight
              ? 'rgba(255, 255, 255, 0.68)'
              : 'rgba(255, 255, 255, 0.26)'
            : 'transparent',
          borderWidth: bordered ? 1 : 0,
        },
        webBlur,
        style,
      ]}
    >
      <LinearGradient
        pointerEvents="none"
        colors={
          isLight
            ? ['rgba(255,255,255,0.40)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.16)']
            : ['rgba(255,255,255,0.18)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0.08)']
        }
        locations={[0, 0.5, 1]}
        style={[StyleSheet.absoluteFill, { borderRadius }]}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
