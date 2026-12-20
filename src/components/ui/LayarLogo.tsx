import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { Spacing, Typography } from '@/constants/theme';
import { APP_INFO } from '@/lib/information';
import { useThemePalette } from '@/store/settingsStore';

interface LayarLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export function LayarLogo({ size = 'md' }: LayarLogoProps) {
  const palette = useThemePalette();
  const markSize = size === 'lg' ? 30 : size === 'sm' ? 18 : 22;
  const textStyle =
    size === 'lg'
      ? { ...Typography.headlineLg, fontSize: 25, letterSpacing: 1.2 }
      : size === 'sm'
        ? { ...Typography.labelLg, letterSpacing: 0.8 }
        : { ...Typography.headlineMd, letterSpacing: 1 };

  return (
    <View style={styles.row}>
      <BrandFMark size={markSize} />
      <Text style={[textStyle, { color: palette.onSurface }]}>
        {APP_INFO.appName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.gutterSm,
  },
});
