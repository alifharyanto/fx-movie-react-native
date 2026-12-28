import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';
import type { RemoteAppConfig } from '@/store/appControlStore';

export function UpdatePauseScreen({
  config,
  isChecking,
  onRetry,
}: {
  config: RemoteAppConfig;
  isChecking: boolean;
  onRetry: () => void;
}) {
  const hasLink = Boolean(config.downloadUrl.trim());

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#3b080c', '#160406', '#070708', '#000000']}
        locations={[0, 0.28, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <BrandFMark size={26} />
          <Text style={styles.brandText}>{APP_INFO.appName.toUpperCase()}</Text>
        </View>

        <View style={styles.body}>
          <Text style={styles.title}>
            {config.updateTitle || 'Perbarui untuk melanjutkan'}
          </Text>
          <Text style={styles.message}>
            {config.updateMessage ||
              'Versi FX Movie yang kamu gunakan sudah tidak didukung. Pasang versi terbaru agar bisa kembali menonton.'}
          </Text>

          <Text style={styles.meta}>
            {`Versi kamu ${APP_INFO.version}  ·  Terbaru ${config.latestVersion}${
              config.fileSize ? `  ·  ${config.fileSize}` : ''
            }`}
          </Text>

          {config.releaseNotes ? (
            <View style={styles.notesBlock}>
              <Text style={styles.notesText}>{config.releaseNotes}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              disabled={!hasLink}
              onPress={() => {
                if (hasLink) void Linking.openURL(config.downloadUrl.trim());
              }}
              style={[styles.primaryBtn, !hasLink && { backgroundColor: '#3F3F46' }]}
            >
              <Text style={styles.primaryBtnText}>
                {hasLink ? 'Perbarui Sekarang' : 'Tautan belum tersedia'}
              </Text>
            </Pressable>
            <Pressable disabled={isChecking} onPress={onRetry} style={styles.secondaryBtn}>
              {isChecking ? (
                <ActivityIndicator size="small" color="#D1D5DB" />
              ) : (
                <Text style={styles.secondaryBtnText}>Periksa Kembali</Text>
              )}
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  safeArea: { flex: 1 },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  brandText: { fontSize: 19, fontWeight: '900', color: '#E50914', letterSpacing: -0.4 },
  body: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 16 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.4 },
  message: { fontSize: 15, lineHeight: 22, color: '#D1D5DB' },
  meta: { fontSize: 12, color: '#9CA3AF' },
  notesBlock: {
    borderLeftWidth: 2,
    borderLeftColor: '#E50914',
    paddingLeft: 14,
  },
  notesText: { fontSize: 13, lineHeight: 19, color: '#D1D5DB' },
  actions: { gap: 10, marginTop: 10 },
  primaryBtn: {
    height: 48,
    borderRadius: 6,
    backgroundColor: '#E50914',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  secondaryBtn: {
    height: 44,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '600', color: '#D1D5DB' },
});
