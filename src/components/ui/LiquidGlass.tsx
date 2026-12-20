import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useThemePalette } from '@/store/settingsStore';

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
 * Container permukaan gelap/terang solid yang bersih, ringan (60 FPS), tanpa native blur.
 */
export function LiquidGlass({
  children,
  style,
  borderRadius = 16,
  bordered = true,
}: LiquidGlassProps) {
  const palette = useThemePalette();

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

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
