import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { APP_INFO } from '@/lib/information';
import { apiGet, getStoredAccessToken } from '@/services/api';

export type RemoteUpdateMode = 'none' | 'optional' | 'pause';

export interface RemoteAppConfig {
  appSlug: string;
  appName: string;
  tagline: string;
  latestVersion: string;
  minVersion: string;
  buildNumber: string;
  fileSize: string;
  downloadUrl: string;
  releaseNotes: string;
  updateMode: RemoteUpdateMode;
  updateTitle: string;
  updateMessage: string;
}

interface AppStatusResponse {
  app: RemoteAppConfig;
  accountStatus?: {
    isBanned: boolean;
    bannedReason: string | null;
    accessStatus?: string | null;
    durationText?: string | null;
    expiresAt?: string | null;
  } | null;
  versionBlocked?: {
    blocked: boolean;
    version: string;
    message: string;
  } | null;
}

const APP_SLUG = 'fx-movie-apk';

export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[^0-9]+/).filter(Boolean).map((n) => Number(n) || 0);
  const pb = b.split(/[^0-9]+/).filter(Boolean).map((n) => Number(n) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return 0;
}

interface AppControlState {
  isChecking: boolean;
  config: RemoteAppConfig | null;
  dismissedOptionalVersion: string | null;

  isBanned: boolean;
  bannedReason: string | null;
  accessStatus: string | null;
  accessDurationText: string | null;
  accessExpiresAt: string | null;
  versionBlocked: { blocked: boolean; version: string; message: string } | null;

  checkAppStatus: () => Promise<void>;
  dismissOptionalUpdate: () => void;
  setBanned: (
    isBanned: boolean,
    reason?: string | null,
    meta?: { status?: string | null; durationText?: string | null; expiresAt?: string | null },
  ) => void;
  clearBanState: () => void;
}

export const useAppControlStore = create<AppControlState>((set, get) => ({
  isChecking: false,
  config: null,
  dismissedOptionalVersion: null,

  isBanned: false,
  bannedReason: null,
  accessStatus: null,
  accessDurationText: null,
  accessExpiresAt: null,
  versionBlocked: null,

  checkAppStatus: async () => {
    if (get().isChecking) return;
    set({ isChecking: true });

    try {
      const token = await getStoredAccessToken();
      const deviceModel =
        [Device.brand, Device.modelName].filter(Boolean).join(' ') ||
        Device.deviceName ||
        (Platform.OS === 'web' ? 'Web Browser' : 'Mobile');
      const osVersion = [Device.osName ?? Platform.OS, Device.osVersion].filter(Boolean).join(' ');
      const params = new URLSearchParams({
        version: APP_INFO.version,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        build: APP_INFO.buildNumber,
        device: deviceModel,
        os: osVersion,
      });
      const { data } = await apiGet<AppStatusResponse>(`/apps/${APP_SLUG}?${params.toString()}`, {
        auth: Boolean(token),
      });

      const updates: Partial<AppControlState> = {
        config: data.app,
        versionBlocked: data.versionBlocked?.blocked ? data.versionBlocked : null,
      };

      if (data.accountStatus) {
        if (data.accountStatus.isBanned) {
          updates.isBanned = true;
          updates.bannedReason = data.accountStatus.bannedReason ?? null;
          updates.accessStatus = data.accountStatus.accessStatus ?? 'Dilarang akses';
          updates.accessDurationText = data.accountStatus.durationText ?? null;
          updates.accessExpiresAt = data.accountStatus.expiresAt ?? null;
        } else if (get().isBanned) {
          updates.isBanned = false;
          updates.bannedReason = null;
          updates.accessStatus = null;
          updates.accessDurationText = null;
          updates.accessExpiresAt = null;
        }
      }

      set(updates);
    } catch {
      // Saat offline / server belum siap, jangan memblokir app secara salah
    } finally {
      set({ isChecking: false });
    }
  },

  dismissOptionalUpdate: () => {
    const version = get().config?.latestVersion ?? APP_INFO.version;
    set({ dismissedOptionalVersion: version });
  },

  setBanned: (isBanned, reason = null, meta) => {
    set({
      isBanned,
      bannedReason: reason ? reason.trim() : null,
      accessStatus: meta?.status ?? (isBanned ? 'Dilarang akses' : null),
      accessDurationText: meta?.durationText ?? null,
      accessExpiresAt: meta?.expiresAt ?? null,
    });
  },

  clearBanState: () => {
    set({
      isBanned: false,
      bannedReason: null,
      accessStatus: null,
      accessDurationText: null,
      accessExpiresAt: null,
    });
  },
}));

export function getUpdateUiState(
  config: RemoteAppConfig | null,
  dismissedOptionalVersion: string | null,
): {
  isPauseBlocked: boolean;
  showOptionalModal: boolean;
} {
  if (!config) {
    return { isPauseBlocked: false, showOptionalModal: false };
  }

  const hasNewerVersion =
    Boolean(config.latestVersion) &&
    compareVersions(APP_INFO.version, config.latestVersion) < 0;

  const belowMinVersion =
    Boolean(config.minVersion) &&
    compareVersions(APP_INFO.version, config.minVersion) < 0;

  // Jangan tampilkan blokir atau popup update bila versi aplikasi sudah >= latestVersion
  if (!hasNewerVersion && !belowMinVersion) {
    return { isPauseBlocked: false, showOptionalModal: false };
  }

  const isPauseBlocked = belowMinVersion || (config.updateMode === 'pause' && hasNewerVersion);
  if (isPauseBlocked) {
    return { isPauseBlocked: true, showOptionalModal: false };
  }

  const showOptionalModal =
    (config.updateMode === 'optional' || hasNewerVersion) &&
    config.updateMode !== 'none' &&
    dismissedOptionalVersion !== config.latestVersion;

  return { isPauseBlocked: false, showOptionalModal };
}
