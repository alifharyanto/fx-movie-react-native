import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MediaImage } from '@/components/ui/MediaImage';
import { useIsOnline } from '@/hooks/useIsOnline';
import { isOfflineDownloadSupportedMobile } from '@/services/offlineDownload';
import {
  formatDownloadBytes,
  useDownloadStore,
  type MobileDownloadItem,
} from '@/store/downloadStore';
import { useMediaStore } from '@/store/mediaStore';
import { useThemePalette } from '@/store/settingsStore';

function formatEpisodeTag(
  mediaType?: string | null,
  season?: number | null,
  episode?: number | null,
  mediaKey?: string,
): string | null {
  if (season && episode && (mediaType === 'tv' || mediaType === 'anime')) {
    return `S${season}:EP${episode}`;
  }
  if (mediaKey) {
    const match = mediaKey.match(/^tv:\d+:s(\d+)e(\d+)$/i);
    if (match) return `S${match[1]}:EP${match[2]}`;
  }
  return null;
}

function CircularRing({ progress, size = 26 }: { progress: number; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.38)',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: `${Math.max(4, Math.min(100, progress))}%`,
          backgroundColor: '#FFFFFF',
        }}
      />
    </View>
  );
}

export default function DownloadsScreen() {
  const palette = useThemePalette();
  const isOnline = useIsOnline();
  const isSupported = isOfflineDownloadSupportedMobile();

  const items = useDownloadStore((s) => s.items);
  const hydrated = useDownloadStore((s) => s.hydrated);
  const hydrate = useDownloadStore((s) => s.hydrate);
  const startDownload = useDownloadStore((s) => s.startDownload);
  const removeMany = useDownloadStore((s) => s.removeMany);
  const cancelOrRemove = useDownloadStore((s) => s.cancelOrRemove);

  const trending = useMediaStore((s) => s.trending);
  const popularMovies = useMediaStore((s) => s.popularMovies);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  useEffect(() => {
    if (!hydrated) void hydrate();
  }, [hydrated, hydrate]);

  const promoPosters = useMemo(() => {
    return [...trending, ...popularMovies].filter((m) => m.posterPath).slice(0, 3);
  }, [trending, popularMovies]);

  const totalSelectedBytes = useMemo(() => {
    return items
      .filter((x) => selectedKeys.includes(x.mediaKey))
      .reduce((acc, x) => acc + (x.sizeBytes || 0), 0);
  }, [items, selectedKeys]);

  const totalStorageBytes = useMemo(
    () => items.reduce((acc, x) => acc + (x.sizeBytes || 0), 0),
    [items],
  );

  const toggleSelect = (mediaKey: string) => {
    setSelectedKeys((prev) =>
      prev.includes(mediaKey) ? prev.filter((k) => k !== mediaKey) : [...prev, mediaKey],
    );
  };

  const enterSelection = (mediaKey: string) => {
    setSelectionMode(true);
    setSelectedKeys((prev) => (prev.includes(mediaKey) ? prev : [...prev, mediaKey]));
  };

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedKeys([]);
  };

  const handleDeleteSelected = () => {
    if (selectedKeys.length === 0) return;
    removeMany(selectedKeys);
    exitSelection();
  };

  const handlePressItem = (item: MobileDownloadItem) => {
    if (selectionMode) {
      toggleSelect(item.mediaKey);
      return;
    }
    if (item.status === 'downloading') {
      Alert.alert(
        'Batalkan unduhan?',
        `Unduhan "${item.title}" sedang berjalan (${item.progress}%). Yakin ingin membatalkan?`,
        [
          { text: 'Lanjutkan', style: 'cancel' },
          {
            text: 'Batalkan',
            style: 'destructive',
            onPress: () => cancelOrRemove(item.mediaKey),
          },
        ],
      );
      return;
    }
    if (item.status === 'error') {
      Alert.alert(
        'Unduhan Gagal',
        item.error || 'Terjadi kesalahan saat menyiapkan unduhan.',
        [
          { text: 'Tutup', style: 'cancel' },
          {
            text: 'Hapus',
            style: 'destructive',
            onPress: () => cancelOrRemove(item.mediaKey),
          },
          {
            text: 'Coba Lagi',
            onPress: () => {
              void startDownload({
                id: item.id,
                mediaType: item.mediaType,
                season: item.season,
                episode: item.episode,
                title: item.title,
                posterPath: item.posterPath,
                backdropPath: item.backdropPath,
                ageRating: item.ageRating,
              }).catch(() => {});
            },
          },
        ],
      );
      return;
    }
    if (item.manifestUri) {
      router.push({
        pathname: '/player/[type]/[id]',
        params: {
          type: item.mediaType,
          id: String(item.id),
          title: item.title,
          season: String(item.season),
          episode: String(item.episode),
          posterPath: item.posterPath ?? '',
          backdropPath: item.backdropPath ?? '',
          ageRating: item.ageRating,
          offline: '1',
          mediaKey: item.mediaKey,
          streamType: item.streamType ?? 'dash',
          fromDetail: '0',
        },
      });
      return;
    }
    if (!isOnline) {
      Alert.alert(
        'Berkas Offline Belum Tersedia',
        'Unduhan ini belum tersimpan lengkap di perangkat. Sambungkan internet lalu unduh ulang agar bisa ditonton offline.',
      );
      return;
    }
    router.push({
      pathname: '/player/[type]/[id]',
      params: {
        type: item.mediaType,
        id: String(item.id),
        title: item.title,
        season: String(item.season),
        episode: String(item.episode),
        posterPath: item.posterPath ?? '',
        backdropPath: item.backdropPath ?? '',
        ageRating: item.ageRating,
        fromDetail: '0',
      },
    });
  };

  if (!isSupported) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.surfaceDim }]}>
        <View style={styles.emptyWeb}>
          <Ionicons name="cloud-offline-outline" size={44} color="#9CA3AF" />
          <Text style={styles.emptyWebTitle}>Unduhan Tidak Tersedia di Web</Text>
          <Text style={styles.emptyWebDesc}>
            Gunakan aplikasi FX Movie Android atau Desktop (.exe) untuk fitur unduhan.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.surfaceDim }]}
      edges={['top']}
    >
      {/* Header normal vs Header Biru Selection Mode (Screenshot 4 & 5) */}
      {selectionMode ? (
        <View style={styles.selectionHeader}>
          <View style={styles.headerLeft}>
            <Pressable onPress={exitSelection} hitSlop={10}>
              <Ionicons name="close" size={26} color="#FFFFFF" />
            </Pressable>
            <Text style={styles.selectionTitle}>
              {selectedKeys.length} ({formatDownloadBytes(totalSelectedBytes)})
            </Text>
          </View>
          <Pressable
            onPress={handleDeleteSelected}
            hitSlop={10}
            disabled={selectedKeys.length === 0}
            style={({ pressed }) => [pressed && { opacity: 0.65 }]}
          >
            <Ionicons
              name="trash-outline"
              size={24}
              color={selectedKeys.length === 0 ? 'rgba(255,255,255,0.45)' : '#FFFFFF'}
            />
          </Pressable>
        </View>
      ) : (
        <View style={styles.normalHeader}>
          <View style={styles.headerLeft}>
            <Pressable onPress={() => router.back()} hitSlop={10}>
              <Ionicons name="arrow-back" size={25} color={palette.onSurface} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: palette.onSurface }]}>Unduhan</Text>
          </View>
          {items.length > 0 ? (
            <Pressable onPress={() => setSelectionMode(true)} hitSlop={10}>
              <Ionicons name="pencil-outline" size={22} color={palette.onSurface} />
            </Pressable>
          ) : null}
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.subInfoRow}>
          <Ionicons name="settings-outline" size={20} color="#D1D5DB" />
          <Text style={[styles.subInfoText, { color: palette.onSurface }]}>
            Penyimpanan Offline
          </Text>
          <Text style={styles.subInfoMuted}>
            • {items.length} tayangan • {formatDownloadBytes(totalStorageBytes)}
          </Text>
        </View>

        {items.map((item) => {
          const isSelected = selectedKeys.includes(item.mediaKey);
          const epTag = formatEpisodeTag(item.mediaType, item.season, item.episode, item.mediaKey);
          return (
            <Pressable
              key={item.mediaKey}
              onPress={() => handlePressItem(item)}
              onLongPress={() => enterSelection(item.mediaKey)}
              delayLongPress={360}
              style={({ pressed }) => [
                styles.row,
                isSelected && styles.rowSelected,
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={styles.thumbWrap}>
                <MediaImage
                  path={item.backdropPath || item.posterPath}
                  size="w342"
                  style={styles.thumb}
                />
                <View style={styles.thumbPlayShade}>
                  <View style={styles.thumbPlayCircle}>
                    <Ionicons name="play" size={18} color="#FFFFFF" style={{ marginLeft: 2 }} />
                  </View>
                </View>
              </View>

              <View style={styles.rowMeta}>
                <Text style={[styles.rowTitle, { color: palette.onSurface }]} numberOfLines={2}>
                  {item.title}
                </Text>
                {item.status === 'downloading' ? (
                  <>
                    <View style={styles.metaInlineRow}>
                      {epTag ? (
                        <View style={styles.epBadge}>
                          <Text style={styles.epBadgeText}>{epTag}</Text>
                        </View>
                      ) : null}
                      <Text style={styles.downloadingText}>
                        Mengunduh: {item.progress}%
                      </Text>
                    </View>
                    <Text style={styles.rowSub}>
                      {item.sizeBytes > 0 ? formatDownloadBytes(item.sizeBytes) : 'Menyiapkan...'}
                    </Text>
                  </>
                ) : item.status === 'error' ? (
                  <View style={styles.metaInlineRow}>
                    {epTag ? (
                      <View style={styles.epBadge}>
                        <Text style={styles.epBadgeText}>{epTag}</Text>
                      </View>
                    ) : null}
                    <Text style={[styles.errorText, { flex: 1 }]} numberOfLines={1}>
                      {item.error || 'Gagal menyiapkan unduhan'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.metaInlineRow}>
                    {epTag ? (
                      <View style={styles.epBadge}>
                        <Text style={styles.epBadgeText}>{epTag}</Text>
                      </View>
                    ) : null}
                    <Text style={styles.rowSub}>
                      {item.ageRating} | {item.qualityLabel} | {formatDownloadBytes(item.sizeBytes)}
                    </Text>
                  </View>
                )}
              </View>

              {selectionMode ? (
                <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                  {isSelected ? <Ionicons name="checkmark" size={16} color="#000000" /> : null}
                </View>
              ) : item.status === 'downloading' ? (
                <CircularRing progress={item.progress} />
              ) : (
                <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
              )}
            </Pressable>
          );
        })}

        {items.length > 0 && !selectionMode ? (
          <Text style={styles.holdHint}>
            Tahan video yang ingin dihapus untuk menampilkan tombol sampah.
          </Text>
        ) : null}

        {/* Netflix Empty / Promo Section with 3 tilted posters (Screenshot 2 & 5) */}
        <View style={styles.promoSection}>
          <Text style={[styles.promoTitle, { color: palette.onSurface }]}>
            Film & serial selalu siap ditonton
          </Text>
          <Text style={styles.promoDesc}>
            Unduh tayangan favoritmu dari halaman detail agar selalu siap ditonton kapan saja.
          </Text>

          <View style={styles.posterFan}>
            <View style={styles.fanCircle} />
            {promoPosters[0]?.posterPath ? (
              <MediaImage
                path={promoPosters[0].posterPath}
                size="w342"
                style={[styles.fanPoster, styles.fanLeft]}
              />
            ) : null}
            {promoPosters[2]?.posterPath ? (
              <MediaImage
                path={promoPosters[2].posterPath}
                size="w342"
                style={[styles.fanPoster, styles.fanRight]}
              />
            ) : null}
            {promoPosters[1]?.posterPath ? (
              <MediaImage
                path={promoPosters[1].posterPath}
                size="w342"
                style={[styles.fanPoster, styles.fanCenter]}
              />
            ) : null}
          </View>

          <Pressable
            onPress={() => router.push('/(app)/(tabs)/search' as never)}
            style={({ pressed }) => [styles.findBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.findBtnText}>Cari Tayangan untuk Diunduh</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  normalHeader: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectionHeader: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#3B66F5',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
  },
  selectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  subInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    marginBottom: 4,
  },
  subInfoText: {
    fontSize: 14,
    fontWeight: '700',
  },
  subInfoMuted: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  rowSelected: {
    backgroundColor: 'rgba(59, 102, 245, 0.16)',
  },
  thumbWrap: {
    width: 124,
    height: 70,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#18181B',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  thumbPlayShade: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbPlayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMeta: {
    flex: 1,
    gap: 3,
  },
  metaInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  epBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: '#2C2C36',
  },
  epBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  downloadingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  rowSub: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  errorText: {
    fontSize: 12,
    color: '#F87171',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#9CA3AF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  holdHint: {
    marginTop: 8,
    fontSize: 12,
    color: '#6B7280',
  },
  promoSection: {
    marginTop: 28,
    paddingTop: 26,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  promoTitle: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  promoDesc: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    color: '#9CA3AF',
    textAlign: 'center',
    paddingHorizontal: 14,
  },
  posterFan: {
    width: 250,
    height: 170,
    marginVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fanCircle: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  fanPoster: {
    position: 'absolute',
    borderRadius: 6,
  },
  fanLeft: {
    width: 88,
    height: 130,
    left: 22,
    transform: [{ rotate: '-12deg' }],
  },
  fanRight: {
    width: 88,
    height: 130,
    right: 22,
    transform: [{ rotate: '12deg' }],
  },
  fanCenter: {
    width: 104,
    height: 152,
    zIndex: 4,
  },
  findBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 4,
    backgroundColor: '#262629',
  },
  findBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyWeb: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  emptyWebTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  emptyWebDesc: {
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
  },
});
