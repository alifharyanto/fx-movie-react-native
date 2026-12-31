import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import { useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ContinueWatchingRow } from '@/components/media/ContinueWatchingRow';
import { HeroStage } from '@/components/media/HeroStage';
import { PosterShelf } from '@/components/media/PosterShelf';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { LayarLogo } from '@/components/ui/LayarLogo';
import {
  GlassBlurTarget,
  NativeGlassSurface,
} from '@/components/ui/NativeGlassSurface';
import { Colors, Radii, Spacing } from '@/constants/theme';
import { apiGet } from '@/services/api';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';
import type { ContentFilter, MediaItem, VidlinkProgressEntry } from '@/types';

const GENRE_SHELVES: { key: string; idLabel: string; enLabel: string }[] = [
  { key: 'drama', idLabel: 'Drama', enLabel: 'Drama' },
  { key: 'horror', idLabel: 'Horor', enLabel: 'Horror' },
  { key: 'thriller', idLabel: 'Thriller', enLabel: 'Thriller' },
  { key: 'action', idLabel: 'Aksi', enLabel: 'Action' },
  { key: 'comedy', idLabel: 'Komedi', enLabel: 'Comedy' },
  { key: 'romance', idLabel: 'Romansa', enLabel: 'Romance' },
  { key: 'adventure', idLabel: 'Petualangan', enLabel: 'Adventure' },
  { key: 'scifi', idLabel: 'Fiksi Ilmiah', enLabel: 'Sci-Fi' },
  { key: 'animation', idLabel: 'Animasi', enLabel: 'Animation' },
  { key: 'crime', idLabel: 'Kriminal', enLabel: 'Crime' },
  { key: 'mystery', idLabel: 'Misteri', enLabel: 'Mystery' },
  { key: 'documentary', idLabel: 'Dokumenter', enLabel: 'Documentary' },
];

