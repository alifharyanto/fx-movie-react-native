import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SearchResultRow } from '@/components/media/SearchResultRow';
import { Spacing, Typography } from '@/constants/theme';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';
import type { MediaItem } from '@/types';

export default function SearchScreen() {
  const t = useT();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const palette = useThemePalette();
  const searchQuery = useMediaStore((s) => s.searchQuery);
  const searchResults = useMediaStore((s) => s.searchResults);
  const isSearching = useMediaStore((s) => s.isSearching);
  const trending = useMediaStore((s) => s.trending);
  const popularMovies = useMediaStore((s) => s.popularMovies);
  const recommendedList = useMediaStore((s) => s.recommendedList);
  const loadRecommended = useMediaStore((s) => s.loadRecommended);
  const searchMedia = useMediaStore((s) => s.searchMedia);
  const clearSearch = useMediaStore((s) => s.clearSearch);

  const [inputValue, setInputValue] = useState(searchQuery);

  useEffect(() => {
    void loadRecommended();
  }, [loadRecommended, language]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void searchMedia(inputValue);
    }, 350);
    return () => clearTimeout(timer);
  }, [inputValue, searchMedia]);

  const openDetail = (item: MediaItem) => {
    router.push({
      pathname: '/detail/[type]/[id]',
      params: {
        type: item.mediaType,
        id: String(item.id),
        title: item.title,
        malId: item.malId ? String(item.malId) : undefined,
      },
    });
  };

  const trimmed = inputValue.trim();
  const baseRecs =
    recommendedList.length > 0
      ? recommendedList
      : trending.length > 0
        ? trending
        : popularMovies;
  const displayedList = trimmed.length > 0 ? searchResults : baseRecs;
  const listHeading =
    trimmed.length > 0
      ? `${t.search.resultsFor} "${trimmed}"`
      : language === 'en'
        ? 'Recommended Series & Movies'
        : 'Serial & Film Rekomendasi';

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: palette.surfaceDim }]}
      edges={['top']}
    >
      {/* Top Search Bar simpel ala Netflix (berubah menjadi kapsul Liquid Glass saat ON) */}
      <View
        style={[
          styles.searchBarRow,
          liquidGlassEnabled
            ? {
                marginHorizontal: 14,
                marginTop: 8,
                marginBottom: 4,
                borderRadius: 999,
                borderWidth: 1,
                borderColor:
                  theme === 'light'
                    ? 'rgba(255, 255, 255, 0.78)'
                    : 'rgba(255, 255, 255, 0.24)',
                backgroundColor:
                  theme === 'light'
                    ? 'rgba(255, 255, 255, 0.36)'
                    : 'rgba(24, 24, 30, 0.48)',
                ...(Platform.OS === 'web'
                  ? ({
                      backdropFilter: 'blur(14px) saturate(160%)',
                      WebkitBackdropFilter: 'blur(14px) saturate(160%)',
                    } as object)
                  : null),
              }
            : { backgroundColor: palette.surfaceContainerHigh },
        ]}
      >
        <Pressable
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.navigate('/(app)/(tabs)' as never)
          }
          hitSlop={8}
        >
          <Ionicons name="arrow-back" size={22} color={palette.onSurface} />
        </Pressable>

        <TextInput
          value={inputValue}
          onChangeText={setInputValue}
          placeholder={t.search.placeholder}
          placeholderTextColor={palette.onSurfaceVariant}
          style={[Typography.bodyMd, styles.searchInput, { color: palette.onSurface }]}
          returnKeyType="search"
          autoCorrect={false}
        />

        {inputValue.length > 0 ? (
          <Pressable
            onPress={() => {
              setInputValue('');
              clearSearch();
            }}
            hitSlop={8}
          >
            <Ionicons name="close" size={22} color={palette.onSurfaceVariant} />
          </Pressable>
        ) : (
          <Ionicons name="search" size={20} color={palette.onSurfaceVariant} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: palette.onSurface }]}>
            {listHeading}
          </Text>
          {isSearching ? (
            <ActivityIndicator size="small" color={palette.accent} />
          ) : null}
        </View>

        {!isSearching && displayedList.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={[Typography.titleMd, { color: palette.onSurface }]}>
              {t.search.emptyTitle}
            </Text>
            <Text
              style={[
                Typography.bodySm,
                { color: palette.onSurfaceVariant, textAlign: 'center' },
              ]}
            >
              {t.search.emptySub}
            </Text>
          </View>
        ) : (
          <View style={styles.resultsList}>
            {displayedList.map((item) => (
              <SearchResultRow
                key={`${item.mediaType}-${item.id}`}
                item={item}
                onPress={openDetail}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.pageMargin,
    height: 52,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
  },
  scrollContent: {
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.gutterLg,
    paddingBottom: 112,
    gap: Spacing.gutterMd,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  resultsList: {
    gap: 8,
  },
  emptyBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 6,
  },
});
