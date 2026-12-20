import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LayarLogo } from '@/components/ui/LayarLogo';
import { APP_INFO, getAppInformationRows } from '@/lib/information';
import { useSettingsStore, useThemePalette } from '@/store/settingsStore';

export default function AboutAppScreen() {
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const palette = useThemePalette();
  const rows = getAppInformationRows(language);
  const rowBg = theme === 'light' ? '#FFFFFF' : '#121212';
  const borderCol = theme === 'light' ? '#E5E7EB' : '#262626';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.surfaceDim }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { borderBottomColor: borderCol }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={palette.onSurface} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.onSurface }]}>
          {language === 'en' ? 'App Information' : 'Informasi Aplikasi'}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroBlock}>
          <LayarLogo size="lg" />
          <Text style={[styles.tagline, { color: palette.onSurface }]}>{APP_INFO.tagline}</Text>
          <Text style={[styles.desc, { color: palette.onSurfaceVariant }]}>{APP_INFO.description}</Text>
        </View>

        <View style={[styles.list, { borderTopColor: borderCol }]}>
          {rows.map((row, idx) => (
            <View key={`${row.label}-${idx}`} style={[styles.row, { backgroundColor: rowBg, borderBottomColor: borderCol }]}>
              <Text style={[styles.label, { color: palette.onSurfaceVariant }]}>{row.label}</Text>
              <Text
                style={[
                  styles.value,
                  { color: palette.onSurface },
                  row.mono && {
                    fontFamily: Platform.select({
                      ios: 'Menlo',
                      android: 'monospace',
                      web: 'ui-monospace, monospace',
                    }),
                  },
                ]}
                numberOfLines={2}
              >
                {row.value}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#000000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#262626',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#FFFFFF' },
  scrollContent: { paddingBottom: 40 },
  heroBlock: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
    gap: 8,
  },
  tagline: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  desc: { fontSize: 13, color: '#8E8E93', textAlign: 'center', lineHeight: 19 },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#262626',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 15,
    backgroundColor: '#121212',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#262626',
  },
  label: { fontSize: 14, color: '#8E8E93' },
  value: { fontSize: 14, fontWeight: '500', color: '#FFFFFF', flexShrink: 1, textAlign: 'right' },
});
