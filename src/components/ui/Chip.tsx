import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { useSettingsStore } from '@/store/settingsStore';

interface ChipProps {
  label: string;
  active?: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
}

export function Chip({ label, active = false, onPress, icon, iconColor }: ChipProps) {
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const isLight = useSettingsStore((s) => s.theme === 'light');

  const textColor = liquidGlassEnabled
    ? active
      ? isLight
        ? '#09090B'
        : '#FFFFFF'
      : isLight
        ? 'rgba(20,20,24,0.78)'
        : 'rgba(255,255,255,0.86)'
    : active
      ? Colors.onPrimary
      : Colors.onSurface;
  const resolvedIconColor = iconColor ?? textColor;

  const webBlur =
    liquidGlassEnabled && Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(14px) saturate(160%)',
          WebkitBackdropFilter: 'blur(14px) saturate(160%)',
        } as object)
      : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        liquidGlassEnabled
          ? active
            ? isLight
              ? styles.glassActiveLight
              : styles.glassActiveDark
            : isLight
              ? styles.glassInactiveLight
              : styles.glassInactiveDark
          : active
            ? styles.active
            : styles.inactive,
        webBlur,
        pressed && styles.pressed,
      ]}
    >
      {liquidGlassEnabled ? (
        <LinearGradient
          pointerEvents="none"
          colors={
            active
              ? ['rgba(255,255,255,0.28)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.14)']
              : ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0.06)']
          }
          locations={[0, 0.5, 1]}
          style={[StyleSheet.absoluteFill, { borderRadius: Radii.full }]}
        />
      ) : null}
      {icon ? <Ionicons name={icon} size={13} color={resolvedIconColor} /> : null}
      <Text style={[Typography.labelMd, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.gutterXs,
    paddingHorizontal: Spacing.gutterMd,
    paddingVertical: 6,
    borderRadius: Radii.full,
    overflow: 'hidden',
  },
  active: {
    backgroundColor: Colors.primary,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  inactive: {
    backgroundColor: Colors.surfaceGlass,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  glassActiveDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.48)',
  },
  glassInactiveDark: {
    backgroundColor: 'rgba(22, 22, 28, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  glassActiveLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
  },
  glassInactiveLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.62)',
  },
  pressed: {
    opacity: 0.8,
  },
});
