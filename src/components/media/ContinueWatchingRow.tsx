import { Ionicons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { MediaImage } from '@/components/ui/MediaImage';
import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { formatRemainingMinutes } from '@/services/vidlink';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';
import type { VidlinkProgressEntry } from '@/types';

interface ContinueWatchingRowProps {
  items: VidlinkProgressEntry[];
  onPressItem: (entry: VidlinkProgressEntry) => void;
}

export const ContinueWatchingRow = React.memo(function ContinueWatchingRow({
  items,
  onPressItem,
}: ContinueWatchingRowProps) {
  const t = useT();
  const language = useSettingsStore((s) => s.language);
  const palette = useThemePalette();

  const renderItem = useCallback(
    ({ item: entry }: { item: VidlinkProgressEntry }) => {
      const watched = entry.progress?.watched ?? 0;
      const duration = entry.progress?.duration ?? 0;
      const pct = duration > 0 ? Math.min(100, Math.max(4, (watched / duration) * 100)) : 0;
      const episodeLabel =
        entry.type !== 'movie' && entry.last_season_watched && entry.last_episode_watched
          ? `M${entry.last_season_watched}:E${entry.last_episode_watched}`
          : entry.type === 'anime'
            ? 'Anime'
            : t.detail.movieLabel;
      const remaining = formatRemainingMinutes(watched, duration);

      return (
        <Pressable
          onPress={() => onPressItem(entry)}
          style={({ pressed }) => [
            styles.card,
            {
              backgroundColor: palette.surfaceContainer,
              borderColor: palette.outlineVariant,
            },
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.thumbWrap}>
            <MediaImage
              path={entry.backdrop_path || entry.poster_path}
              size="w342"
              title={entry.title}
            />
            <View style={styles.playOverlay}>
              <View style={styles.playCircle}>
                <Ionicons name="play" size={16} color="#FFFFFF" />
              </View>
            </View>
          </View>
          <View style={styles.body}>
            <View style={styles.metaBlock}>
              <Text
                style={[Typography.titleMd, { color: palette.onSurface, fontSize: 14 }]}
                numberOfLines={1}
              >
                {entry.title}
              </Text>
              <Text
                style={[Typography.labelSm, { color: palette.onSurfaceVariant }]}
                numberOfLines={1}
              >
                {episodeLabel} • {remaining}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pct}%` }]} />
            </View>
          </View>
        </Pressable>
      );
    },
    [onPressItem, palette.onSurface, palette.onSurfaceVariant, palette.outlineVariant, palette.surfaceContainer, t.detail.movieLabel],
  );

  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={[Typography.headlineMd, { color: palette.onSurface }]}>
          {t.home.continueWatching}
        </Text>
        <Text style={[Typography.labelSm, { color: palette.onSurfaceVariant }]}>
          {items.length} {language === 'en' ? 'titles' : 'tayangan'}
        </Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={(entry) => `${entry.type}-${entry.id}`}
        renderItem={renderItem}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rowContent}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.gutterMd }} />}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={3}
        removeClippedSubviews
      />
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    gap: Spacing.gutterMd,
  },
  header: {
    paddingHorizontal: Spacing.pageMargin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowContent: {
    paddingHorizontal: Spacing.pageMargin,
  },
  card: {
    width: 174,
    borderRadius: Radii.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.85,
  },
  thumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#1E1E28',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(0,0,0,0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  body: {
    padding: Spacing.gutterMd,
    gap: Spacing.gutterSm,
  },
  metaBlock: {
    gap: 2,
  },
  progressTrack: {
    width: '100%',
    height: 4,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
    borderRadius: Radii.full,
  },
});
