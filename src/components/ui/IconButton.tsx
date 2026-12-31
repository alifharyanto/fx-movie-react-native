import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Radii } from '@/constants/theme';
import { useSettingsStore } from '@/store/settingsStore';

interface IconButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  iconSize?: number;
  color?: string;
  variant?: 'surface' | 'glass' | 'ghost';
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  size = 40,
  iconSize = 20,
  color = Colors.onSurface,
  variant = 'surface',
  style,
}: IconButtonProps) {
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const isLight = useSettingsStore((s) => s.theme === 'light');
  const useGlass = liquidGlassEnabled && variant !== 'ghost';

  const webBlur =
    useGlass && Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(14px) saturate(160%)',
          WebkitBackdropFilter: 'blur(14px) saturate(160%)',
        } as object)
      : null;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: Radii.full },
        useGlass
          ? isLight
            ? styles.liquidLight
            : styles.liquidDark
          : [
              variant === 'surface' && styles.surface,
              variant === 'glass' && styles.glass,
            ],
        webBlur,
        pressed && styles.pressed,
        style,
      ]}
    >
      {useGlass ? (
        <LinearGradient
          pointerEvents="none"
          colors={
            isLight
              ? ['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.16)']
              : ['rgba(255,255,255,0.20)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0.08)']
          }
          locations={[0, 0.5, 1]}
          style={[StyleSheet.absoluteFill, { borderRadius: Radii.full }]}
        />
      ) : null}
      <Ionicons name={icon} size={iconSize} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  surface: {
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  glass: {
    backgroundColor: Colors.surfaceLowestGlass,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  liquidDark: {
    backgroundColor: 'rgba(22, 22, 28, 0.44)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.26)',
  },
  liquidLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.72)',
  },
  pressed: {
    opacity: 0.78,
  },
});
