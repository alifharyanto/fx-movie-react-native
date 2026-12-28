import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { apiDelete, apiGet, apiPatch } from '@/services/api';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useThemePalette } from '@/store/settingsStore';

interface PersonalizationState {
  status: 'none' | 'pending' | 'completed' | 'skipped';
  enabled: boolean;
  selectedGenres: Array<{ id: string; label: string }>;
  historyTitles: string[];
  aiSummary: string | null;
}

export default function PersonalizationScreen() {
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const palette = useThemePalette();
  const isEn = language === 'en';
  const isLight = theme === 'light';
  const loadCatalog = useMediaStore((s) => s.loadCatalog);

  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<PersonalizationState>({
    status: 'none',
    enabled: false,
    selectedGenres: [],
    historyTitles: [],
    aiSummary: null,
  });

  const [transitionTitle, setTransitionTitle] = useState<string | null>(null);
  const [transitionSub, setTransitionSub] = useState('');

  const spinAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!transitionTitle) return;
    const spinLoop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, { toValue: 0.7, duration: 750, useNativeDriver: true }),
        Animated.timing(shimmerAnim, { toValue: 0.3, duration: 750, useNativeDriver: true }),
      ]),
    );
    spinLoop.start();
    shimmerLoop.start();
    return () => {
      spinLoop.stop();
      shimmerLoop.stop();
    };
  }, [transitionTitle, spinAnim, shimmerAnim]);

  const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiGet<PersonalizationState>('/movies/me/personalization');
      setState({
        status: data.status ?? 'none',
        enabled: Boolean(data.enabled),
        selectedGenres: Array.isArray(data.selectedGenres) ? data.selectedGenres : [],
        historyTitles: Array.isArray(data.historyTitles) ? data.historyTitles : [],
        aiSummary: data.aiSummary ?? null,
      });
    } catch {
      // Abaikan
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const handleToggle = async (nextEnabled: boolean) => {
    setTransitionTitle(
      isEn ? 'Updating your personalization' : 'Mengubah alur personalisasi',
    );
    setTransitionSub(
      nextEnabled
        ? isEn
          ? 'Reviewing your watch history & refreshing recommendations...'
          : 'Menganalisis riwayat tontonanmu & menyusun rekomendasi baru...'
        : isEn
          ? 'Switching your home feed back to the default catalog...'
          : 'Mengembalikan beranda ke katalog standar FX Movie...',
    );

    try {
      await apiPatch(
        '/movies/me/personalization/toggle',
        { enabled: nextEnabled, lang: language },
        { timeoutMs: 35_000 },
      );
      setTransitionSub(
        isEn ? 'Refreshing your home screen...' : 'Menyegarkan tampilan beranda...',
      );
      await loadCatalog(true).catch(() => {});
      await new Promise((r) => setTimeout(r, 550));
      router.replace('/(app)/(tabs)');
    } catch {
      setTransitionTitle(null);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      isEn ? 'Delete personalization?' : 'Hapus personalisasi saya?',
      isEn
        ? 'Your saved preferences will be cleared and your home feed will return to the default FX Movie catalog.'
        : 'Seluruh preferensi tersimpan akan dihapus dan beranda kembali ke katalog standar FX Movie.',
      [
        { text: isEn ? 'Cancel' : 'Batal', style: 'cancel' },
        {
          text: isEn ? 'Delete & Reset' : 'Hapus & Reset',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setTransitionTitle(
                isEn ? 'Resetting your home feed' : 'Menghapus personalisasi saya',
              );
              setTransitionSub(
                isEn
                  ? 'Restoring the default catalog for your account...'
                  : 'Mengembalikan seluruh rekomendasi ke tampilan standar...',
              );
              try {
                await apiDelete('/movies/me/personalization');
                await loadCatalog(true).catch(() => {});
                await new Promise((r) => setTimeout(r, 550));
                router.replace('/(app)/(tabs)');
              } catch {
                setTransitionTitle(null);
              }
            })();
          },
        },
      ],
    );
  };

  if (transitionTitle) {
    return (
      <View style={styles.loadingRoot}>
        <LinearGradient
          colors={['rgba(229,9,20,0.2)', 'rgba(0,0,0,0)']}
          style={styles.loadingGlow}
        />
        <View style={styles.loadingCenter}>
          <View style={styles.spinnerWrap}>
            <Animated.View style={[styles.spinnerRing, { transform: [{ rotate: spin }] }]} />
            <BrandFMark size={44} />
          </View>
          <Text style={styles.loadingTitle}>{transitionTitle}</Text>
          <Text style={styles.loadingSub}>{transitionSub}</Text>
        </View>
        <View style={styles.skeletonRow}>
          {[0, 1, 2].map((i) => (
            <Animated.View key={i} style={[styles.skeletonCard, { opacity: shimmerAnim }]} />
          ))}
        </View>
      </View>
    );
  }

  const cardBg = isLight ? '#FFFFFF' : '#14141a';
  const borderCol = isLight ? '#E5E7EB' : 'rgba(255,255,255,0.1)';

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: palette.surfaceDim }]}
      edges={['top', 'bottom']}
    >
      <View style={[styles.header, { borderBottomColor: borderCol }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backIcon}>
          <Ionicons name="arrow-back" size={22} color={palette.onSurface} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.onSurface }]}>
          {isEn ? 'Personalization' : 'Personalisasi'}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color="#E50914" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Toggle ON/OFF */}
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.cardTitle, { color: palette.onSurface }]}>
                  {isEn ? 'Personalized Home Feed' : 'Rekomendasi Berdasarkan Selera & Riwayat'}
                </Text>
                <Text style={[styles.cardDesc, { color: palette.onSurfaceVariant }]}>
                  {state.enabled
                    ? isEn
                      ? 'Active — recommendations adapt to your chosen genres and watch history.'
                      : 'Aktif — daftar film menyesuaikan genre pilihan serta riwayat tontonanmu.'
                    : isEn
                      ? 'Off — showing the standard FX Movie catalog.'
                      : 'Nonaktif — menampilkan katalog standar FX Movie untuk semua penonton.'}
                </Text>
              </View>
              <Switch
                value={state.enabled}
                onValueChange={(val) => void handleToggle(val)}
                trackColor={{ false: '#6B7280', true: '#E50914' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          {/* Ringkasan Selera & Riwayat */}
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol, gap: 12 }]}>
            <View style={styles.sectionHead}>
              <Ionicons name="options-outline" size={18} color="#E50914" />
              <Text style={[styles.cardTitle, { color: palette.onSurface }]}>
                {isEn ? 'Your Taste Profile' : 'Ringkasan Selera Saat Ini'}
              </Text>
            </View>

            {state.aiSummary && state.enabled ? (
              <Text style={[styles.cardDesc, { color: palette.onSurfaceVariant }]}>
                {state.aiSummary}
              </Text>
            ) : null}

            <View style={{ gap: 8 }}>
              <Text style={styles.metaLabel}>
                {isEn ? 'SELECTED GENRES' : 'GENRE PILIHAN'}
              </Text>
              {state.selectedGenres.length > 0 ? (
                <View style={styles.chipWrap}>
                  {state.selectedGenres.map((g) => (
                    <View key={g.id} style={styles.genreChip}>
                      <Text style={styles.genreChipText}>{g.label}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[styles.cardDesc, { color: palette.onSurfaceVariant }]}>
                  {isEn ? 'No genres selected yet.' : 'Belum ada genre pilihan tersimpan.'}
                </Text>
              )}
            </View>

            <View style={[styles.divider, { backgroundColor: borderCol }]} />

            <View style={{ gap: 8 }}>
              <Text style={styles.metaLabel}>
                {isEn ? 'LEARNED FROM WATCH HISTORY' : 'DIPELAJARI DARI RIWAYAT TONTONAN'}
              </Text>
              {state.historyTitles.length > 0 ? (
                <View style={styles.chipWrap}>
                  {state.historyTitles.slice(0, 8).map((title) => (
                    <View
                      key={title}
                      style={[
                        styles.historyChip,
                        { backgroundColor: isLight ? '#F3F4F6' : 'rgba(255,255,255,0.08)' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.historyChipText,
                          { color: isLight ? '#374151' : '#D1D5DB' },
                        ]}
                      >
                        {title}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[styles.cardDesc, { color: palette.onSurfaceVariant }]}>
                  {isEn
                    ? 'Start watching titles so recommendations can adapt automatically.'
                    : 'Tonton beberapa film atau serial agar rekomendasi makin sesuai.'}
                </Text>
              )}
            </View>
          </View>

          {/* Aksi */}
          <Pressable
            onPress={() => router.push('/(app)/onboarding')}
            style={styles.primaryBtn}
          >
            <Ionicons name="refresh" size={17} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>
              {isEn ? 'Update Favorite Genres' : 'Atur Ulang Genre Favorit'}
            </Text>
          </Pressable>

          <Pressable
            onPress={confirmDelete}
            style={[
              styles.dangerBtn,
              {
                backgroundColor: isLight ? '#FEF2F2' : 'rgba(239,68,68,0.12)',
                borderColor: isLight ? '#FECACA' : 'rgba(239,68,68,0.3)',
              },
            ]}
          >
            <Ionicons name="trash-outline" size={17} color="#F87171" />
            <Text style={styles.dangerBtnText}>
              {isEn ? 'Delete My Personalization' : 'Hapus Personalisasi Saya'}
            </Text>
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backIcon: { padding: 4 },
  headerTitle: { fontSize: 19, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 14 },
  card: { borderRadius: 14, borderWidth: 1, padding: 16 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700' },
  cardDesc: { fontSize: 12, lineHeight: 18 },
  metaLabel: { fontSize: 10, fontWeight: '800', color: '#9CA3AF', letterSpacing: 1 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genreChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(229,9,20,0.45)',
    backgroundColor: 'rgba(229,9,20,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  genreChipText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  historyChip: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  historyChipText: { fontSize: 12 },
  divider: { height: StyleSheet.hairlineWidth },
  primaryBtn: {
    height: 48,
    borderRadius: 10,
    backgroundColor: '#E50914',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  dangerBtn: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dangerBtnText: { fontSize: 14, fontWeight: '700', color: '#F87171' },
  // Netflix cinematic loading state
  loadingRoot: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingGlow: { position: 'absolute', top: 0, left: 0, right: 0, height: '45%' },
  loadingCenter: { alignItems: 'center', paddingHorizontal: 32, gap: 14, marginBottom: 60 },
  spinnerWrap: { width: 108, height: 108, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  spinnerRing: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.1)',
    borderTopColor: '#E50914',
  },
  loadingTitle: { fontSize: 21, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  loadingSub: { fontSize: 13, lineHeight: 19, color: '#9CA3AF', textAlign: 'center' },
  skeletonRow: {
    position: 'absolute',
    bottom: 42,
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 10,
    opacity: 0.4,
  },
  skeletonCard: { flex: 1, height: 68, borderRadius: 6, backgroundColor: '#18181b' },
});
