import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { DarkColors, LightColors, type ThemeMode } from '@/constants/theme';
import { translations, type AppLanguage } from '@/i18n/translations';

const SETTINGS_KEY = '@fxmovie/settings';

interface SettingsState {
  isHydrated: boolean;
  language: AppLanguage;
  theme: ThemeMode;
  liquidGlassEnabled: boolean;
  heroAutoRotate: boolean;

  hydrateSettings: () => Promise<void>;
  setLanguage: (language: AppLanguage) => void;
  setTheme: (theme: ThemeMode) => void;
  setLiquidGlassEnabled: (enabled: boolean) => void;
  setHeroAutoRotate: (enabled: boolean) => void;
}

function persistSettings(state: {
  language: AppLanguage;
  theme: ThemeMode;
  liquidGlassEnabled: boolean;
  heroAutoRotate: boolean;
}) {
  void AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(state)).catch(() => {});
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  isHydrated: false,
  language: 'id',
  theme: 'dark',
  liquidGlassEnabled: true,
  heroAutoRotate: true,

  hydrateSettings: async () => {
    try {
      const raw = await AsyncStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{
          language: AppLanguage;
          theme: ThemeMode;
          liquidGlassEnabled: boolean;
          heroAutoRotate: boolean;
        }>;
        set({
          language: parsed.language === 'en' ? 'en' : 'id',
          theme: parsed.theme === 'light' ? 'light' : 'dark',
          liquidGlassEnabled:
            typeof parsed.liquidGlassEnabled === 'boolean'
              ? parsed.liquidGlassEnabled
              : true,
          heroAutoRotate:
            typeof parsed.heroAutoRotate === 'boolean'
              ? parsed.heroAutoRotate
              : true,
          isHydrated: true,
        });
        return;
      }
    } catch {
      // Abaikan error storage
    }
    set({ isHydrated: true });
  },

  setLanguage: (language) => {
    set({ language });
    const s = get();
    persistSettings({
      language,
      theme: s.theme,
      liquidGlassEnabled: s.liquidGlassEnabled,
      heroAutoRotate: s.heroAutoRotate,
    });
  },

  setTheme: (theme) => {
    set({ theme });
    const s = get();
    persistSettings({
      language: s.language,
      theme,
      liquidGlassEnabled: s.liquidGlassEnabled,
      heroAutoRotate: s.heroAutoRotate,
    });
  },

  setLiquidGlassEnabled: (liquidGlassEnabled) => {
    set({ liquidGlassEnabled });
    const s = get();
    persistSettings({
      language: s.language,
      theme: s.theme,
      liquidGlassEnabled,
      heroAutoRotate: s.heroAutoRotate,
    });
  },

  setHeroAutoRotate: (heroAutoRotate) => {
    set({ heroAutoRotate });
    const s = get();
    persistSettings({
      language: s.language,
      theme: s.theme,
      liquidGlassEnabled: s.liquidGlassEnabled,
      heroAutoRotate,
    });
  },
}));

export function useT() {
  const language = useSettingsStore((s) => s.language);
  return translations[language];
}

export function useThemePalette() {
  const theme = useSettingsStore((s) => s.theme);
  return theme === 'light' ? LightColors : DarkColors;
}
