import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { getApiBaseUrl } from '@/lib/http';
import { getStoredAccessToken } from '@/services/api';
import type { MediaRatingValue } from '@/services/fxStream';
import type { VidlinkPlayerEventData, VidlinkProgressMap } from '@/types';

type ShouldStartLoadRequest = Parameters<
  NonNullable<React.ComponentProps<typeof WebView>['onShouldStartLoadWithRequest']>
>[0];

export interface VidlinkPlayerProps {
  url: string;
  streamOrigin?: string;
  title?: string;
  startAt?: number;
  initialProgressJson?: string;
  onMediaData?: (data: VidlinkProgressMap) => void;
  onPlayerEvent?: (event: VidlinkPlayerEventData) => void;
  onUserInteraction?: () => void;
  onRequestExit?: () => void;
  onRatingChange?: (rating: MediaRatingValue) => void;
  onBrightnessChange?: (value: number) => void;
  onNextEpisode?: (nextSeason: number, nextEpisode: number) => void;
  onEpisodeUrlChange?: (season?: number, episode?: number) => void;
  onContentNotFound?: () => void;
}

const BLOCKED_SCHEMES = [
  'intent:',
  'market:',
  'shopee:',
  'shopeeid:',
  'tokopedia:',
  'lazada:',
  'gojek:',
  'grab:',
  'bukalapak:',
  'blibli:',
  'tel:',
  'sms:',
  'mailto:',
  'whatsapp:',
];

export function VidlinkPlayer({
  url,
  streamOrigin,
  onPlayerEvent,
  onRequestExit,
  onRatingChange,
  onBrightnessChange,
  onNextEpisode,
  onContentNotFound,
}: VidlinkPlayerProps) {
  const webViewRef = useRef<React.ComponentRef<typeof WebView>>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [hasError, setHasError] = useState(false);

  const allowedHost = useMemo(() => {
    try {
      return new URL(streamOrigin || url).hostname.toLowerCase();
    } catch {
      return '';
    }
  }, [streamOrigin, url]);

  const sendAuthToEmbed = async () => {
    try {
      const token = await getStoredAccessToken();
      const apiBase = getApiBaseUrl();
      if (!token || !apiBase || !webViewRef.current) return;
      const payload = JSON.stringify({
        type: 'PLAYER_COMMAND',
        action: 'setAuth',
        apiBase,
        token,
      });
      webViewRef.current.injectJavaScript(
        `window.postMessage(${payload}, '*'); true;`,
      );
    } catch {
      // Rating tetap tersinkron lewat callback onRatingChange
    }
  };

  const isNavigationAllowed = (req: ShouldStartLoadRequest): boolean => {
    const rawUrl = (req.url ?? '').trim();
    if (!rawUrl) return false;
    const lower = rawUrl.toLowerCase();
    if (BLOCKED_SCHEMES.some((s) => lower.startsWith(s))) return false;
    if (lower === 'about:blank' || lower.startsWith('data:') || lower.startsWith('blob:')) {
      return true;
    }
    if (!lower.startsWith('http://') && !lower.startsWith('https://')) return false;

    if (req.isTopFrame !== false && allowedHost) {
      try {
        const host = new URL(rawUrl).hostname.toLowerCase();
        if (host !== allowedHost && !host.endsWith(`.${allowedHost}`)) {
          // Izinkan trailer YouTube bila dibuka via player screen
          if (
            host.includes('youtube.com') ||
            host.includes('youtube-nocookie.com') ||
            host.includes('youtu.be')
          ) {
            return true;
          }
          return false;
        }
      } catch {
        return false;
      }
    }
    return true;
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const raw = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        data?: Record<string, unknown>;
      };
      if (raw?.type !== 'PLAYER_EVENT' || !raw.data) return;

      const evName = String(raw.data.event || '');
      if (evName === 'back') {
        onRequestExit?.();
        return;
      }
      if (evName === 'rating') {
        const r = raw.data.rating;
        const normalized: MediaRatingValue =
          r === 'dislike' || r === 'like' || r === 'love' ? r : null;
        onRatingChange?.(normalized);
        return;
      }
      if (evName === 'brightness') {
        const val = Number(raw.data.value);
        if (Number.isFinite(val)) {
          onBrightnessChange?.(Math.max(0.05, Math.min(1, val)));
        }
        return;
      }
      if (evName === 'nextepisode') {
        const ns = Number(raw.data.nextSeason);
        const ne = Number(raw.data.nextEpisode);
        if (Number.isFinite(ns) && ns >= 1 && Number.isFinite(ne) && ne >= 1) {
          onNextEpisode?.(Math.floor(ns), Math.floor(ne));
        }
        return;
      }
      if (evName === 'error') {
        const msg = String(raw.data.message || '').toLowerCase();
        if (msg.includes('no mpd') || msg.includes('not found') || msg.includes('404')) {
          onContentNotFound?.();
        }
        return;
      }
      if (
        evName === 'play' ||
        evName === 'pause' ||
        evName === 'seeked' ||
        evName === 'ended' ||
        evName === 'timeupdate'
      ) {
        onPlayerEvent?.({
          event: evName,
          currentTime: typeof raw.data.currentTime === 'number' ? raw.data.currentTime : 0,
          duration: typeof raw.data.duration === 'number' ? raw.data.duration : 0,
          mtmdbId: typeof raw.data.mtmdbId === 'number' ? raw.data.mtmdbId : undefined,
          mediaType: raw.data.mediaType === 'tv' ? 'tv' : 'movie',
          season: typeof raw.data.season === 'number' ? raw.data.season : undefined,
          episode: typeof raw.data.episode === 'number' ? raw.data.episode : undefined,
        });
      }
    } catch {
      // Abaikan pesan yang tidak valid
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        key={`${url}:${reloadKey}`}
        ref={webViewRef}
        source={{ uri: url }}
        style={styles.webview}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        onOpenWindow={() => {}}
        onShouldStartLoadWithRequest={isNavigationAllowed}
        onLoadEnd={() => {
          setHasError(false);
          void sendAuthToEmbed();
        }}
        onError={() => setHasError(true)}
        onMessage={handleMessage}
        originWhitelist={['https://*', 'http://*']}
      />

      {hasError ? (
        <View style={styles.overlay}>
          <Text style={[Typography.titleMd, styles.errorTitle]}>
            Gagal memuat pemutar
          </Text>
          <Text style={[Typography.bodySm, styles.statusText]}>
            Pastikan koneksi internet stabil lalu coba muat ulang.
          </Text>
          <Pressable
            onPress={() => {
              setHasError(false);
              setReloadKey((k) => k + 1);
            }}
            style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.75 }]}
          >
            <Text style={styles.retryBtnText}>Muat Ulang</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000000',
  },
  overlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.gutterSm,
    padding: Spacing.gutterLg,
  },
  statusText: {
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  errorTitle: {
    color: '#FFFFFF',
  },
  retryBtn: {
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 6,
    backgroundColor: '#E50914',
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
