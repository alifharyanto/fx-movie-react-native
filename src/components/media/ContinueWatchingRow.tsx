import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MediaImage } from '@/components/ui/MediaImage';
import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { getEntryProgressStats } from '@/services/vidlink';
import { useMediaStore, type MediaRating } from '@/store/mediaStore';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';
import type { VidlinkProgressEntry } from '@/types';

interface ContinueWatchingRowProps {
  items: VidlinkProgressEntry[];
  onPressItem: (entry: VidlinkProgressEntry) => void;
}

/**
 * Kartu Lanjutkan Menonton di Beranda — DISAMAKAN 100% dengan kartu di Profile:
 * poster vertikal 2:3 + Play circle + bar merah + footer bar (i) Info | ⋮ Menu.
 */
export const ContinueWatchingRow = React.memo(function ContinueWatchingRow({
  items,
  onPressItem,
}: ContinueWatchingRowProps) {
  const t = useT();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const palette = useThemePalette();
  const isEn = language === 'en';

  const ratingsMap = useMediaStore((s) => s.ratingsMap);
  const setMediaRating = useMediaStore((s) => s.setMediaRating);
  const removeProgressItem = useMediaStore((s) => s.removeProgressItem);

  const [sheetTarget, setSheetTarget] = useState<VidlinkProgressEntry | null>(null);

  const cardFooterBg = theme === 'light' ? '#F3F4F6' : '#1A1A1F';
  const dividerColor = theme === 'light' ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.14)';

  const activeRating: MediaRating | undefined = sheetTarget
    ? ratingsMap[`${sheetTarget.type}:${sheetTarget.id}`]
    : undefined;

  const openDetail = (entry: VidlinkProgressEntry) => {
    router.push({
      pathname: '/detail/[type]/[id]',
      params: {
        type: entry.type,
        id: String(entry.id),
        title: entry.title,
      },
    });
  };

  const renderItem = useCallback(
    ({ item: entry }: { item: VidlinkProgressEntry }) => {
      const { percent: pct } = getEntryProgressStats(entry);

      return (
        <View style={styles.posterCard}>
          <Pressable
            onPress={() => onPressItem(entry)}
            style={({ pressed }) => [styles.posterBox, pressed && styles.pressed]}
          >
            <MediaImage
              path={entry.poster_path || entry.backdrop_path}
              size="w342"
              title={entry.title}
            />
            <View style={styles.playOverlay}>
              <View style={styles.playCircle}>
                <Ionicons name="play" size={20} color="#FFFFFF" style={{ marginLeft: 2 }} />
              </View>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pct}%` }]} />
            </View>
          </Pressable>

          {/* Footer bar persis Profile & Netflix: (i) Info | ⋮ Menu */}
          <View style={[styles.cardFooter, { backgroundColor: cardFooterBg }]}>
            <Pressable
              onPress={() => openDetail(entry)}
              hitSlop={6}
              accessibilityLabel="Info"
              style={styles.footerBtn}
            >
              <Ionicons
                name="information-circle-outline"
                size={22}
                color={palette.onSurface}
              />
            </Pressable>

            <View style={[styles.footerDivider, { backgroundColor: dividerColor }]} />

            <Pressable
              onPress={() => setSheetTarget(entry)}
              hitSlop={6}
              accessibilityLabel="More options"
              style={styles.footerBtn}
            >
              <Ionicons
                name="ellipsis-vertical"
                size={19}
                color={palette.onSurface}
              />
            </Pressable>
          </View>
        </View>
      );
    },
    [onPressItem, cardFooterBg, dividerColor, palette.onSurface],
  );

  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={[Typography.headlineMd, { color: palette.onSurface }]}>
          {t.home.continueWatching}
        </Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={(entry) => `${entry.type}-${entry.id}`}
        renderItem={renderItem}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rowContent}
        ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={4}
        removeClippedSubviews
      />

      {/* Bottom Sheet Menu ⋮ identik dengan Profile */}
      <Modal
        visible={Boolean(sheetTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setSheetTarget(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setSheetTarget(null)}>
          <Pressable style={styles.sheetContainer} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle} numberOfLines={1}>
                {sheetTarget?.title}
              </Text>
              <Pressable onPress={() => setSheetTarget(null)} hitSlop={10}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                if (!sheetTarget) return;
                const target = sheetTarget;
                setSheetTarget(null);
                openDetail(target);
              }}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}
            >
              <Ionicons name="information-circle-outline" size={22} color="#FFFFFF" />
              <Text style={styles.sheetRowText}>
                {isEn ? 'Episodes & info' : 'Episode & info'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (!sheetTarget) return;
                setMediaRating(
                  sheetTarget.type,
                  sheetTarget.id,
                  activeRating === 'dislike' ? null : 'dislike',
                );
                setSheetTarget(null);
              }}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}
            >
              <Ionicons
                name={activeRating === 'dislike' ? 'thumbs-down' : 'thumbs-down-outline'}
                size={22}
                color={activeRating === 'dislike' ? Colors.accent : '#FFFFFF'}
              />
              <Text style={styles.sheetRowText}>
                {isEn ? 'Not for me' : 'Tidak suka'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (!sheetTarget) return;
                setMediaRating(
                  sheetTarget.type,
                  sheetTarget.id,
                  activeRating === 'like' ? null : 'like',
                );
                setSheetTarget(null);
              }}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}
            >
              <Ionicons
                name={activeRating === 'like' ? 'thumbs-up' : 'thumbs-up-outline'}
                size={22}
                color={activeRating === 'like' ? Colors.accent : '#FFFFFF'}
              />
              <Text style={styles.sheetRowText}>
                {isEn ? 'I like this' : 'Suka'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (!sheetTarget) return;
                setMediaRating(
                  sheetTarget.type,
                  sheetTarget.id,
                  activeRating === 'love' ? null : 'love',
                );
                setSheetTarget(null);
              }}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}
            >
              <Ionicons
                name={activeRating === 'love' ? 'heart' : 'heart-outline'}
                size={22}
                color={activeRating === 'love' ? Colors.accent : '#FFFFFF'}
              />
              <Text style={styles.sheetRowText}>
                {isEn ? 'Love this!' : 'Sangat suka!'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (!sheetTarget) return;
                removeProgressItem(sheetTarget.id);
                setSheetTarget(null);
              }}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}
            >
              <Ionicons name="close-circle-outline" size={22} color="#EF4444" />
              <Text style={[styles.sheetRowText, { color: '#EF4444' }]}>
                {isEn ? 'Remove from row' : 'Hapus dari Lanjutkan'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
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
  posterCard: {
    width: 118,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#18181F',
  },
  posterBox: {
    width: '100%',
    aspectRatio: 2 / 3,
    backgroundColor: '#1E1E28',
  },
  pressed: {
    opacity: 0.78,
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 42,
    height: 42,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3.5,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
  },
  cardFooter: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerBtn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerDivider: {
    width: 1,
    height: 18,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#232326',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 18,
    paddingBottom: 32,
    paddingHorizontal: 18,
    gap: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
    paddingRight: 12,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 14,
  },
  sheetRowText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#FFFFFF',
  },
});
