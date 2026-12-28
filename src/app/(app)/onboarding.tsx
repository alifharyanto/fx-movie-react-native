import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';
import { apiPost } from '@/services/api';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore } from '@/store/settingsStore';

type Step = 'q_genre' | 'q_region' | 'q_format' | 'processing' | 'done';

interface GenreChoice {
  id: string;
  labelId: string;
  labelEn: string;
  mediaType: 'movie' | 'tv' | 'mixed';
  genreIds: number[];
  originCountry?: string;
}

const GENRE_CHOICES: GenreChoice[] = [
  { id: 'drakor', labelId: 'Drama Korea', labelEn: 'Korean Drama', mediaType: 'tv', genreIds: [18], originCountry: 'KR' },
  { id: 'film-indo', labelId: 'Film Indonesia', labelEn: 'Indonesian Cinema', mediaType: 'movie', genreIds: [18], originCountry: 'ID' },
  { id: 'aksi', labelId: 'Laga & Petualangan', labelEn: 'Action & Adventure', mediaType: 'movie', genreIds: [28, 12] },
  { id: 'horor', labelId: 'Horor & Supranatural', labelEn: 'Horror & Supernatural', mediaType: 'movie', genreIds: [27] },
  { id: 'romansa', labelId: 'Romansa', labelEn: 'Romance', mediaType: 'movie', genreIds: [10749] },
  { id: 'thriller', labelId: 'Thriller & Plot Twist', labelEn: 'Thriller & Plot Twist', mediaType: 'movie', genreIds: [53, 9648] },
  { id: 'anime', labelId: 'Anime Jepang', labelEn: 'Japanese Anime', mediaType: 'tv', genreIds: [16], originCountry: 'JP' },
  { id: 'komedi', labelId: 'Komedi', labelEn: 'Comedy', mediaType: 'movie', genreIds: [35] },
  { id: 'scifi', labelId: 'Fiksi Ilmiah & Fantasi', labelEn: 'Sci-Fi & Fantasy', mediaType: 'movie', genreIds: [878, 14] },
  { id: 'kriminal', labelId: 'Kriminal & Misteri', labelEn: 'Crime & Mystery', mediaType: 'mixed', genreIds: [80, 9648] },
  { id: 'drama-intl', labelId: 'Drama Internasional', labelEn: 'International Drama', mediaType: 'tv', genreIds: [18] },
  { id: 'keluarga', labelId: 'Keluarga & Animasi', labelEn: 'Family & Animation', mediaType: 'movie', genreIds: [10751, 16] },
  { id: 'sejarah', labelId: 'Kisah Nyata & Sejarah', labelEn: 'True Story & History', mediaType: 'movie', genreIds: [36] },
  { id: 'dokumenter', labelId: 'Dokumenter', labelEn: 'Documentaries', mediaType: 'movie', genreIds: [99] },
];

const REGION_CHOICES = [
  { id: 'ID', labelId: 'Indonesia', labelEn: 'Indonesia', subId: 'Bioskop & serial lokal', subEn: 'Local hits & series' },
  { id: 'KR', labelId: 'Korea Selatan', labelEn: 'South Korea', subId: 'Drakor & film Korea', subEn: 'K-Dramas & Korean film' },
  { id: 'JP', labelId: 'Jepang', labelEn: 'Japan', subId: 'Anime & live action', subEn: 'Anime & Japanese film' },
  { id: 'ASIA', labelId: 'Asia Lainnya', labelEn: 'Other Asian', subId: 'Thailand, Mandarin & Taiwan', subEn: 'Thai, Chinese & Taiwanese' },
  { id: 'INTL', labelId: 'Hollywood & Barat', labelEn: 'Hollywood & Global', subId: 'Blockbuster & serial global', subEn: 'Blockbusters & global TV' },
  { id: 'ALL', labelId: 'Semua Negara', labelEn: 'All Regions', subId: 'Campuran terbaik dunia', subEn: 'Best global mix' },
];

const FORMAT_CHOICES: Array<{
  id: 'movie' | 'tv' | 'both';
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'movie', labelId: 'Film Layar Lebar', labelEn: 'Movies', descId: 'Cerita utuh sekali tonton', descEn: 'Complete stories in one sitting', icon: 'film-outline' },
  { id: 'tv', labelId: 'Serial & Drama', labelEn: 'Series & Dramas', descId: 'Banyak episode untuk marathon', descEn: 'Binge-worthy episodes', icon: 'tv-outline' },
  { id: 'both', labelId: 'Keduanya', labelEn: 'Both', descId: 'Film dan serial terbaik sekaligus', descEn: 'Movies and series together', icon: 'albums-outline' },
];

