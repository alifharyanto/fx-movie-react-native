import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { LiquidGlassSwitch } from '@/components/ui/LiquidGlassSwitch';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';

export default function CustomizeSettingsScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const palette = useThemePalette();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const heroAutoRotate = useSettingsStore((s) => s.heroAutoRotate);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setLiquidGlassEnabled = useSettingsStore((s) => s.setLiquidGlassEnabled);
  const setHeroAutoRotate = useSettingsStore((s) => s.setHeroAutoRotate);
  const loadCatalog = useMediaStore((s) => s.loadCatalog);

  const isEn = language === 'en';
  const isLight = theme === 'light';
  const rowBg = isLight ? '#FFFFFF' : '#121212';
  const borderCol = isLight ? '#E5E7EB' : '#262626';
  const sheetBg = isLight ? '#FFFFFF' : '#1A1A1F';

  const [betaSheetOpen, setBetaSheetOpen] = useState(false);
  const [transitionTitle, setTransitionTitle] = useState<string | null>(null);
  const [transitionSub, setTransitionSub] = useState('');
  const spinAnim = useRef(new Animated.Value(0)).current;
  const spinLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (transitionTitle) {
      spinAnim.setValue(0);
      const loop = Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      spinLoopRef.current = loop;
      loop.start();
    } else {
      spinLoopRef.current?.stop();
      spinLoopRef.current = null;
    }
    return () => {
      spinLoopRef.current?.stop();
    };
  }, [transitionTitle, spinAnim]);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const runTransition = (opts: {
    title: string;
    sub: string;
    nextSub: string;
    apply: () => void;
  }) => {
    setTransitionTitle(opts.title);
    setTransitionSub(opts.sub);

    setTimeout(() => {
      opts.apply();
    }, 180);

    setTimeout(() => {
      setTransitionSub(opts.nextSub);
    }, 620);

    setTimeout(() => {
      setTransitionTitle(null);
      router.replace('/(app)/(tabs)');
    }, 1150);
  };

  const applyLiquidGlass = (next: boolean) => {
    runTransition({
      title: next
        ? isEn
          ? 'Applying Liquid Glass'
          : 'Menerapkan tampilan Liquid Glass'
        : isEn
          ? 'Restoring default appearance'
          : 'Mengembalikan tampilan standar',
      sub: next
        ? isEn
          ? 'Preparing frosted glass & blur across the app...'
          : 'Menyiapkan efek kaca & blur pada seluruh antarmuka...'
        : isEn
          ? 'Turning off glass effects and restoring solid surfaces...'
          : 'Menonaktifkan efek kaca dan memuat tampilan semula...',
      nextSub: isEn ? 'Refreshing your home screen...' : 'Menyegarkan tampilan beranda...',
      apply: () => setLiquidGlassEnabled(next),
    });
  };

  const applyTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    runTransition({
      title:
        nextTheme === 'light'
          ? isEn
            ? 'Applying light theme'
            : 'Menerapkan tema terang'
          : isEn
            ? 'Applying dark theme'
            : 'Menerapkan tema gelap',
      sub:
        nextTheme === 'light'
          ? isEn
            ? 'Adjusting colors for the light interface...'
            : 'Menyesuaikan warna antarmuka untuk mode terang...'
          : isEn
            ? 'Adjusting colors for the dark interface...'
            : 'Menyesuaikan warna antarmuka untuk mode gelap...',
      nextSub: isEn ? 'Refreshing your home screen...' : 'Menyegarkan tampilan beranda...',
      apply: () => setTheme(nextTheme),
    });
  };

  const applyLanguage = () => {
    const nextLang = language === 'id' ? 'en' : 'id';
    runTransition({
      title:
        nextLang === 'en'
          ? 'Applying English language'
          : 'Menerapkan Bahasa Indonesia',
      sub:
        nextLang === 'en'
          ? 'Updating menus and movie titles to English...'
          : 'Memperbarui menu dan judul film ke Bahasa Indonesia...',
      nextSub:
        nextLang === 'en'
          ? 'Refreshing your home screen...'
          : 'Menyegarkan tampilan beranda...',
      apply: () => {
        setLanguage(nextLang);
        void loadCatalog(true).catch(() => {});
      },
    });
  };

  const handleTogglePress = (next: boolean) => {
    if (next) {
      // Minta konfirmasi bottom-sheet dulu sebelum mengaktifkan Liquid Glass (BETA)
      setBetaSheetOpen(true);
    } else {
      applyLiquidGlass(false);
    }
  };

  if (transitionTitle) {
    return (
      <View style={styles.transitionRoot}>
        <LinearGradient
          colors={['rgba(229,9,20,0.22)', 'rgba(0,0,0,0)']}
          style={styles.transitionGlow}
        />
        <View style={styles.transitionCenter}>
          <View style={styles.spinnerWrap}>
            <Animated.View style={[styles.spinnerRing, { transform: [{ rotate: spin }] }]} />
            <BrandFMark size={44} />
          </View>
          <Text style={styles.transitionTitle}>{transitionTitle}</Text>
          <Text style={styles.transitionSub}>{transitionSub}</Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: palette.surfaceDim }]}
      edges={['top', 'bottom']}
    >
      <View style={[styles.header, { borderBottomColor: borderCol }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={palette.onSurface} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.onSurface }]}>
          {isEn ? 'Personalization' : 'Personalisasi'}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.groupHeading, { color: palette.onSurfaceVariant }]}>
          {isEn ? 'Display' : 'Tampilan'}
        </Text>

        {/* Tema */}
        <Pressable
          onPress={applyTheme}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
            pressed && styles.rowPressed,
          ]}
        >
          <Ionicons
            name={theme === 'dark' ? 'moon-outline' : 'sunny-outline'}
            size={22}
            color={palette.onSurfaceVariant}
          />
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: palette.onSurface }]}>
              {t.settings.theme}
            </Text>
            <Text style={[styles.rowSub, { color: palette.onSurfaceVariant }]}>
              {theme === 'dark' ? t.settings.dark : t.settings.light}
            </Text>
          </View>
          <Text style={[styles.rowAction, { color: palette.onSurfaceVariant }]}>
            {theme === 'dark'
              ? isEn
                ? 'Dark'
                : 'Gelap'
              : isEn
                ? 'Light'
                : 'Terang'}
          </Text>
        </Pressable>

        {/* Liquid Glass BETA */}
        <View
          style={[
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
          ]}
        >
          <Ionicons name="prism-outline" size={22} color={palette.onSurfaceVariant} />
          <View style={styles.rowText}>
            <View style={styles.titleWithTag}>
              <Text style={[styles.rowTitle, { color: palette.onSurface }]}>
                Liquid Glass
              </Text>
              <Text style={styles.betaTag}>BETA</Text>
            </View>
            <Text style={[styles.rowSub, { color: palette.onSurfaceVariant }]}>
              {isEn
                ? 'Translucent glass style across navigation, buttons & search'
                : 'Gaya kaca transparan di navigasi, tombol & pencarian'}
            </Text>
          </View>
          <LiquidGlassSwitch
            value={liquidGlassEnabled}
            onValueChange={handleTogglePress}
          />
        </View>

        {/* Rotasi Hero Otomatis */}
        <View
          style={[
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
          ]}
        >
          <Ionicons name="albums-outline" size={22} color={palette.onSurfaceVariant} />
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: palette.onSurface }]}>
              {t.settings.autoHero}
            </Text>
            <Text style={[styles.rowSub, { color: palette.onSurfaceVariant }]}>
              {t.settings.autoHeroSub}
            </Text>
          </View>
          <LiquidGlassSwitch
            value={heroAutoRotate}
            onValueChange={setHeroAutoRotate}
          />
        </View>

        <Text style={[styles.groupHeading, { color: palette.onSurfaceVariant }]}>
          {isEn ? 'Preferences' : 'Preferensi'}
        </Text>

        {/* Bahasa */}
        <Pressable
          onPress={applyLanguage}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
            pressed && styles.rowPressed,
          ]}
        >
          <Ionicons name="language-outline" size={22} color={palette.onSurfaceVariant} />
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: palette.onSurface }]}>
              {t.settings.language}
            </Text>
            <Text style={[styles.rowSub, { color: palette.onSurfaceVariant }]}>
              {language === 'id' ? 'Bahasa Indonesia' : 'English'}
            </Text>
          </View>
          <Text style={[styles.rowAction, { color: palette.onSurface }]}>
            {language === 'id' ? 'ID' : 'EN'}
          </Text>
        </Pressable>

        {/* Selera Tontonan */}
        <Pressable
          onPress={() => router.push('/(app)/settings/personalization')}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
            pressed && styles.rowPressed,
          ]}
        >
          <Ionicons name="options-outline" size={22} color="#E50914" />
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: palette.onSurface }]}>
              {isEn ? 'Taste Preferences' : 'Selera Tontonan'}
            </Text>
            <Text style={[styles.rowSub, { color: palette.onSurfaceVariant }]}>
              {isEn
                ? 'Manage, toggle, or reset home recommendations'
                : 'Kelola, aktifkan, atau reset rekomendasi beranda'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.onSurfaceVariant} />
        </Pressable>
      </ScrollView>

      {/* Bottom Sheet Konfirmasi Liquid Glass (BETA) */}
      <Modal
        visible={betaSheetOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setBetaSheetOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setBetaSheetOpen(false)}
          />
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: sheetBg,
                borderColor: borderCol,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetTitleRow}>
              <Text style={[styles.sheetTitle, { color: palette.onSurface }]}>
                {isEn
                  ? 'Enable Liquid Glass?'
                  : 'Aktifkan tampilan Liquid Glass?'}
              </Text>
              <Text style={styles.betaTag}>BETA</Text>
            </View>

            <Text style={[styles.sheetBody, { color: palette.onSurfaceVariant }]}>
              {isEn
                ? 'Frosted glass and live blur effects are still in beta. On some Android devices, performance may feel slightly slower or less smooth.'
                : 'Efek kaca buram dan blur masih dalam tahap beta. Pada beberapa perangkat, tampilan ini mungkin terasa agak lambat atau kurang mulus.'}
            </Text>

            <View style={styles.sheetActions}>
              <Pressable
                onPress={() => setBetaSheetOpen(false)}
                style={({ pressed }) => [
                  styles.sheetBtn,
                  styles.sheetBtnNo,
                  {
                    backgroundColor: isLight ? '#E5E7EB' : '#2A2A32',
                  },
                  pressed && styles.rowPressed,
                ]}
              >
                <Text
                  style={[
                    styles.sheetBtnText,
                    { color: palette.onSurface },
                  ]}
                >
                  {isEn ? 'No' : 'Tidak'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setBetaSheetOpen(false);
                  applyLiquidGlass(true);
                }}
                style={({ pressed }) => [
                  styles.sheetBtn,
                  styles.sheetBtnYes,
                  pressed && styles.rowPressed,
                ]}
              >
                <Text style={[styles.sheetBtnText, { color: '#FFFFFF' }]}>
                  {isEn ? 'Yes' : 'Iya'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  scrollContent: { paddingBottom: 40 },
  groupHeading: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowPressed: { opacity: 0.72 },
  rowText: { flex: 1, gap: 2 },
  titleWithTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: { fontSize: 15.5, fontWeight: '500' },
  rowSub: { fontSize: 12.5 },
  rowAction: { fontSize: 13, fontWeight: '700' },
  betaTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#E50914',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(229, 9, 20, 0.45)',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  sheetCard: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 12,
    gap: 14,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(156, 163, 175, 0.45)',
    marginBottom: 6,
  },
  sheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    flexShrink: 1,
  },
  sheetBody: {
    fontSize: 14,
    lineHeight: 20.5,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  sheetBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBtnNo: {},
  sheetBtnYes: {
    backgroundColor: '#E50914',
  },
  sheetBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  transitionRoot: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  transitionGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 360,
  },
  transitionCenter: {
    alignItems: 'center',
    gap: 14,
  },
  spinnerWrap: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  spinnerRing: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.12)',
    borderTopColor: '#E50914',
    borderRightColor: '#E50914',
  },
  transitionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  transitionSub: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#9CA3AF',
    textAlign: 'center',
    maxWidth: 290,
  },
});
