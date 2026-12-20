import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Colors, Radii, Spacing, Typography } from '@/constants/theme';

interface ChipProps {
  label: string;
  active?: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
}

export function Chip({ label, active = false, onPress, icon, iconColor }: ChipProps) {
  const textColor = active ? Colors.onPrimary : Colors.onSurface;
  const resolvedIconColor = iconColor ?? (active ? Colors.onPrimary : Colors.onSurface);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active ? styles.active : styles.inactive,
        pressed && styles.pressed,
      ]}
    >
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
  pressed: {
    opacity: 0.8,
  },
});
