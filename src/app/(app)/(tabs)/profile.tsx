import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MediaImage } from '@/components/ui/MediaImage';
import { Colors, Typography } from '@/constants/theme';
import { useIsOnline } from '@/hooks/useIsOnline';
import { isOfflineDownloadSupportedMobile } from '@/services/offlineDownload';
import { getEntryProgressStats } from '@/services/vidlink';
import { useAuthStore } from '@/store/authStore';
import { useMediaStore, type MediaRating } from '@/store/mediaStore';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';
import type { MediaItem, MediaType, VidlinkProgressEntry } from '@/types';

interface ActionSheetTarget {
  source: 'continue' | 'watchlist';
  id: number;
  mediaType: MediaType;
  title: string;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const palette = useThemePalette();
  const isOnline = useIsOnline();
  const isEn = language === 'en';
  const isLight = theme === 'light';

  const user = useAuthStore((s) => s.user);
  const logoutSession = useAuthStore((s) => s.logoutSession);
  const progressMap = useMediaStore((s) => s.progressMap);
  const watchlist = useMediaStore((s) => s.watchlist);
  const trending = useMediaStore((s) => s.trending);
  const popularMovies = useMediaStore((s) => s.popularMovies);
  const ratingsMap = useMediaStore((s) => s.ratingsMap);
  const setMediaRating = useMediaStore((s) => s.setMediaRating);
  const removeProgressItem = useMediaStore((s) => s.removeProgressItem);
  const removeFromWatchlist = useMediaStore((s) => s.removeFromWatchlist);

  const likedItems = useMemo(() => {
    const pool: MediaItem[] = [];
    const seen = new Set<string>();
    for (const src of [watchlist, trending, popularMovies]) {
      for (const item of src) {
        const key = `${item.mediaType}:${item.id}`;
        const rating = ratingsMap[key];
        if ((rating === 'like' || rating === 'love') && !seen.has(key)) {
          seen.add(key);
          pool.push(item);
        }
      }
    }
    return pool;
  }, [watchlist, trending, popularMovies, ratingsMap]);

  const trailerPicks = useMemo(() => {
    return (trending.length > 0 ? trending : popularMovies).slice(0, 10);
  }, [trending, popularMovies]);

  const [loggingOut, setLoggingOut] = useState(false);
  const [sheetTarget, setSheetTarget] = useState<ActionSheetTarget | null>(null);

  const cardFooterBg = isLight ? '#E5E7EB' : '#181818';
  const sheetBg = isLight ? '#FFFFFF' : '#1C1C1E';
  const dividerColor = isLight ? '#E5E7EB' : '#2C2C2E';

  const continueItems = useMemo(() => {
    return Object.values(progressMap)
      .filter((entry) => entry && entry.id && entry.title)
      .sort((a, b) => (b.last_updated ?? 0) - (a.last_updated ?? 0));
  }, [progressMap]);

  const initials = useMemo(() => {
    const parts = (user.name || 'U').trim().split(/\s+/);
    return (parts[0]?.[0] ?? 'U').concat(parts[1]?.[0] ?? '').toUpperCase();
  }, [user.name]);

  const openDetail = (mediaType: MediaType, id: number, title: string, malId?: number) => {
    router.push({
      pathname: '/detail/[type]/[id]',
      params: {
        type: mediaType,
        id: String(id),
        title,
        malId: malId ? String(malId) : undefined,
      },
    });
  };

  const resumePlayer = (entry: VidlinkProgressEntry) => {
    if (!isOnline) return;
    const season = entry.last_season_watched ?? '1';
    const episode = entry.last_episode_watched ?? '1';
    const epKey = `s${season}e${episode}`;
    const watched =
      entry.type !== 'movie'
        ? (entry.show_progress?.[epKey]?.progress?.watched ??
          entry.progress?.watched ??
          0)
        : (entry.progress?.watched ?? 0);

    router.push({
      pathname: '/player/[type]/[id]',
      params: {
        type: entry.type,
        id: String(entry.id),
        title: entry.title,
        season,
        episode,
        startAt: watched >= 5 ? String(Math.floor(watched)) : '',
        posterPath: entry.poster_path ?? '',
        backdropPath: entry.backdrop_path ?? '',
      },
    });
  };

  const handleLogout = () => {
    Alert.alert(t.profile.logoutTitle, t.profile.logoutConfirm, [
      { text: t.profile.cancel, style: 'cancel' },
      {
        text: t.profile.logout,
        style: 'destructive',
        onPress: () => {
          setLoggingOut(true);
          void logoutSession().finally(() => setLoggingOut(false));
        },
      },
    ]);
  };

  const activeRating: MediaRating | undefined = sheetTarget
    ? ratingsMap[`${sheetTarget.mediaType}:${sheetTarget.id}`]
    : undefined;

