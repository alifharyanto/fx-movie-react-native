import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Radii } from '@/constants/theme';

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
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: Radii.full },
        variant === 'surface' && styles.surface,
        variant === 'glass' && styles.glass,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Ionicons name={icon} size={iconSize} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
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
  pressed: {
    opacity: 0.78,
    backgroundColor: Colors.surfaceContainerHighest,
  },
});
