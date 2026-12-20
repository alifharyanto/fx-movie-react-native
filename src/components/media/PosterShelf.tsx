import React, { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { MediaImage } from '@/components/ui/MediaImage';
import { Colors, Typography } from '@/constants/theme';
import { useThemePalette } from '@/store/settingsStore';
import type { MediaItem } from '@/types';

interface PosterShelfProps {
  title: string;
  badgeLabel?: string;
  rightLabel?: string;
  onPressRight?: () => void;
  items: MediaItem[];
  showRank?: boolean;
  onPressItem: (item: MediaItem) => void;
}

/**
 * Rak poster 100% ala Netflix: poster bersih 2:3 (112x168), sudut 4px,
 * jarak rapat 8px, tanpa teks ramai di bawah poster.
 */
export const PosterShelf = React.memo(function PosterShelf({
  title,
  badgeLabel,
  rightLabel,
  onPressRight,
  items,
  showRank = false,
  onPressItem,
}: PosterShelfProps) {
  const palette = useThemePalette();

  const renderItem = useCallback(
    ({ item, index }: { item: MediaItem; index: number }) => (
      <Pressable
        onPress={() => onPressItem(item)}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.posterWrap}>
          <MediaImage path={item.posterPath} size="w342" title={item.title} />
          {showRank ? (
            <View style={styles.rankBadge}>
              <Text style={styles.rankNum}>{index + 1}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    ),
    [onPressItem, showRank],
  );

  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          {badgeLabel ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badgeLabel}</Text>
            </View>
          ) : null}
          <Text
            style={[styles.heading, { color: palette.onSurface }]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
        {rightLabel ? (
          <Pressable onPress={onPressRight} hitSlop={8}>
            <Text style={[Typography.labelSm, { color: palette.onSurfaceVariant }]}>
              {rightLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => `${item.mediaType}-${item.id}`}
        renderItem={renderItem}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rowContent}
        ItemSeparatorComponent={() => <View style={{ width: 8 }} />}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={3}
        removeClippedSubviews
      />
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },
  header: {
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: Colors.accent,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  heading: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  rowContent: {
    paddingHorizontal: 14,
  },
  card: {
    width: 112,
  },
  pressed: {
    opacity: 0.78,
  },
  posterWrap: {
    width: 112,
    height: 168,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#181818',
  },
  rankBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: Colors.accent,
    borderBottomLeftRadius: 5,
  },
  rankNum: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
