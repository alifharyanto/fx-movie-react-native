import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Button } from '@/components/ui/Button';
import { MediaImage } from '@/components/ui/MediaImage';
import { GENRE_MAP } from '@/constants/sampleCatalog';
import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { useSettingsStore, useT } from '@/store/settingsStore';
import type { MediaItem } from '@/types';

interface HeroStageProps {
  items: MediaItem[];
  onPlay: (item: MediaItem) => void;
  onDetail: (item: MediaItem) => void;
}

export function HeroStage({ items, onPlay, onDetail }: HeroStageProps) {
  const t = useT();
  const autoRotate = useSettingsStore((s) => s.heroAutoRotate);
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.max(280, windowWidth - Spacing.pageMargin * 2);

  const slides = items.slice(0, 12);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!autoRotate || slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % slides.length;
        scrollRef.current?.scrollTo({ x: next * cardWidth, animated: true });
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [autoRotate, slides.length, cardWidth]);

  if (slides.length === 0) return null;

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
    if (idx >= 0 && idx < slides.length) {
      setActiveIndex(idx);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.carouselShell, { width: cardWidth }]}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleMomentumEnd}
          scrollEventThrottle={16}
        >
          {slides.map((item) => {
            const firstGenre = item.genreIds[0] ? GENRE_MAP[item.genreIds[0]] : undefined;
            const typeLabel =
              item.mediaType === 'tv'
                ? t.detail.seriesLabel
                : item.mediaType === 'anime'
                  ? 'Anime'
                  : t.detail.movieLabel;
            const metaParts = [firstGenre, typeLabel, item.year].filter(Boolean);

            return (
              <View
                key={`${item.mediaType}-${item.id}`}
                style={[styles.slide, { width: cardWidth }]}
              >
                <MediaImage
                  path={item.posterPath || item.backdropPath}
                  size="w780"
                  title={item.title}
                />

                <LinearGradient
                  colors={['transparent', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.92)']}
                  locations={[0.32, 0.66, 1]}
                  style={StyleSheet.absoluteFill}
                />

                <View style={styles.overlayBottom}>
                  <View style={styles.titleBlock}>
                    <Text style={[Typography.labelMd, styles.metaText]} numberOfLines={1}>
                      {metaParts.join(' • ')}
                    </Text>
                    <Text
                      style={[Typography.displayLgMobile, styles.title]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>
                  </View>

                  <View style={styles.actionsRow}>
                    <View style={styles.actionCell}>
                      <Button
                        label={t.home.play}
                        icon="play"
                        variant="primary"
                        fullWidth
                        onPress={() => onPlay(item)}
                      />
                    </View>
                    <View style={styles.actionCell}>
                      <Button
                        label={t.home.detail}
                        icon="information-circle-outline"
                        variant="secondary"
                        fullWidth
                        onPress={() => onDetail(item)}
                      />
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>

      {/* Dot indicators untuk 10+ trending posters */}
      {slides.length > 1 ? (
        <View style={styles.dotsRow}>
          {slides.map((item, idx) => (
            <View
              key={`dot-${item.mediaType}-${item.id}`}
              style={[
                styles.dot,
                idx === activeIndex && styles.dotActive,
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.pageMargin,
    gap: 10,
  },
  carouselShell: {
    aspectRatio: 3 / 4,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    backgroundColor: Colors.surfaceContainer,
  },
  slide: {
    height: '100%',
    position: 'relative',
  },
  overlayBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: Spacing.gutterLg,
    gap: Spacing.gutterMd,
  },
  titleBlock: {
    gap: Spacing.gutterXs,
  },
  metaText: {
    color: '#D1D5DB',
  },
  title: {
    color: '#FFFFFF',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.gutterMd,
  },
  actionCell: {
    flex: 1,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 9999,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  dotActive: {
    width: 18,
    backgroundColor: Colors.accent,
  },
});
