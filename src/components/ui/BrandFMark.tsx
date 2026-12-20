import React from 'react';
import { StyleSheet, View } from 'react-native';

interface BrandFMarkProps {
  size?: number;
}

/**
 * Logo geometris huruf "F" merah crimson ala Netflix di atas latar transparan/hitam.
 * Dipakai untuk header utama, loading screen, dan placeholder aplikasi.
 */
export function BrandFMark({ size = 32 }: BrandFMarkProps) {
  const stemWidth = Math.max(4, Math.round(size * 0.28));
  const barHeight = Math.max(4, Math.round(size * 0.22));
  const topWidth = Math.round(size * 0.78);
  const midWidth = Math.round(size * 0.58);
  const midTop = Math.round(size * 0.41);

  return (
    <View style={[styles.box, { width: topWidth, height: size }]}>
      {/* Batang vertikal utama */}
      <View
        style={[
          styles.stem,
          {
            width: stemWidth,
            height: size,
          },
        ]}
      />
      {/* Palang atas */}
      <View
        style={[
          styles.bar,
          {
            top: 0,
            left: 0,
            width: topWidth,
            height: barHeight,
          },
        ]}
      />
      {/* Palang tengah */}
      <View
        style={[
          styles.bar,
          {
            top: midTop,
            left: 0,
            width: midWidth,
            height: Math.max(3, Math.round(barHeight * 0.92)),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'relative',
  },
  stem: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#E50914',
    borderRadius: 2,
  },
  bar: {
    position: 'absolute',
    backgroundColor: '#E50914',
    borderRadius: 2,
  },
});
