import { Ionicons } from '@expo/vector-icons';
import * as Device from 'expo-device';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { APP_INFO } from '@/lib/information';
import { apiDelete, apiGet, apiPost } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore, useT, useThemePalette } from '@/store/settingsStore';

interface ActiveSession {
  id: string;
  userAgent: string;
  ip: string;
  createdAt: string;
  expiresAt: string;
}

function getDeviceTypeLabel(type: Device.DeviceType | null): string {
  switch (type) {
    case Device.DeviceType.PHONE:
      return 'Smartphone';
    case Device.DeviceType.TABLET:
      return 'Tablet';
    case Device.DeviceType.DESKTOP:
      return 'Desktop / Web';
    case Device.DeviceType.TV:
      return 'TV';
    default:
      return Platform.OS === 'web' ? 'Web Browser' : 'Mobile';
  }
}

function formatSessionDate(iso: string, isEn: boolean): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(isEn ? 'en-US' : 'id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function summarizeUserAgent(ua: string): string {
  if (!ua || ua === 'Perangkat tidak dikenal') return 'Perangkat Mobile';
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad|ios/i.test(ua)) return 'iOS';
  if (/windows/i.test(ua)) return 'Windows';
  if (/mac os/i.test(ua)) return 'macOS';
  if (/expo|okhttp/i.test(ua)) return 'Aplikasi Mobile (Expo)';
  return ua.length > 36 ? `${ua.slice(0, 36)}...` : ua;
}

