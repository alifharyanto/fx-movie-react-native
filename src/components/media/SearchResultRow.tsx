import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MediaImage } from '@/components/ui/MediaImage';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useThemePalette } from '@/store/settingsStore';
import type { MediaItem } from '@/types';

interface SearchResultRowProps {
  item: MediaItem;
  onPress: (item: MediaItem) => void;
}

/**
 * Baris pencarian simpel ala Netflix sesuai screenshot referensi:
 * thumbnail 16:9 di kiri • judul tebal bersih di tengah • tombol play bulat tipis di kanan.
 */
export function SearchResultRow({ item, onPress }: SearchResultRowProps) {
  const palette = useThemePalette();

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.backdrop}>
        <MediaImage
          path={item.backdropPath || item.posterPath}
          size="w342"
          title={item.title}
        />
      </View>

      <Text
        style={[Typography.titleMd, styles.title, { color: palette.onSurface }]}
        numberOfLines={2}
      >
        {item.title}
      </Text>

      <View
        style={[
          styles.playRing,
          { borderColor: palette.onSurface },
        ]}
      >
        <Ionicons
          name="play"
          size={15}
          color={palette.onSurface}
          style={{ marginLeft: 2 }}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 6,
  },
  pressed: {
    opacity: 0.72,
  },
  backdrop: {
    width: 128,
    aspectRatio: 16 / 9,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#18181F',
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  playRing: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.gutterXs,
  },
});
