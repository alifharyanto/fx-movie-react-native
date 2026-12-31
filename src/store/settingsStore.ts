import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { DarkColors, LightColors, type ThemeMode } from '@/constants/theme';
import { translations, type AppLanguage } from '@/i18n/translations';
import { apiGet, apiPut, getStoredAccessToken } from '@/services/api';

const SETTINGS_KEY = '@fxmovie/settings';

interface SettingsState {
  isHydrated: boolean;
  language: AppLanguage;
  theme: ThemeMode;
  liquidGlassEnabled: boolean;
  heroAutoRotate: boolean;

  hydrateSettings: () => Promise<void>;
  syncSettingsFromServer: () => Promise<void>;
  setLanguage: (language: AppLanguage) => void;
  setTheme: (theme: ThemeMode) => void;
  setLiquidGlassEnabled: (enabled: boolean) => void;
  setHeroAutoRotate: (enabled: boolean) => void;
}

function pushSettingsToServer(patch: {
  language?: AppLanguage;
  theme?: ThemeMode;
  heroAutoRotate?: boolean;
}) {
  void getStoredAccessToken().then((token) => {
    if (!token) return;
    void apiPut('/movies/me/settings', patch).catch(() => {});
  });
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
  liquidGlassEnabled: false,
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
              : false,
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

  syncSettingsFromServer: async () => {
    try {
      const { data } = await apiGet<{
        settings: {
          language: AppLanguage;
          theme: ThemeMode;
          heroAutoRotate: boolean;
        };
      }>('/movies/me/settings');
      if (data.settings) {
        const s = get();
        const next = {
          language: data.settings.language === 'en' ? 'en' as const : 'id' as const,
          theme: data.settings.theme === 'light' ? 'light' as const : 'dark' as const,
          liquidGlassEnabled: s.liquidGlassEnabled,
          heroAutoRotate: Boolean(data.settings.heroAutoRotate),
        };
        set(next);
        persistSettings(next);
      }
    } catch {
      // Tetap gunakan cache lokal saat offline
    }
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
    pushSettingsToServer({ language });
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
    pushSettingsToServer({ theme });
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
    pushSettingsToServer({ heroAutoRotate });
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