  const handleSelectRating = (rating: MediaRating) => {
    if (!sheetTarget) return;
    const next = activeRating === rating ? null : rating;
    setMediaRating(sheetTarget.mediaType, sheetTarget.id, next);
    setSheetTarget(null);
  };

  const handleRemoveFromSheet = () => {
    if (!sheetTarget) return;
    if (sheetTarget.source === 'continue') {
      removeProgressItem(sheetTarget.id);
    } else {
      removeFromWatchlist(sheetTarget.mediaType, sheetTarget.id);
    }
    setSheetTarget(null);
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: palette.surfaceDim }]}
      edges={['top']}
    >
      {/* Top Bar dengan tombol Unduhan (hanya mobile native, bukan web) & Menu */}
      <View style={styles.topBar}>
        <Text style={[styles.topTitle, { color: palette.onSurface }]}>
          {t.profile.title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          {isOfflineDownloadSupportedMobile() ? (
            <Pressable
              onPress={() => router.push('/(app)/downloads' as never)}
              hitSlop={10}
              accessibilityLabel="Unduhan"
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Ionicons name="download-outline" size={26} color={palette.onSurface} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => router.push('/(app)/settings' as never)}
            hitSlop={10}
            accessibilityLabel="Settings"
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Ionicons name="menu" size={28} color={palette.onSurface} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Centered Netflix Profile Header */}
        <View style={styles.profileCenter}>
          <View style={styles.avatarSquare}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={[styles.userName, { color: palette.onSurface }]} numberOfLines={1}>
            {user.name}
          </Text>
          <Text
            style={[styles.userEmail, { color: palette.onSurfaceVariant }]}
            numberOfLines={1}
          >
            {user.email}
          </Text>
        </View>

        {/* Lanjutkan — menggantikan nama Riwayat Tontonan, kartu (i) | ⋮ ala Netflix */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.onSurface }]}>
            {isEn ? 'Continue Watching' : 'Lanjutkan'}
          </Text>

          {continueItems.length === 0 ? (
            <Text style={[styles.emptyText, { color: palette.onSurfaceVariant }]}>
              {t.profile.emptyHistory}
            </Text>
          ) : (
            <FlatList
              data={continueItems}
              keyExtractor={(entry) => `${entry.type}-${entry.id}`}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.rowContent}
              ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
              renderItem={({ item: entry }) => {
                const { percent: pct } = getEntryProgressStats(entry);

                return (
                  <View style={styles.posterCard}>
                    <Pressable
                      disabled={!isOnline}
                      onPress={() => resumePlayer(entry)}
                      style={({ pressed }) => [
                        styles.posterBox,
                        { opacity: isOnline ? 1 : 0.6 },
                        pressed && isOnline && styles.pressed,
                      ]}
                    >
                      <MediaImage
                        path={entry.poster_path || entry.backdrop_path}
                        size="w342"
                        title={entry.title}
                      />
                      {isOnline ? (
                        <View style={styles.playOverlay}>
                          <View style={styles.playCircle}>
                            <Ionicons
                              name="play"
                              size={20}
                              color="#FFFFFF"
                              style={{ marginLeft: 2 }}
                            />
                          </View>
                        </View>
                      ) : null}
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${pct}%` }]} />
                      </View>
                    </Pressable>

                    {/* Footer bar persis Netflix: (i) Info | ⋮ Menu */}
                    <View
                      style={[styles.cardFooter, { backgroundColor: cardFooterBg }]}
                    >
                      <Pressable
                        onPress={() => openDetail(entry.type, entry.id, entry.title)}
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

                      <View
                        style={[styles.footerDivider, { backgroundColor: dividerColor }]}
                      />

                      <Pressable
                        onPress={() =>
                          setSheetTarget({
                            source: 'continue',
                            id: entry.id,
                            mediaType: entry.type,
                            title: entry.title,
                          })
                        }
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
              }}
            />
          )}
        </View>

        {/* Daftar Saya — dengan footer (i) | ⋮ yang sama */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.onSurface }]}>
            {t.profile.myList}
          </Text>

          {watchlist.length === 0 ? (
            <Text style={[styles.emptyText, { color: palette.onSurfaceVariant }]}>
              {t.profile.emptyMyList}
            </Text>
          ) : (
            <FlatList
              data={watchlist}
              keyExtractor={(item: MediaItem) => `${item.mediaType}-${item.id}`}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.rowContent}
              ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
              renderItem={({ item }) => (
                <View style={styles.posterCard}>
                  <Pressable
                    onPress={() =>
                      openDetail(item.mediaType, item.id, item.title, item.malId)
                    }
                    style={({ pressed }) => [
                      styles.posterBox,
                      { opacity: isOnline ? 1 : 0.65 },
                      pressed && styles.pressed,
                    ]}
                  >
                    <MediaImage
                      path={item.posterPath || item.backdropPath}
                      size="w342"
                      title={item.title}
                    />
                  </Pressable>

                  <View
                    style={[styles.cardFooter, { backgroundColor: cardFooterBg }]}
                  >
                    <Pressable
                      onPress={() =>
                        openDetail(item.mediaType, item.id, item.title, item.malId)
                      }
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

                    <View
                      style={[styles.footerDivider, { backgroundColor: dividerColor }]}
                    />

                    <Pressable
                      onPress={() =>
                        setSheetTarget({
                          source: 'watchlist',
                          id: item.id,
                          mediaType: item.mediaType,
                          title: item.title,
                        })
                      }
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
              )}
            />
          )}
        </View>

        {/* Film & Serial yang Kamu Sukai (ala "Series y películas que te gustaron") */}
        {likedItems.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: palette.onSurface }]}>
              {isEn ? 'Movies & Shows You Liked' : 'Film & Serial yang Kamu Sukai'}
            </Text>
            <FlatList
              data={likedItems}
              keyExtractor={(item: MediaItem) => `liked-${item.mediaType}-${item.id}`}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.rowContent}
              ItemSeparatorComponent={() => <View style={{ width: 8 }} />}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() =>
                    openDetail(item.mediaType, item.id, item.title, item.malId)
                  }
                  style={({ pressed }) => [styles.likedPoster, pressed && styles.pressed]}
                >
                  <MediaImage
                    path={item.posterPath || item.backdropPath}
                    size="w342"
                    title={item.title}
                  />
                </Pressable>
              )}
            />
          </View>
        ) : null}

        {/* Trailer / Rekomendasi yang Mungkin Kamu Suka agar Profile selalu hidup */}
        {trailerPicks.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: palette.onSurface }]}>
              {isEn ? 'Picks You Might Like' : 'Rekomendasi Untukmu'}
            </Text>
            <FlatList
              data={trailerPicks}
              keyExtractor={(item: MediaItem) => `pick-${item.mediaType}-${item.id}`}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.rowContent}
              ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() =>
                    openDetail(item.mediaType, item.id, item.title, item.malId)
                  }
                  style={({ pressed }) => [styles.pickCard, pressed && styles.pressed]}
                >
                  <View style={styles.pickThumb}>
                    <MediaImage
                      path={item.backdropPath || item.posterPath}
                      size="w342"
                      title={item.title}
                    />
                  </View>
                  <Text
                    style={[styles.pickTitle, { color: palette.onSurface }]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                </Pressable>
              )}
            />
          </View>
        ) : null}

        {/* Flat Netflix Menu Rows */}
        <View style={[styles.menuList, { borderTopColor: palette.outlineVariant }]}>
          <Pressable
            onPress={() => router.push('/(app)/settings' as never)}
            style={({ pressed }) => [
              styles.menuRow,
              { borderBottomColor: palette.outlineVariant },
              pressed && styles.rowPressed,
            ]}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="settings-outline" size={22} color={palette.onSurface} />
              <Text style={[styles.menuLabel, { color: palette.onSurface }]}>
                {t.profile.settings}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={palette.onSurfaceVariant} />
          </Pressable>

          <Pressable
            onPress={handleLogout}
            disabled={loggingOut}
            style={({ pressed }) => [
              styles.menuRow,
              { borderBottomColor: palette.outlineVariant },
              pressed && styles.rowPressed,
            ]}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="log-out-outline" size={22} color="#E50914" />
              <Text style={[styles.menuLabel, { color: '#E50914' }]}>
                {t.profile.logout}
              </Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* Bottom Sheet Overlay persis Netflix (Screenshot 2: info, dislike, like, double-like, hapus) */}
      <Modal
        visible={Boolean(sheetTarget)}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSheetTarget(null)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setSheetTarget(null)}
        >
          <Pressable
            style={[
              styles.sheetContainer,
              {
                backgroundColor: sheetBg,
                paddingBottom: Math.max(insets.bottom, 16) + 12,
              },
            ]}
            onPress={() => {}}
          >
            <View style={styles.sheetHeader}>
              <Text
                style={[styles.sheetTitle, { color: palette.onSurface }]}
                numberOfLines={1}
              >
                {sheetTarget?.title ?? ''}
              </Text>
              <Pressable
                onPress={() => setSheetTarget(null)}
                hitSlop={10}
                style={[
                  styles.sheetCloseBtn,
                  { backgroundColor: isLight ? '#E5E7EB' : '#2C2C2E' },
                ]}
              >
                <Ionicons name="close" size={20} color={palette.onSurface} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                if (!sheetTarget) return;
                const tgt = sheetTarget;
                setSheetTarget(null);
                openDetail(tgt.mediaType, tgt.id, tgt.title);
              }}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.rowPressed]}
            >
              <Ionicons
                name="information-circle-outline"
                size={24}
                color={palette.onSurface}
              />
              <Text style={[styles.sheetRowLabel, { color: palette.onSurface }]}>
                {sheetTarget?.mediaType === 'movie'
                  ? isEn
                    ? 'Details & info'
                    : 'Info film'
                  : isEn
                    ? 'Episodes & info'
                    : 'Episode & info'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleSelectRating('dislike')}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.rowPressed]}
            >
              <Ionicons
                name={activeRating === 'dislike' ? 'thumbs-down' : 'thumbs-down-outline'}
                size={23}
                color={activeRating === 'dislike' ? '#E50914' : palette.onSurface}
              />
              <Text
                style={[
                  styles.sheetRowLabel,
                  {
                    color:
                      activeRating === 'dislike' ? '#E50914' : palette.onSurface,
                  },
                ]}
              >
                {isEn ? 'Not for me' : 'Tidak suka'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleSelectRating('like')}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.rowPressed]}
            >
              <Ionicons
                name={activeRating === 'like' ? 'thumbs-up' : 'thumbs-up-outline'}
                size={23}
                color={activeRating === 'like' ? '#E50914' : palette.onSurface}
              />
              <Text
                style={[
                  styles.sheetRowLabel,
                  {
                    color: activeRating === 'like' ? '#E50914' : palette.onSurface,
                  },
                ]}
              >
                {isEn ? 'I like this' : 'Suka'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleSelectRating('love')}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.rowPressed]}
            >
              <View style={styles.doubleThumbWrap}>
                <Ionicons
                  name={activeRating === 'love' ? 'thumbs-up' : 'thumbs-up-outline'}
                  size={20}
                  color={activeRating === 'love' ? '#E50914' : palette.onSurface}
                />
                <Ionicons
                  name={activeRating === 'love' ? 'thumbs-up' : 'thumbs-up-outline'}
                  size={15}
                  color={activeRating === 'love' ? '#E50914' : palette.onSurface}
                  style={{ marginLeft: -6, marginTop: -6 }}
                />
              </View>
              <Text
                style={[
                  styles.sheetRowLabel,
                  {
                    color: activeRating === 'love' ? '#E50914' : palette.onSurface,
                  },
                ]}
              >
                {isEn ? 'Love this!' : 'Sangat suka!'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleRemoveFromSheet}
              style={({ pressed }) => [styles.sheetRow, pressed && styles.rowPressed]}
            >
              <Ionicons name="close" size={25} color={palette.onSurface} />
              <Text style={[styles.sheetRowLabel, { color: palette.onSurface }]}>
                {sheetTarget?.source === 'continue'
                  ? isEn
                    ? 'Remove from row'
                    : 'Hapus dari Lanjutkan'
                  : isEn
                    ? 'Remove from My List'
                    : 'Hapus dari Daftar Saya'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topTitle: { ...Typography.headlineLg, fontSize: 24 },
  scrollContent: { paddingBottom: 118, gap: 28 },
  profileCenter: { alignItems: 'center', paddingTop: 12, paddingBottom: 4, gap: 8 },
  avatarSquare: {
    width: 78,
    height: 78,
    borderRadius: 10,
    backgroundColor: '#E50914',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 30, fontWeight: '800', color: '#FFFFFF' },
  userName: { fontSize: 20, fontWeight: '700', marginTop: 2 },
  userEmail: { fontSize: 13 },
  section: { gap: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', paddingHorizontal: 16 },
  emptyText: { fontSize: 13, paddingHorizontal: 16, lineHeight: 19 },
  rowContent: { paddingHorizontal: 16 },
  posterCard: {
    width: 118,
    borderRadius: 6,
    overflow: 'hidden',
  },
  posterBox: {
    width: '100%',
    aspectRatio: 2 / 3,
    backgroundColor: '#1A1A1A',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    backgroundColor: 'rgba(0,0,0,0.58)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.88)',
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
  progressFill: { height: '100%', backgroundColor: Colors.accent },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
  },
  footerBtn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerDivider: {
    width: StyleSheet.hairlineWidth,
    height: 20,
  },
  menuList: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowPressed: { opacity: 0.72 },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  menuLabel: { fontSize: 15, fontWeight: '500' },
  pressed: { opacity: 0.72 },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    paddingTop: 18,
    paddingHorizontal: 20,
    gap: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 12,
  },
  sheetTitle: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
  },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingVertical: 13,
  },
  sheetRowLabel: {
    fontSize: 15.5,
    fontWeight: '500',
  },
  doubleThumbWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 26,
  },
  likedPoster: {
    width: 108,
    height: 162,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: '#1A1A1A',
  },
  pickCard: {
    width: 196,
    gap: 6,
  },
  pickThumb: {
    width: 196,
    aspectRatio: 16 / 9,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#1A1A1A',
  },
  pickTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
});
