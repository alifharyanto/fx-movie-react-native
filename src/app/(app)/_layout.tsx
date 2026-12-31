import { Stack } from 'expo-router';
import React from 'react';
import { useThemePalette } from '@/store/settingsStore';

export default function AppLayout() {
  const palette = useThemePalette();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.surface },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="onboarding"
        options={{ animation: 'fade', contentStyle: { backgroundColor: '#000000' } }}
      />
      <Stack.Screen
        name="detail/[type]/[id]"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="downloads"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="settings/index"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="settings/customize"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="settings/personalization"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="settings/change-password"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="settings/change-email"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="settings/delete-account"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="settings/about"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="player/[type]/[id]"
        options={{
          animation: 'fade',
          orientation: 'landscape',
          contentStyle: { backgroundColor: '#000000' },
        }}
      />
    </Stack>
  );
}
