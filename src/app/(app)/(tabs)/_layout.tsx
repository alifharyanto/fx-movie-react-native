import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useT, useThemePalette } from '@/store/settingsStore';

type CustomTabBarProps = NonNullable<
  Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0]
>;

function PillTabBar({ state, emitter, navigateToTab, insets }: CustomTabBarProps) {
  const t = useT();
  const palette = useThemePalette();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // Sembunyikan Pill Bottom Bar saat keyboard terbuka (mis. saat mengetik di Pencarian)
  // agar navigasi tidak ikut terangkat ke atas keyboard!
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (keyboardOpen) return null;

  const bottomOffset = Math.max(insets.bottom, Platform.OS === 'web' ? 16 : 12);

  const tabMeta: Record<
    string,
    {
      label: string;
      activeIcon: keyof typeof Ionicons.glyphMap;
      inactiveIcon: keyof typeof Ionicons.glyphMap;
    }
  > = {
    index: {
      label: t.tabs.home,
      activeIcon: 'home',
      inactiveIcon: 'home-outline',
    },
    search: {
      label: t.tabs.search,
      activeIcon: 'search',
      inactiveIcon: 'search-outline',
    },
    profile: {
      label: t.tabs.profile,
      activeIcon: 'person',
      inactiveIcon: 'person-outline',
    },
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.floatingWrapper, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.pillContainer,
          {
            backgroundColor: palette.surfaceContainerLow,
            borderColor: palette.outlineVariant,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = tabMeta[route.name] ?? {
            label: route.name,
            activeIcon: 'ellipse',
            inactiveIcon: 'ellipse-outline',
          };

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              hitSlop={4}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={meta.label}
              style={({ pressed }) => [
                styles.pillItem,
                isFocused && { backgroundColor: palette.primary },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={isFocused ? meta.activeIcon : meta.inactiveIcon}
                size={18}
                color={isFocused ? palette.onPrimary : palette.onSurfaceVariant}
              />
              <Text
                style={[
                  Typography.labelSm,
                  {
                    color: isFocused ? palette.onPrimary : palette.onSurfaceVariant,
                    fontWeight: isFocused ? '700' : '500',
                  },
                ]}
                numberOfLines={1}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PillTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
      <Tabs.Screen name="search" options={{ title: 'Pencarian' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  floatingWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.pageMargin,
    zIndex: 50,
  },
  pillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 16,
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Radii.full,
  },
  pressed: {
    opacity: 0.8,
  },
});
