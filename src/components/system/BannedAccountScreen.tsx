import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';

function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} hari`);
  if (hours > 0 || days > 0) parts.push(`${pad(hours)} jam`);
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${pad(minutes)} menit`);
  parts.push(`${pad(seconds)} detik`);
  return `Selama ${parts.join(' ')}`;
}

export function BannedAccountScreen({
  email,
  reason,
  statusLabel,
  durationText,
  expiresAt,
  isChecking,
  onRetry,
  onLogout,
}: {
  email?: string;
  reason: string | null;
  statusLabel?: string | null;
  durationText?: string | null;
  expiresAt?: string | null;
  isChecking: boolean;
  onRetry: () => void;
  onLogout: () => void;
}) {
  const heading =
    statusLabel && statusLabel !== 'active' ? statusLabel : 'Akses akun dihentikan';

  const [remainingMs, setRemainingMs] = useState<number | null>(() => {
    if (!expiresAt) return null;
    const target = new Date(expiresAt).getTime();
    return Number.isFinite(target) ? Math.max(0, target - Date.now()) : null;
  });
  const autoRetriedRef = useRef(false);

  useEffect(() => {
    autoRetriedRef.current = false;
    if (!expiresAt) {
      setRemainingMs(null);
      return;
    }
    const target = new Date(expiresAt).getTime();
    if (!Number.isFinite(target)) {
      setRemainingMs(null);
      return;
    }

    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      setRemainingMs(diff);
      if (diff === 0 && !autoRetriedRef.current) {
        autoRetriedRef.current = true;
        onRetry();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, onRetry]);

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
          <Text style={styles.title}>{heading}</Text>
          <Text style={styles.message}>
            {reason?.trim()
              ? reason.trim()
              : email
                ? `Akun ${email} saat ini tidak dapat mengakses FX Movie.`
                : 'Akun kamu saat ini tidak dapat mengakses FX Movie.'}
          </Text>

          {remainingMs !== null || durationText ? (
            <View style={styles.durationBlock}>
              <Text style={styles.countdown}>
                {remainingMs !== null
                  ? remainingMs > 0
                    ? formatCountdown(remainingMs)
                    : 'Memulihkan akses...'
                  : `Selama ${durationText}`}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              disabled={isChecking}
              onPress={onRetry}
              style={[styles.primaryBtn, isChecking && { opacity: 0.6 }]}
            >
              {isChecking ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Coba Lagi</Text>
              )}
            </Pressable>
            <Pressable onPress={onLogout} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Ganti Akun</Text>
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
  durationBlock: {
    borderLeftWidth: 2,
    borderLeftColor: '#E50914',
    paddingLeft: 14,
    gap: 6,
    marginTop: 4,
  },
  durationText: { fontSize: 14, color: '#D1D5DB' },
  durationBold: { fontWeight: '700', color: '#FFFFFF' },
  endDate: { fontSize: 12, color: '#9CA3AF' },
  countdown: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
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
  note: { fontSize: 12, lineHeight: 18, color: '#71717A', marginTop: 4 },
});