type HomeRowItem =
  | { id: string; kind: 'hero'; items: MediaItem[] }
  | { id: string; kind: 'continue'; items: VidlinkProgressEntry[] }
  | {
      id: string;
      kind: 'shelf';
      title: string;
      items: MediaItem[];
      badgeLabel?: string;
      rightLabel?: string;
      showRank?: boolean;
      onPressRight?: () => void;
    };

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const palette = useThemePalette();
  const [activeFilter, setActiveFilter] = useState<ContentFilter>('all');
  const checkedOnboardingRef = useRef(false);
  const homeBlurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const [headerBlurKey, setHeaderBlurKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setHeaderBlurKey((k) => k + 1);
    }, []),
  );

  useEffect(() => {
    if (checkedOnboardingRef.current) return;
    checkedOnboardingRef.current = true;
    apiGet<{ needsOnboarding?: boolean }>('/movies/me/personalization')
      .then(({ data }) => {
        if (data.needsOnboarding) {
          router.replace('/(app)/onboarding');
        }
      })
      .catch(() => {});
  }, []);

  // Animasi gradient merah di bagian atas ala Netflix:
  // muncul kuat saat scroll di paling atas (scrollY = 0), menghilang halus saat di-scroll ke bawah!
  const scrollY = useRef(new Animated.Value(0)).current;
  const topCrimsonOpacity = scrollY.interpolate({
    inputRange: [0, 220, 380],
    outputRange: [1, 0.25, 0],
    extrapolate: 'clamp',
  });
  const headerSolidOpacity = scrollY.interpolate({
    inputRange: [0, 140],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const isLoadingCatalog = useMediaStore((s) => s.isLoadingCatalog);
  const featured = useMediaStore((s) => s.featured);
  const trending = useMediaStore((s) => s.trending);
  const popularIndonesia = useMediaStore((s) => s.popularIndonesia);
  const popularMovies = useMediaStore((s) => s.popularMovies);
  const popularTv = useMediaStore((s) => s.popularTv);
  const topSeries = useMediaStore((s) => s.topSeries);
  const anime = useMediaStore((s) => s.anime);
  const indonesian = useMediaStore((s) => s.indonesian);
  const family = useMediaStore((s) => s.family);
  const genres = useMediaStore((s) => s.genres);
  const shelves = useMediaStore((s) => s.shelves);
  const progressMap = useMediaStore((s) => s.progressMap);
  const loadCatalog = useMediaStore((s) => s.loadCatalog);

  const filterChips: { key: ContentFilter; label: string }[] = useMemo(
    () => [
      { key: 'all', label: t.filters.all },
      { key: 'movie', label: t.filters.movie },
      { key: 'tv', label: t.filters.tv },
      { key: 'anime', label: t.filters.anime },
      { key: 'indonesia', label: t.filters.indonesia },
      { key: 'family', label: t.filters.family },
    ],
    [t],
  );

  const continueWatchingItems = useMemo(() => {
    return Object.values(progressMap)
      .filter((entry) => entry && entry.id && entry.title)
      .sort((a, b) => (b.last_updated ?? 0) - (a.last_updated ?? 0))
      .slice(0, 10);
  }, [progressMap]);

  const openDetail = useCallback((item: MediaItem) => {
    router.push({
      pathname: '/detail/[type]/[id]',
      params: {
        type: item.mediaType,
        id: String(item.id),
        title: item.title,
        malId: item.malId ? String(item.malId) : undefined,
      },
    });
  }, []);

  const openContinueWatching = useCallback((entry: VidlinkProgressEntry) => {
    router.push({
      pathname: '/detail/[type]/[id]',
      params: {
        type: entry.type,
        id: String(entry.id),
        title: entry.title,
      },
    });
  }, []);

  const rows = useMemo<HomeRowItem[]>(() => {
    const show = (types: ContentFilter[]) =>
      activeFilter === 'all' || types.includes(activeFilter);

    const list: HomeRowItem[] = [];

    let heroItems: MediaItem[] = [];
    if (activeFilter === 'movie') heroItems = popularMovies.slice(0, 12);
    else if (activeFilter === 'tv') heroItems = popularTv.slice(0, 12);
    else if (activeFilter === 'anime') heroItems = anime.slice(0, 12);
    else if (activeFilter === 'indonesia') heroItems = indonesian.slice(0, 12);
    else if (activeFilter === 'family') heroItems = family.slice(0, 12);
    else if (trending.length >= 10) heroItems = trending.slice(0, 12);
    else heroItems = [...trending, ...popularMovies].slice(0, 12);
    if (heroItems.length === 0 && featured) heroItems = [featured];

    if (heroItems.length > 0) {
      list.push({ id: 'hero', kind: 'hero', items: heroItems });
    }

    if (show(['movie', 'tv', 'anime']) && continueWatchingItems.length > 0) {
      list.push({ id: 'continue', kind: 'continue', items: continueWatchingItems });
    }

    const idTop10 = popularIndonesia.length > 0 ? popularIndonesia : trending;
    if (show(['movie', 'tv', 'anime']) && idTop10.length > 0) {
      list.push({
        id: 'top10-id',
        kind: 'shelf',
        title: language === 'en' ? 'Popular in Indonesia' : 'Populer di Indonesia',
        badgeLabel: 'TOP 10',
        rightLabel: t.home.seeAll,
        onPressRight: () => router.navigate('/search'),
        items: idTop10.slice(0, 10),
        showRank: true,
      });
    }

    if (activeFilter === 'all' && shelves.length > 0) {
      for (const s of shelves) {
        if (s.items && s.items.length > 0) {
          list.push({
            id: `editorial-${s.key}`,
            kind: 'shelf',
            title: s.title,
            badgeLabel: s.badgeLabel,
            showRank: s.showRank,
            items: s.items,
          });
        }
      }
      return list;
    }

    if (show(['tv']) && topSeries.length > 0) {
      list.push({
        id: 'top-series',
        kind: 'shelf',
        title: language === 'en' ? 'Selected Series' : 'Series Pilihan',
        items: topSeries,
      });
    }

    if (show(['movie']) && popularMovies.length > 0) {
      list.push({
        id: 'popular-movies',
        kind: 'shelf',
        title: t.home.movies,
        items: popularMovies,
      });
    }

    if (show(['tv']) && popularTv.length > 0) {
      list.push({
        id: 'popular-tv',
        kind: 'shelf',
        title: t.home.series,
        items: popularTv,
      });
    }

    if (show(['movie'])) {
      for (const g of GENRE_SHELVES) {
        const items = genres[g.key] ?? [];
        if (items.length > 0) {
          list.push({
            id: `genre-${g.key}`,
            kind: 'shelf',
            title: language === 'en' ? g.enLabel : g.idLabel,
            items,
          });
        }
      }
    }

    if (show(['anime']) && anime.length > 0) {
      list.push({ id: 'anime', kind: 'shelf', title: t.home.anime, items: anime });
    }

    if (show(['indonesia']) && indonesian.length > 0) {
      list.push({
        id: 'indonesia',
        kind: 'shelf',
        title: t.home.local,
        items: indonesian,
      });
    }

    if (show(['family']) && family.length > 0) {
      list.push({ id: 'family', kind: 'shelf', title: t.home.family, items: family });
    }

    return list;
  }, [
    activeFilter,
    featured,
    trending,
    popularIndonesia,
    popularMovies,
    popularTv,
    topSeries,
    anime,
    indonesian,
    family,
    genres,
    shelves,
    continueWatchingItems,
    t,
    language,
  ]);

  const renderRow = useCallback(
    ({ item }: { item: HomeRowItem }) => {
      if (item.kind === 'hero') {
        return (
          <HeroStage
            items={item.items}
            onPlay={openDetail}
            onDetail={openDetail}
          />
        );
      }
      if (item.kind === 'continue') {
        return (
          <ContinueWatchingRow
            items={item.items}
            onPressItem={openContinueWatching}
          />
        );
      }
      return (
        <PosterShelf
          title={item.title}
          badgeLabel={item.badgeLabel}
          rightLabel={item.rightLabel}
          onPressRight={item.onPressRight}
          items={item.items}
          showRank={item.showRank}
          onPressItem={openDetail}
        />
      );
    },
    [openDetail, openContinueWatching],
  );

  const topHeaderHeight = insets.top + 104;

  return (
    <View style={[styles.root, { backgroundColor: palette.surfaceDim }]}>
      <GlassBlurTarget
        id="fx-home-header-target"
        expoTargetRef={homeBlurTargetRef}
        style={styles.root}
      >
        {/* Gradient Merah di paling atas ala Netflix — hilang halus saat scroll ke bawah! */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.topCrimsonGlow,
            { opacity: topCrimsonOpacity },
          ]}
        >
          <LinearGradient
            colors={
              theme === 'light'
                ? ['rgba(229, 9, 20, 0.25)', 'rgba(229, 9, 20, 0.08)', 'transparent']
                : ['rgba(170, 12, 22, 0.72)', 'rgba(95, 8, 14, 0.35)', 'transparent']
            }
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        <Animated.FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          renderItem={renderRow}
          showsVerticalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true },
          )}
          scrollEventThrottle={16}
          contentContainerStyle={{
            paddingTop: topHeaderHeight + 8,
            paddingBottom: 118,
          }}
          ItemSeparatorComponent={() => <View style={{ height: 22 }} />}
          initialNumToRender={3}
          maxToRenderPerBatch={2}
          windowSize={5}
          removeClippedSubviews
          refreshControl={
            <RefreshControl
              refreshing={isLoadingCatalog}
              onRefresh={() => void loadCatalog(true)}
              tintColor={Colors.accent}
              progressViewOffset={topHeaderHeight}
            />
          }
          ListEmptyComponent={
            isLoadingCatalog ? (
              <View style={styles.loadingHero}>
                <ActivityIndicator size="large" color={Colors.accent} />
              </View>
            ) : undefined
          }
        />
      </GlassBlurTarget>

      {/* Header Transparan di atas gradient merah -> solid (OFF) / live blur asli (ON) saat scroll turun */}
      <View style={[styles.headerOverlay, { paddingTop: insets.top + 8 }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: liquidGlassEnabled
                ? 'transparent'
                : palette.surfaceDim,
              opacity: headerSolidOpacity,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: liquidGlassEnabled
                ? theme === 'light'
                  ? 'rgba(0, 0, 0, 0.08)'
                  : 'rgba(255, 255, 255, 0.14)'
                : palette.outlineVariant,
              overflow: 'hidden',
              ...(liquidGlassEnabled && Platform.OS === 'web'
                ? ({
                    backdropFilter: 'blur(20px) saturate(170%)',
                    WebkitBackdropFilter: 'blur(20px) saturate(170%)',
                  } as object)
                : null),
            },
          ]}
        >
          {liquidGlassEnabled ? (
            <NativeGlassSurface
              key={`home-hdr-${headerBlurKey}`}
              isLight={theme === 'light'}
              glassVariant="regular"
              glassTint={
                theme === 'light'
                  ? 'rgba(244, 244, 247, 0.45)'
                  : 'rgba(10, 10, 14, 0.40)'
              }
              blurRadius={14}
              blurIntensityFallback={44}
              borderRadius={0}
              blurTargetId="fx-home-header-target"
              expoTargetRef={homeBlurTargetRef}
            />
          ) : null}
        </Animated.View>
        <View style={styles.headerTop}>
          <LayarLogo size="md" />
          <View style={styles.headerIcons}>
            <IconButton
              icon="search"
              accessibilityLabel={t.tabs.search}
              variant="glass"
              onPress={() => router.navigate('/search')}
            />
            <IconButton
              icon="person-outline"
              accessibilityLabel={t.tabs.profile}
              variant="glass"
              onPress={() => router.navigate('/profile')}
            />
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {filterChips.map((chip) => (
            <Chip
              key={chip.key}
              label={chip.label}
              active={activeFilter === chip.key}
              onPress={() => setActiveFilter(chip.key)}
            />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topCrimsonGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 460,
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: Spacing.gutterMd,
    gap: Spacing.gutterMd,
  },
  headerTop: {
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chipsRow: {
    paddingHorizontal: 14,
    gap: 8,
  },
  loadingHero: {
    marginHorizontal: 14,
    aspectRatio: 3 / 4,
    borderRadius: Radii.lg,
    backgroundColor: '#18181F',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
