import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BannedAccountScreen } from '@/components/system/BannedAccountScreen';
import { OptionalUpdateModal } from '@/components/system/OptionalUpdateModal';
import { UpdatePauseScreen } from '@/components/system/UpdatePauseScreen';
import { BrandFMark } from '@/components/ui/BrandFMark';
import {
  getUpdateUiState,
  useAppControlStore,
} from '@/store/appControlStore';
import { useAuthStore } from '@/store/authStore';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useThemePalette } from '@/store/settingsStore';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const userEmail = useAuthStore((state) => state.user.email);
  const logoutSession = useAuthStore((state) => state.logoutSession);
  const hydrateAuth = useAuthStore((state) => state.hydrateAuth);
  const hydrateMedia = useMediaStore((state) => state.hydrateMedia);
  const loadCatalog = useMediaStore((state) => state.loadCatalog);
  const syncFromServer = useMediaStore((state) => state.syncFromServer);
  const hydrateSettings = useSettingsStore((state) => state.hydrateSettings);
  const syncSettingsFromServer = useSettingsStore((state) => state.syncSettingsFromServer);
  const isSettingsHydrated = useSettingsStore((state) => state.isHydrated);
  const language = useSettingsStore((state) => state.language);
  const theme = useSettingsStore((state) => state.theme);
  const palette = useThemePalette();

  const remoteConfig = useAppControlStore((s) => s.config);
  const isCheckingApp = useAppControlStore((s) => s.isChecking);
  const dismissedOptionalVersion = useAppControlStore((s) => s.dismissedOptionalVersion);
  const isBanned = useAppControlStore((s) => s.isBanned);
  const bannedReason = useAppControlStore((s) => s.bannedReason);
  const accessStatus = useAppControlStore((s) => s.accessStatus);
  const accessDurationText = useAppControlStore((s) => s.accessDurationText);
  const accessExpiresAt = useAppControlStore((s) => s.accessExpiresAt);
  const versionBlocked = useAppControlStore((s) => s.versionBlocked);
  const checkAppStatus = useAppControlStore((s) => s.checkAppStatus);
  const dismissOptionalUpdate = useAppControlStore((s) => s.dismissOptionalUpdate);

  const { isPauseBlocked, showOptionalModal } = getUpdateUiState(
    remoteConfig,
    dismissedOptionalVersion,
  );

  useEffect(() => {
    void hydrateSettings();
    void hydrateAuth();
    void hydrateMedia();
    void checkAppStatus();
    if (Platform.OS !== 'web') {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    }
  }, [hydrateSettings, hydrateAuth, hydrateMedia, checkAppStatus]);

  // Cek ulang status Update Pause / Banned saat app kembali ke foreground & berkala tiap 60 detik
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void checkAppStatus();
      }
    });
    const timer = setInterval(() => {
      void checkAppStatus();
    }, 15_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [checkAppStatus]);

  useEffect(() => {
    if (isAuthenticated && isSettingsHydrated) {
      void loadCatalog(true);
      void syncFromServer();
      void syncSettingsFromServer();
    }
  }, [isAuthenticated, isSettingsHydrated, language, loadCatalog, syncFromServer, syncSettingsFromServer]);

  useEffect(() => {
    if (isAuthHydrated && isSettingsHydrated) {
      void SplashScreen.hideAsync();
    }
  }, [isAuthHydrated, isSettingsHydrated]);

  if (!isAuthHydrated || !isSettingsHydrated) {
    return (
      <View style={styles.bootSplash}>
        <BrandFMark size={64} />
        <ActivityIndicator size="small" color="#E50914" style={{ marginTop: 28 }} />
      </View>
    );
  }

  // 1. Prioritas tertinggi: Update Pause / Versi diblokir / Versi di bawah minimum
  if ((isPauseBlocked || versionBlocked?.blocked) && remoteConfig) {
    const pauseConfig = versionBlocked?.blocked
      ? {
          ...remoteConfig,
          updateTitle: `Versi ${versionBlocked.version} dinonaktifkan`,
          updateMessage: versionBlocked.message,
        }
      : remoteConfig;
    return (
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#07070A' }}>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <UpdatePauseScreen
            config={pauseConfig}
            isChecking={isCheckingApp}
            onRetry={() => void checkAppStatus()}
          />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  // 2. Akun dibanned dari Admin Panel
  if (isBanned) {
    return (
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#07070A' }}>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <BannedAccountScreen
            email={userEmail || undefined}
            reason={bannedReason}
            statusLabel={accessStatus}
            durationText={accessDurationText}
            expiresAt={accessExpiresAt}
            isChecking={isCheckingApp}
            onRetry={() => void checkAppStatus()}
            onLogout={() => void logoutSession()}
          />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.surfaceDim }}>
      <SafeAreaProvider>
        <StatusBar style={theme === 'light' ? 'dark' : 'light'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: palette.surfaceDim },
          }}
        >
          <Stack.Protected guard={!isAuthenticated}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>

          <Stack.Protected guard={isAuthenticated}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
        </Stack>

        {showOptionalModal && remoteConfig ? (
          <OptionalUpdateModal
            visible
            config={remoteConfig}
            onDismiss={dismissOptionalUpdate}
          />
        ) : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  bootSplash: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
