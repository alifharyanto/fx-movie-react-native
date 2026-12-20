import { Platform } from 'react-native';

export type ThemeMode = 'dark' | 'light';

/**
 * Palet LAYAR dengan estetika Liquid Glass gelap (default ala Netflix) & mode terang opsional.
 */
export const DarkColors = {
  primary: '#FFFFFF',
  onPrimary: '#0B0B0E',
  primaryContainer: '#E4E4E9',
  onPrimaryContainer: '#0B0B0E',

  secondary: '#22222B',
  onSecondary: '#F4F4F6',
  secondaryContainer: '#2C2C36',
  onSecondaryContainer: '#F4F4F6',

  accent: '#E50914',
  onAccent: '#FFFFFF',
  accentMuted: 'rgba(229, 9, 20, 0.16)',

  surface: '#07070A',
  surfaceDim: '#000000',
  surfaceBright: '#2A2A34',
  surfaceContainerLowest: '#050507',
  surfaceContainerLow: 'rgba(18, 18, 24, 0.95)', //pill navbar bottom android
  surfaceContainer: 'rgba(24, 24, 32, 0.74)',
  surfaceContainerHigh: 'rgba(38, 38, 48, 0.80)',
  surfaceContainerHighest: 'rgba(52, 52, 64, 0.86)',

  onSurface: '#F5F5F7',
  onSurfaceVariant: '#A1A6AF',
  outline: '#6E727B',
  outlineVariant: 'rgba(255, 255, 255, 0.12)',

  error: '#EF4444',
  onError: '#FFFFFF',
  warning: '#F59E0B',
  onWarning: '#0B0B0E',
  success: '#22C55E',
  onSuccess: '#0B0B0E',
  scrim: '#000000',

  glassTint: 'rgba(255, 255, 255, 0.08)',
  glassBorder: 'rgba(255, 255, 255, 0.16)',
  scrimSoft: 'rgba(0, 0, 0, 0.50)',
  scrimHeavy: 'rgba(0, 0, 0, 0.86)',
  surfaceGlass: 'rgba(22, 22, 30, 0.72)',
  surfaceLowestGlass: 'rgba(0, 0, 0, 0.65)',
  surfaceHighGlass: 'rgba(38, 38, 48, 0.78)',
  navBarBg: 'rgba(16, 16, 22, 0.62)',
} as const;

export const LightColors = {
  ...DarkColors,
  primary: '#0B0B0E',
  onPrimary: '#FFFFFF',
  primaryContainer: '#262630',
  onPrimaryContainer: '#FFFFFF',
  secondary: '#E5E7EB',
  onSecondary: '#0B0B0E',
  secondaryContainer: '#D1D5DB',
  onSecondaryContainer: '#0B0B0E',
  surface: '#F4F4F7',
  surfaceDim: '#E9EAEF',
  surfaceBright: '#FFFFFF',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: 'rgba(255, 255, 255, 0.82)',
  surfaceContainer: 'rgba(255, 255, 255, 0.72)',
  surfaceContainerHigh: 'rgba(235, 236, 242, 0.86)',
  surfaceContainerHighest: 'rgba(220, 222, 230, 0.90)',
  onSurface: '#0E0E12',
  onSurfaceVariant: '#4B5563',
  outline: '#6B7280',
  outlineVariant: 'rgba(0, 0, 0, 0.10)',
  glassTint: 'rgba(255, 255, 255, 0.55)',
  glassBorder: 'rgba(0, 0, 0, 0.10)',
  surfaceGlass: 'rgba(255, 255, 255, 0.72)',
  surfaceLowestGlass: 'rgba(255, 255, 255, 0.80)',
  surfaceHighGlass: 'rgba(240, 240, 245, 0.85)',
  navBarBg: 'rgba(255, 255, 255, 0.75)',
} as const;

// Default export dipakai komponen statis; untuk theme dinamis gunakan useThemePalette()
export const Colors = DarkColors;

export function getThemeColors(mode: ThemeMode) {
  return mode === 'light' ? LightColors : DarkColors;
}

export const Spacing = {
  gutterXs: 4,
  gutterSm: 8,
  gutterMd: 12,
  gutterLg: 16,
  gutterXl: 24,
  section: 28,
  pageMargin: 16,
} as const;

export const Radii = {
  sm: 4,
  default: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

/**
 * Font default ala sistem Netflix: clean geometric sans-serif di seluruh layar.
 */
const SANS_SYSTEM = Platform.select({
  ios: 'System',
  android: 'Roboto',
  web: '"Netflix Sans", "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif',
  default: 'sans-serif',
});

export const FontFamilies = {
  display: SANS_SYSTEM,
  displayItalic: SANS_SYSTEM,
  interRegular: Platform.select({
    ios: 'System',
    android: 'Roboto',
    web: '"Helvetica Neue", Inter, system-ui, sans-serif',
    default: 'sans-serif',
  }),
  interMedium: Platform.select({
    ios: 'System',
    android: 'Roboto',
    web: '"Helvetica Neue", Inter, system-ui, sans-serif',
    default: 'sans-serif',
  }),
  interSemiBold: Platform.select({
    ios: 'System',
    android: 'Roboto',
    web: '"Helvetica Neue", Inter, system-ui, sans-serif',
    default: 'sans-serif',
  }),
  interBold: Platform.select({
    ios: 'System',
    android: 'Roboto',
    web: '"Helvetica Neue", Inter, system-ui, sans-serif',
    default: 'sans-serif',
  }),
} as const;

export const Typography = {
  displayLgMobile: {
    fontFamily: FontFamilies.display,
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -0.5,
    fontWeight: '800' as const,
  },
  displayMdMobile: {
    fontFamily: FontFamilies.display,
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.35,
    fontWeight: '700' as const,
  },
  headlineLg: {
    fontFamily: FontFamilies.interBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
    fontWeight: '700' as const,
  },
  headlineMd: {
    fontFamily: FontFamilies.interSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
    fontWeight: '700' as const,
  },
  titleMd: {
    fontFamily: FontFamilies.interSemiBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.1,
    fontWeight: '600' as const,
  },
  bodyMd: {
    fontFamily: FontFamilies.interRegular,
    fontSize: 14,
    lineHeight: 21,
    letterSpacing: 0,
    fontWeight: '400' as const,
  },
  bodySm: {
    fontFamily: FontFamilies.interRegular,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0.05,
    fontWeight: '400' as const,
  },
  labelLg: {
    fontFamily: FontFamilies.interSemiBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.1,
    fontWeight: '600' as const,
  },
  labelMd: {
    fontFamily: FontFamilies.interMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    fontWeight: '500' as const,
  },
  labelSm: {
    fontFamily: FontFamilies.interMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
    fontWeight: '500' as const,
  },
} as const;

export const Layout = {
  minTouchTarget: 44,
  tabBarHeight: 62,
  maxWebWidth: 430,
} as const;