export default function SettingsScreen() {
  const t = useT();
  const palette = useThemePalette();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const heroAutoRotate = useSettingsStore((s) => s.heroAutoRotate);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setHeroAutoRotate = useSettingsStore((s) => s.setHeroAutoRotate);
  const logoutSession = useAuthStore((s) => s.logoutSession);

  const isEn = language === 'en';
  const isLight = theme === 'light';
  const rowBg = isLight ? '#FFFFFF' : '#121212';
  const borderCol = isLight ? '#E5E7EB' : '#262626';

  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const { data } = await apiGet<{ sessions: ActiveSession[] }>('/users/me/sessions');
      setSessions(data.sessions ?? []);
    } catch {
      setSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSessions();
      const timer = setInterval(() => {
        void loadSessions();
      }, 15_000);
      return () => clearInterval(timer);
    }, [loadSessions]),
  );

  const handleRevokeSession = (session: ActiveSession) => {
    Alert.alert(
      isEn ? 'Sign out session' : 'Keluarkan sesi',
      isEn
        ? 'This device will need to log in again.'
        : 'Perangkat ini akan diminta login ulang.',
      [
        { text: t.profile.cancel, style: 'cancel' },
        {
          text: isEn ? 'Remove' : 'Keluarkan',
          style: 'destructive',
          onPress: () => {
            void apiDelete(`/users/me/sessions/${session.id}`)
              .then(() => void loadSessions())
              .catch(() => {});
          },
        },
      ],
    );
  };

  const handleLogoutAll = () => {
    Alert.alert(
      isEn ? 'Sign out all devices' : 'Keluar dari semua perangkat',
      isEn
        ? 'All active login sessions including this device will be signed out.'
        : 'Seluruh sesi login aktif termasuk perangkat ini akan dikeluarkan.',
      [
        { text: t.profile.cancel, style: 'cancel' },
        {
          text: isEn ? 'Sign out all' : 'Keluar Semua',
          style: 'destructive',
          onPress: () => {
            void apiPost('/auth/logout-all')
              .catch(() => {})
              .finally(() => void logoutSession());
          },
        },
      ],
    );
  };

  const deviceDetails = useMemo(() => {
    const model =
      [Device.brand, Device.modelName].filter(Boolean).join(' ') ||
      Device.deviceName ||
      (Platform.OS === 'web' ? 'Browser Web' : 'Mobile Device');
    const os =
      [Device.osName ?? Platform.OS, Device.osVersion].filter(Boolean).join(' ') ||
      Platform.OS;
    const arch =
      Device.supportedCpuArchitectures?.join(', ') ||
      (Platform.OS === 'web' ? 'web' : '—');
    const buildId = Device.osBuildId || Device.osInternalBuildId || '—';
    const manufacturer = Device.manufacturer || Device.brand || '—';
    const type = getDeviceTypeLabel(Device.deviceType);

    return {
      model,
      modelId: Device.modelId || Device.modelName || '—',
      os,
      apiLevel:
        Platform.OS === 'android'
          ? String(Platform.Version)
          : String(Device.osVersion ?? '—'),
      arch,
      manufacturer,
      buildId,
      designName: Device.designName || Device.deviceName || '—',
      type,
      yearClass: Device.deviceYearClass ? String(Device.deviceYearClass) : '—',
    };
  }, []);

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
          {t.settings.title}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* 1. Tampilan & Kustomisasi */}
        <Text style={[styles.groupHeading, { color: palette.onSurfaceVariant }]}>
          {t.settings.appearance}
        </Text>

        <Pressable
          onPress={() => setLanguage(language === 'id' ? 'en' : 'id')}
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

        <Pressable
          onPress={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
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
          <Ionicons name="chevron-forward" size={18} color={palette.onSurfaceVariant} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/(app)/settings/personalization')}
          style={[
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
          ]}
        >
          <Ionicons name="options-outline" size={22} color="#E50914" />
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: palette.onSurface }]}>
              {isEn ? 'Taste Preferences' : 'Selera Tontonan'}
            </Text>
            <Text style={[styles.rowSub, { color: palette.onSurfaceVariant }]}>
              {isEn
                ? 'Manage, toggle, or reset home personalization'
                : 'Kelola, aktifkan, atau hapus personalisasi beranda'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.onSurfaceVariant} />
        </Pressable>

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
          <Switch
            value={heroAutoRotate}
            onValueChange={setHeroAutoRotate}
            trackColor={{ false: '#9CA3AF', true: '#E50914' }}
            thumbColor="#FFFFFF"
          />
        </View>

        {/* 2. Sesi Login Aktif (di atas Perangkat) */}
        <View style={styles.groupHeaderRow}>
          <Text style={[styles.groupHeadingInline, { color: palette.onSurfaceVariant }]}>
            {isEn ? 'Login Sessions' : 'Sesi Login'}
          </Text>
          {sessions.length > 1 ? (
            <Pressable onPress={handleLogoutAll} hitSlop={8}>
              <Text style={styles.logoutAllLink}>
                {isEn ? 'Sign out all' : 'Keluar semua'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {loadingSessions ? (
          <View
            style={[
              styles.row,
              { backgroundColor: rowBg, borderBottomColor: borderCol, justifyContent: 'center' },
            ]}
          >
            <ActivityIndicator size="small" color="#E50914" />
          </View>
        ) : sessions.length === 0 ? (
          <View
            style={[
              styles.row,
              { backgroundColor: rowBg, borderBottomColor: borderCol },
            ]}
          >
            <Ionicons name="shield-checkmark-outline" size={20} color="#22C55E" />
            <Text style={[styles.rowSub, { color: palette.onSurfaceVariant, flex: 1 }]}>
              {isEn ? 'Active on this device' : 'Aktif di perangkat ini'}
            </Text>
          </View>
        ) : (
          sessions.map((s) => (
            <View
              key={s.id}
              style={[
                styles.row,
                { backgroundColor: rowBg, borderBottomColor: borderCol },
              ]}
            >
              <Ionicons name="phone-portrait-outline" size={20} color={palette.onSurfaceVariant} />
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: palette.onSurface }]} numberOfLines={1}>
                  {summarizeUserAgent(s.userAgent)}
                </Text>
                <Text style={[styles.rowSub, { color: palette.onSurfaceVariant }]} numberOfLines={1}>
                  IP {s.ip} • {formatSessionDate(s.createdAt, isEn)}
                </Text>
              </View>
              <Pressable onPress={() => handleRevokeSession(s)} hitSlop={8}>
                <Text style={styles.revokeText}>{isEn ? 'End' : 'Keluar'}</Text>
              </Pressable>
            </View>
          ))
        )}

        {/* 3. Perangkat (menggantikan heading "Tentang") */}
        <Text style={[styles.groupHeading, { color: palette.onSurfaceVariant }]}>
          {isEn ? 'Device' : 'Perangkat'}
        </Text>

        <View
          style={[
            styles.deviceDetailBox,
            { backgroundColor: rowBg, borderColor: borderCol },
          ]}
        >
          <View style={styles.deviceIconCol}>
            <Ionicons name="phone-portrait-outline" size={26} color={palette.onSurface} />
          </View>
          <View style={styles.deviceTextCol}>
            <Text style={[styles.deviceHeading, { color: palette.onSurface }]}>
              {isEn ? 'Device Info' : 'Info Perangkat'}
            </Text>
            <Text style={[styles.deviceMonoLine, { color: palette.onSurfaceVariant }]}>
              {`Versi: ${APP_INFO.version} (${APP_INFO.buildNumber})\nOS: ${deviceDetails.os}, API: ${deviceDetails.apiLevel}, ${deviceDetails.arch}\nModel: ${deviceDetails.model}\nModel ID: ${deviceDetails.modelId}\nManufaktur: ${deviceDetails.manufacturer}\nTipe: ${deviceDetails.type} • Year Class: ${deviceDetails.yearClass}\nDesign: ${deviceDetails.designName}\nBuild ID:\n${deviceDetails.buildId}`}
            </Text>
          </View>
        </View>

        {/* 4. Keamanan & Akun (PALING BAWAH) */}
        <Text style={[styles.groupHeading, { color: palette.onSurfaceVariant }]}>
          {t.settings.account}
        </Text>

        <Pressable
          onPress={() => router.push('/settings/change-password')}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
            pressed && styles.rowPressed,
          ]}
        >
          <Ionicons name="lock-closed-outline" size={22} color={palette.onSurfaceVariant} />
          <Text style={[styles.rowTitleFlex, { color: palette.onSurface }]}>
            {t.settings.changePassword}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={palette.onSurfaceVariant} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/settings/change-email')}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
            pressed && styles.rowPressed,
          ]}
        >
          <Ionicons name="mail-outline" size={22} color={palette.onSurfaceVariant} />
          <Text style={[styles.rowTitleFlex, { color: palette.onSurface }]}>
            {t.settings.changeEmail}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={palette.onSurfaceVariant} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/(app)/settings/about' as never)}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
            pressed && styles.rowPressed,
          ]}
        >
          <Ionicons
            name="information-circle-outline"
            size={22}
            color={palette.onSurfaceVariant}
          />
          <Text style={[styles.rowTitleFlex, { color: palette.onSurface }]}>
            {isEn ? 'App Information' : 'Informasi Aplikasi'}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={palette.onSurfaceVariant} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/settings/delete-account')}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: rowBg, borderBottomColor: borderCol },
            pressed && styles.rowPressed,
          ]}
        >
          <Ionicons name="trash-outline" size={22} color="#E50914" />
          <Text style={[styles.rowTitleFlex, { color: '#E50914' }]}>
            {t.settings.deleteAccount}
          </Text>
          <Ionicons name="chevron-forward" size={18} color="#E50914" />
        </Pressable>
      </ScrollView>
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
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 8,
  },
  groupHeadingInline: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  logoutAllLink: {
    fontSize: 12,
    fontWeight: '600',
    color: '#E50914',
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
  rowTitle: { fontSize: 15.5, fontWeight: '500' },
  rowTitleFlex: { flex: 1, fontSize: 15.5, fontWeight: '500' },
  rowSub: { fontSize: 12.5 },
  rowAction: { fontSize: 13, fontWeight: '700' },
  revokeText: { fontSize: 12.5, fontWeight: '700', color: '#E50914' },
  deviceDetailBox: {
    marginHorizontal: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  deviceIconCol: { paddingTop: 28 },
  deviceTextCol: { flex: 1, gap: 8 },
  deviceHeading: { fontSize: 16, fontWeight: '700' },
  deviceMonoLine: { fontSize: 13, lineHeight: 21 },
});
