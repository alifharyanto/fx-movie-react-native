import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { useAuthStore } from '@/store/authStore';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useThemePalette } from '@/store/settingsStore';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const hydrateAuth = useAuthStore((state) => state.hydrateAuth);
  const hydrateMedia = useMediaStore((state) => state.hydrateMedia);
  const loadCatalog = useMediaStore((state) => state.loadCatalog);
  const hydrateSettings = useSettingsStore((state) => state.hydrateSettings);
  const isSettingsHydrated = useSettingsStore((state) => state.isHydrated);
  const language = useSettingsStore((state) => state.language);
  const theme = useSettingsStore((state) => state.theme);
  const palette = useThemePalette();

  useEffect(() => {
    void hydrateSettings();
    void hydrateAuth();
    void hydrateMedia();
    if (Platform.OS !== 'web') {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    }
  }, [hydrateSettings, hydrateAuth, hydrateMedia]);

  useEffect(() => {
    if (isAuthenticated && isSettingsHydrated) {
      void loadCatalog(true);
    }
  }, [isAuthenticated, isSettingsHydrated, language, loadCatalog]);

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
