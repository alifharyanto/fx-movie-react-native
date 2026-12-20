import { Ionicons } from '@expo/vector-icons';
import { Image, ImageStyle } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { StyleProp, StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { getTmdbImageUrl } from '@/services/tmdb';

interface MediaImageProps {
  path: string | null | undefined;
  size?: 'w342' | 'w500' | 'w780' | 'w1280' | 'original';
  title?: string;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain';
}

export function MediaImage({
  path,
  size = 'w500',
  title,
  style,
  contentFit = 'cover',
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);
  const uri = getTmdbImageUrl(path, size);

  if (!uri || failed) {
    return (
      <View style={[styles.fallback, style]}>
        <LinearGradient
          colors={[Colors.surfaceContainerHigh, Colors.surfaceContainerLowest]}
          style={StyleSheet.absoluteFill}
        />
        <Ionicons name="film-outline" size={26} color={Colors.outline} />
        {title ? (
          <Text style={[Typography.labelSm, styles.fallbackTitle]} numberOfLines={2}>
            {title}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={[styles.image, style]}
      contentFit={contentFit}
      transition={200}
      cachePolicy="memory-disk"
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.surfaceContainer,
  },
  fallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.gutterXs,
    padding: Spacing.gutterSm,
    backgroundColor: Colors.surfaceContainer,
  },
  fallbackTitle: {
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
});