interface CurateApiResponse {
  status: 'completed' | 'skipped';
  available: boolean;
  skipped: boolean;
  statusMessages: string[];
  summary: string;
  shelves?: Array<{ key: string; title: string }>;
}

const MIN_GENRES = 3;

export default function OnboardingScreen() {
  const language = useSettingsStore((s) => s.language);
  const isEn = language === 'en';
  const loadCatalog = useMediaStore((s) => s.loadCatalog);

  const [step, setStep] = useState<Step>('q_genre');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>(['ID', 'KR', 'INTL']);
  const [selectedFormat, setSelectedFormat] = useState<'movie' | 'tv' | 'both'>('both');
  const [activeStatusText, setActiveStatusText] = useState('');

  const spinAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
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
  }, [spinAnim, shimmerAnim]);

  const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const toggleGenre = (id: string) => {
    setSelectedGenres((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleRegion = (id: string) => {
    if (id === 'ALL') {
      setSelectedRegions(['ALL']);
      return;
    }
    setSelectedRegions((prev) => {
      const clean = prev.filter((x) => x !== 'ALL');
      if (clean.includes(id)) {
        const next = clean.filter((x) => x !== id);
        return next.length > 0 ? next : ['ALL'];
      }
      return [...clean, id];
    });
  };

  const handleSkip = async () => {
    try {
      await apiPost('/movies/me/personalization/skip', {});
    } catch {
      // Abaikan
    }
    router.replace('/(app)/(tabs)');
  };

  const handleFinish = async () => {
    const picked = GENRE_CHOICES.filter((g) => selectedGenres.includes(g.id));
    const regionsPayload = selectedRegions.includes('ALL')
      ? ['ID', 'KR', 'INTL']
      : selectedRegions.map((r) => (r === 'ASIA' ? 'TH' : r));

    setStep('processing');
    setActiveStatusText(
      isEn
        ? 'Finding trending titles that match your taste...'
        : 'Menyesuaikan rekomendasi sesuai seleramu...',
    );

    try {
      const { data } = await apiPost<CurateApiResponse>(
        '/movies/me/personalization/curate',
        {
          selectedGenres: picked.map((p) => ({
            id: p.id,
            label: isEn ? p.labelEn : p.labelId,
            mediaType: p.mediaType,
            genreIds: p.genreIds,
            originCountry: p.originCountry,
          })),
          regions: regionsPayload,
          format: selectedFormat,
          lang: language,
        },
        { timeoutMs: 35_000 },
      );

      if (data.skipped || !data.available) {
        await loadCatalog(true).catch(() => {});
        router.replace('/(app)/(tabs)');
        return;
      }

      const lines =
        data.statusMessages?.length > 0
          ? data.statusMessages
          : [
              isEn ? 'Selecting popular Indonesian & Korean hits...' : 'Menyeleksi tayangan populer Indonesia & Korea...',
              isEn ? 'Arranging your personalized home screen...' : 'Menyusun beranda khusus untukmu...',
            ];

      const catalogPromise = loadCatalog(true).catch(() => {});
      for (const line of lines.slice(0, 3)) {
        setActiveStatusText(line);
        await new Promise((resolve) => setTimeout(resolve, 820));
      }

      await catalogPromise;
      setActiveStatusText(
        data.summary || (isEn ? 'Everything is ready.' : 'Beranda pilihanmu siap.'),
      );
      setStep('done');
      setTimeout(() => router.replace('/(app)/(tabs)'), 650);
    } catch {
      void apiPost('/movies/me/personalization/skip', {}).catch(() => {});
      await loadCatalog(true).catch(() => {});
      router.replace('/(app)/(tabs)');
    }
  };

  const stepNumber = step === 'q_genre' ? 1 : step === 'q_region' ? 2 : 3;
  const remaining = Math.max(0, MIN_GENRES - selectedGenres.length);

  // Layar loading sinematik bergaya Netflix (tanpa kotak card, tanpa blur)
  if (step === 'processing' || step === 'done') {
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

          <Text style={styles.loadingTitle}>
            {step === 'done'
              ? isEn
                ? 'Ready to watch'
                : 'Siap untuk ditonton'
              : isEn
                ? 'Personalizing your experience'
                : 'Menyiapkan beranda untukmu'}
          </Text>
          <Text style={styles.loadingSub}>{activeStatusText}</Text>
        </View>

        <View style={styles.skeletonArea}>
          <View style={styles.skeletonRow}>
            {[0, 1, 2].map((i) => (
              <Animated.View key={`r1-${i}`} style={[styles.skeletonCard, { opacity: shimmerAnim }]} />
            ))}
          </View>
          <View style={styles.skeletonRow}>
            {[0, 1, 2].map((i) => (
              <Animated.View key={`r2-${i}`} style={[styles.skeletonCard, { opacity: shimmerAnim }]} />
            ))}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#3a080c', '#160405', '#070708', '#000000']}
        locations={[0, 0.28, 0.64, 1]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <BrandFMark size={26} />
            <Text style={styles.brandText}>{APP_INFO.appName.toUpperCase()}</Text>
          </View>
          <Pressable onPress={() => void handleSkip()} hitSlop={10}>
            <Text style={styles.skipText}>{isEn ? 'Skip' : 'Lewati'}</Text>
          </Pressable>
        </View>

        <View style={styles.stepHeader}>
          <View style={styles.stepBarRow}>
            {[1, 2, 3].map((n) => (
              <View key={n} style={[styles.stepSeg, n <= stepNumber && styles.stepSegActive]} />
            ))}
          </View>
          <Text style={styles.stepLabel}>
            {isEn ? `STEP ${stepNumber} OF 3` : `LANGKAH ${stepNumber} DARI 3`}
          </Text>
        </View>

        {step === 'q_genre' ? (
          <View style={styles.flex}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.title}>
                {isEn ? 'What do you like to watch?' : 'Kamu suka tontonan seperti apa?'}
              </Text>
              <Text style={styles.subtitle}>
                {isEn
                  ? 'Choose at least 3 genres so we can personalize your home feed.'
                  : 'Pilih minimal 3 genre favoritmu — boleh lebih sesuai selera.'}
              </Text>

              <View style={styles.pillWrap}>
                {GENRE_CHOICES.map((opt) => {
                  const active = selectedGenres.includes(opt.id);
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => toggleGenre(opt.id)}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      {active ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
                      <Text style={styles.pillText}>{isEn ? opt.labelEn : opt.labelId}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.footer}>
              <Text style={styles.counterText}>
                {remaining > 0
                  ? isEn
                    ? `Pick ${remaining} more to continue`
                    : `Pilih ${remaining} lagi untuk lanjut`
                  : isEn
                    ? `${selectedGenres.length} genres selected`
                    : `${selectedGenres.length} genre dipilih`}
              </Text>
              <Pressable
                disabled={selectedGenres.length < MIN_GENRES}
                onPress={() => setStep('q_region')}
                style={[styles.ctaBtn, selectedGenres.length < MIN_GENRES && { opacity: 0.35 }]}
              >
                <Text style={styles.ctaText}>{isEn ? 'Next' : 'Lanjut'}</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        ) : null}

        {step === 'q_region' ? (
          <View style={styles.flex}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.title}>
                {isEn
                  ? 'Which regions do you enjoy most?'
                  : 'Asal tayangan mana yang paling kamu suka?'}
              </Text>
              <Text style={styles.subtitle}>
                {isEn
                  ? 'Select as many as you like, or choose all regions.'
                  : 'Pilih satu atau lebih sesuai seleramu.'}
              </Text>

              <View style={styles.list}>
                {REGION_CHOICES.map((r) => {
                  const active = selectedRegions.includes(r.id);
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => toggleRegion(r.id)}
                      style={[styles.selectCard, active && styles.selectCardActive]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{isEn ? r.labelEn : r.labelId}</Text>
                        <Text style={styles.cardSub}>{isEn ? r.subEn : r.subId}</Text>
                      </View>
                      {active ? (
                        <View style={styles.checkCircle}>
                          <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.footerRow}>
              <Pressable onPress={() => setStep('q_genre')} style={styles.backBtn}>
                <Ionicons name="arrow-back" size={16} color="#E5E7EB" />
                <Text style={styles.backBtnText}>{isEn ? 'Back' : 'Kembali'}</Text>
              </Pressable>
              <Pressable onPress={() => setStep('q_format')} style={styles.ctaBtnFlex}>
                <Text style={styles.ctaText}>{isEn ? 'Next' : 'Lanjut'}</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        ) : null}

        {step === 'q_format' ? (
          <View style={styles.flex}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.title}>
                {isEn ? 'What do you watch most often?' : 'Lebih sering nonton apa?'}
              </Text>
              <Text style={styles.subtitle}>
                {isEn
                  ? 'One last step before entering your personalized catalog.'
                  : 'Satu langkah terakhir sebelum masuk ke berandamu.'}
              </Text>

              <View style={styles.list}>
                {FORMAT_CHOICES.map((f) => {
                  const active = selectedFormat === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setSelectedFormat(f.id)}
                      style={[styles.selectCard, active && styles.selectCardActive]}
                    >
                      <Ionicons name={f.icon} size={24} color={active ? '#E50914' : '#D1D5DB'} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{isEn ? f.labelEn : f.labelId}</Text>
                        <Text style={styles.cardSub}>{isEn ? f.descEn : f.descId}</Text>
                      </View>
                      {active ? (
                        <View style={styles.checkCircle}>
                          <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.footerRow}>
              <Pressable onPress={() => setStep('q_region')} style={styles.backBtn}>
                <Ionicons name="arrow-back" size={16} color="#E5E7EB" />
                <Text style={styles.backBtnText}>{isEn ? 'Back' : 'Kembali'}</Text>
              </Pressable>
              <Pressable onPress={() => void handleFinish()} style={styles.ctaBtnFlex}>
                <Text style={styles.ctaText}>
                  {isEn ? 'Start Watching' : 'Mulai Nonton'}
                </Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontSize: 19, fontWeight: '900', color: '#E50914', letterSpacing: -0.4 },
  skipText: { fontSize: 14, fontWeight: '600', color: '#D1D5DB' },
  stepHeader: { alignItems: 'center', paddingTop: 22, paddingBottom: 8, gap: 8 },
  stepBarRow: { flexDirection: 'row', gap: 8 },
  stepSeg: { width: 28, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)' },
  stepSegActive: { width: 44, backgroundColor: '#E50914' },
  stepLabel: { fontSize: 10, fontWeight: '800', color: '#9CA3AF', letterSpacing: 1.4 },
  scrollContent: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 24 },
  title: {
    fontSize: 27,
    lineHeight: 33,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: '#D1D5DB',
    textAlign: 'center',
    marginBottom: 24,
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  pillActive: {
    borderColor: '#E50914',
    backgroundColor: '#E50914',
  },
  pillText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  list: { gap: 10 },
  selectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: '#121216',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  selectCardActive: {
    borderColor: '#E50914',
    backgroundColor: 'rgba(229,9,20,0.18)',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  cardSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E50914',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#09090b',
    paddingHorizontal: 22,
    paddingVertical: 14,
    gap: 10,
  },
  footerRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#09090b',
    paddingHorizontal: 22,
    paddingVertical: 14,
    flexDirection: 'row',
    gap: 12,
  },
  counterText: { fontSize: 13, color: '#D1D5DB', textAlign: 'center' },
  backBtn: {
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backBtnText: { fontSize: 14, fontWeight: '600', color: '#E5E7EB' },
  ctaBtn: {
    height: 48,
    borderRadius: 6,
    backgroundColor: '#E50914',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaBtnFlex: {
    flex: 1,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#E50914',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  // Netflix cinematic loading state
  loadingRoot: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
  },
  loadingCenter: {
    alignItems: 'center',
    paddingHorizontal: 32,
    gap: 16,
    marginBottom: 80,
  },
  spinnerWrap: {
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  spinnerRing: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.1)',
    borderTopColor: '#E50914',
  },
  loadingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  loadingSub: {
    fontSize: 13,
    lineHeight: 19,
    color: '#9CA3AF',
    textAlign: 'center',
    minHeight: 38,
  },
  skeletonArea: {
    position: 'absolute',
    bottom: 36,
    left: 16,
    right: 16,
    gap: 10,
    opacity: 0.45,
  },
  skeletonRow: { flexDirection: 'row', gap: 10 },
  skeletonCard: {
    flex: 1,
    height: 68,
    borderRadius: 6,
    backgroundColor: '#18181b',
  },
});
