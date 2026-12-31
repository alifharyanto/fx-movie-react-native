import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  WebView,
  type WebViewMessageEvent,
} from 'react-native-webview';

type ShouldStartLoadRequest = Parameters<
  NonNullable<React.ComponentProps<typeof WebView>['onShouldStartLoadWithRequest']>
>[0];
type WebViewErrorEvent = Parameters<
  NonNullable<React.ComponentProps<typeof WebView>['onError']>
>[0];
import { Colors, Spacing, Typography } from '@/constants/theme';
import {
  VIDLINK_ORIGIN,
  VIDLINK_STORAGE_KEY,
  parseVidlinkPayload,
} from '@/services/vidlink';
import type { VidlinkPlayerEventData, VidlinkProgressMap } from '@/types';

export interface VidlinkPlayerProps {
  url: string;
  title?: string;
  startAt?: number;
  initialProgressJson?: string;
  onMediaData?: (data: VidlinkProgressMap) => void;
  onPlayerEvent?: (event: VidlinkPlayerEventData) => void;
  onUserInteraction?: () => void;
  onRequestExit?: () => void;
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

const ALLOWED_TOP_HOSTS = [
  'vidlink.pro',
  'youtube-nocookie.com',
  'youtube.com',
  'youtu.be',
];

function isNavigationAllowed(req: ShouldStartLoadRequest): boolean {
  const rawUrl = (req.url ?? '').trim();
  if (!rawUrl) return false;
  const lower = rawUrl.toLowerCase();

  // 1. Blokir SEMUA redirect ke aplikasi eksternal (Shopee, Play Store, dll.)
  if (BLOCKED_SCHEMES.some((scheme) => lower.startsWith(scheme))) {
    return false;
  }

  // Izinkan skema internal media/data
  if (
    lower === 'about:blank' ||
    lower.startsWith('data:') ||
    lower.startsWith('blob:')
  ) {
    return true;
  }

  // 2. Jika bukan http/https, tolak agar tidak membuka aplikasi lain di HP
  if (!lower.startsWith('http://') && !lower.startsWith('https://')) {
    return false;
  }

  // 3. Cegah navigasi top-frame (redirect iklan penuh) keluar dari Vidlink / YouTube
  if (req.isTopFrame !== false) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      const allowed = ALLOWED_TOP_HOSTS.some(
        (h) => host === h || host.endsWith(`.${h}`),
      );
      if (!allowed) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Pemutar langsung ke origin asli `https://vidlink.pro/...` (TANPA nested iframe wrapper!)
 * sehingga:
 * 1. `startAt`, `nextbutton=true`, dan `localStorage.vidLinkProgress` bekerja 100% asli.
 * 2. Redirect iklan ke aplikasi luar (Shopee / Play Store / popup baru) diblokir penuh.
 * 3. `MEDIA_DATA`, `PLAYER_EVENT`, dan sinkronisasi `vidLinkProgress` diteruskan ke React Native.
 */
export function VidlinkPlayer({
  url,
  startAt,
  initialProgressJson,
  onMediaData,
  onPlayerEvent,
  onUserInteraction,
  onRequestExit,
  onEpisodeUrlChange,
  onContentNotFound,
}: VidlinkPlayerProps) {
  const webViewRef = useRef<React.ComponentRef<typeof WebView>>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const handleSafeReload = () => {
    setHasError(false);
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  };

  const injectedBridgeJs = useMemo(() => {
    const safeSeed = initialProgressJson ? JSON.stringify(initialProgressJson) : 'null';
    const targetStartAt =
      typeof startAt === 'number' && Number.isFinite(startAt) && startAt >= 5
        ? Math.floor(startAt)
        : 0;

    return `
(function() {
  // Blokir popup window.open dari skrip iklan
  try {
    window.open = function() { return null; };
  } catch (e) {}

  // Sinkronkan vidLinkProgress dari aplikasi ke origin Vidlink (selalu pilih watched yang lebih jauh
  // agar progres lama yang stuck di 0:00 tidak menghalangi resume!)
  try {
    var seedRaw = ${safeSeed};
    if (seedRaw && window.localStorage) {
      var seedObj = JSON.parse(seedRaw);
      var existingRaw = window.localStorage.getItem('${VIDLINK_STORAGE_KEY}');
      var existingObj = {};
      if (existingRaw) {
        try { existingObj = JSON.parse(existingRaw) || {}; } catch (e) { existingObj = {}; }
      }
      var merged = Object.assign({}, existingObj);
      Object.keys(seedObj || {}).forEach(function(k) {
        var sEntry = seedObj[k];
        var eEntry = merged[k];
        if (!sEntry || typeof sEntry !== 'object') return;
        var sW = (sEntry.progress && sEntry.progress.watched) || 0;
        var eW = (eEntry && eEntry.progress && eEntry.progress.watched) || 0;
        if (!eEntry || sW > eW) {
          merged[k] = sEntry;
        }
      });
      window.localStorage.setItem('${VIDLINK_STORAGE_KEY}', JSON.stringify(merged));
    }
  } catch (e) {}

  if (window.__fxVidlinkDirectBridge) return true;
  window.__fxVidlinkDirectBridge = true;

  var targetStartAt = ${targetStartAt};
  var didSeekStartAt = false;
  var wasInFullscreen = false;

  function emit(obj) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(obj));
      }
    } catch (e) {}
  }

  function flushProgressNow(eventName) {
    try {
      var rawProg = window.localStorage ? window.localStorage.getItem('${VIDLINK_STORAGE_KEY}') : null;
      if (rawProg) {
        var parsedProg = JSON.parse(rawProg);
        if (parsedProg && typeof parsedProg === 'object') {
          emit({
            origin: '${VIDLINK_ORIGIN}',
            payload: { type: 'MEDIA_DATA', data: parsedProg }
          });
        }
      }
    } catch (e) {}

    try {
      var v = document.querySelector('video');
      if (v && isFinite(v.duration) && v.duration > 10 && isFinite(v.currentTime) && v.currentTime >= 3) {
        emit({
          origin: '${VIDLINK_ORIGIN}',
          payload: {
            type: 'PLAYER_EVENT',
            data: {
              event: eventName || (v.paused ? 'pause' : 'timeupdate'),
              currentTime: v.currentTime,
              duration: v.duration
            }
          }
        });
      }
    } catch (e) {}
  }

  // Fallback otomatis: jika Vidlink mengabaikan parameter startAt, seek elemen <video> sekali
  function tryResumeVideo(v) {
    if (!v || didSeekStartAt || targetStartAt < 5) return;
    if (isFinite(v.duration) && v.duration > targetStartAt + 15) {
      if (v.currentTime < 8) {
        try {
          v.currentTime = targetStartAt;
          didSeekStartAt = true;
          emit({
            origin: '${VIDLINK_ORIGIN}',
            payload: {
              type: 'PLAYER_EVENT',
              data: {
                event: 'seeked',
                currentTime: targetStartAt,
                duration: v.duration
              }
            }
          });
        } catch (e) {}
      } else {
        didSeekStartAt = true;
      }
    }
  }

  // Deteksi tombol fullscreen / keluar fullscreen dari Vidlink agar langsung simpan progres & keluar rapi
  function handleFullscreenChange() {
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || null;
    if (fsEl) {
      wasInFullscreen = true;
    } else if (wasInFullscreen) {
      wasInFullscreen = false;
      flushProgressNow('pause');
      emit({ origin: 'fx-local', payload: { type: 'EXIT_FULLSCREEN' } });
    }
  }
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

  // Tangkap baik object maupun string JSON dari Vidlink.pro
  window.addEventListener('message', function(event) {
    try {
      var data = event.data;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) { return; }
      }
      if (!data || (data.type !== 'MEDIA_DATA' && data.type !== 'PLAYER_EVENT')) return;
      emit({ origin: '${VIDLINK_ORIGIN}', payload: data });
    } catch (e) {}
  });

  // Sinkronisasi posisi video dari elemen <video> HTML5 + localStorage tiap 3 detik
  var lastSavedSec = -1;
  var didReportNotFound = false;
  setInterval(function() {
    if (!didReportNotFound) {
      try {
        var bodyText = (document.body && document.body.innerText ? document.body.innerText : '').toLowerCase();
        if (
          bodyText.indexOf("couldn't find this content") !== -1 ||
          bodyText.indexOf('could not find this content') !== -1 ||
          bodyText.indexOf('please check back another time') !== -1
        ) {
          didReportNotFound = true;
          emit({ origin: 'fx-local', payload: { type: 'CONTENT_NOT_FOUND' } });
        }
      } catch (e) {}
    }

    try {
      var rawProg = window.localStorage ? window.localStorage.getItem('${VIDLINK_STORAGE_KEY}') : null;
      if (rawProg) {
        var parsedProg = JSON.parse(rawProg);
        if (parsedProg && typeof parsedProg === 'object') {
          emit({
            origin: '${VIDLINK_ORIGIN}',
            payload: { type: 'MEDIA_DATA', data: parsedProg }
          });
        }
      }
    } catch (e) {}

    try {
      var v = document.querySelector('video');
      if (v) {
        tryResumeVideo(v);
        if (isFinite(v.duration) && v.duration > 10 && isFinite(v.currentTime)) {
          var sec = Math.floor(v.currentTime);
          if (sec >= 3 && Math.abs(sec - lastSavedSec) >= 3) {
            lastSavedSec = sec;
            emit({
              origin: '${VIDLINK_ORIGIN}',
              payload: {
                type: 'PLAYER_EVENT',
                data: {
                  event: v.paused ? 'pause' : 'timeupdate',
                  currentTime: v.currentTime,
                  duration: v.duration
                }
              }
            });
          }
        }
      }
    } catch (e) {}
  }, 3000);

  // Simpan progres saat halaman ditutup / keluar
  window.addEventListener('pagehide', function() { flushProgressNow('pause'); });
  window.addEventListener('beforeunload', function() { flushProgressNow('pause'); });

  // Deteksi sentuhan layar untuk memunculkan tombol kembali + judul
  document.addEventListener('touchstart', function() {
    emit({ origin: 'fx-local', payload: { type: 'USER_INTERACTION' } });
  }, { passive: true });

  return true;
})();
true;
`;
  }, [initialProgressJson, startAt]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data) as {
        origin?: string;
        payload?: unknown;
      };

      if (parsed.origin === 'fx-local') {
        const localType = (parsed.payload as { type?: string } | undefined)?.type;
        if (localType === 'USER_INTERACTION') {
          onUserInteraction?.();
        } else if (localType === 'EXIT_FULLSCREEN') {
          onRequestExit?.();
        } else if (localType === 'CONTENT_NOT_FOUND') {
          onContentNotFound?.();
        }
        return;
      }

      if (parsed.origin !== VIDLINK_ORIGIN) return;
      const msg = parseVidlinkPayload(parsed.payload);
      if (!msg) return;

      if (msg.type === 'MEDIA_DATA') {
        onMediaData?.(msg.data);
      } else if (msg.type === 'PLAYER_EVENT') {
        onPlayerEvent?.(msg.data);
      }
    } catch {
      // Abaikan pesan tidak valid
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        key={reloadKey}
        ref={webViewRef}
        source={{ uri: url }}
        style={styles.webview}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        onOpenWindow={() => {
          // Blokir popup / tab baru iklan agar tetap di dalam aplikasi
        }}
        onShouldStartLoadWithRequest={isNavigationAllowed}
        onNavigationStateChange={(navState) => {
          const u = navState.url || '';
          const tvMatch = u.match(/vidlink\.pro\/tv\/\d+\/(\d+)\/(\d+)/i);
          if (tvMatch) {
            onEpisodeUrlChange?.(Number(tvMatch[1]), Number(tvMatch[2]));
            return;
          }
          const animeMatch = u.match(/vidlink\.pro\/anime\/\d+\/(\d+)/i);
          if (animeMatch) {
            onEpisodeUrlChange?.(undefined, Number(animeMatch[1]));
          }
        }}
        injectedJavaScriptBeforeContentLoaded={injectedBridgeJs}
        injectedJavaScript={injectedBridgeJs}
        injectedJavaScriptForMainFrameOnly={false}
        injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
        onLoadEnd={() => setIsLoading(false)}
        renderError={() => (
          // Jangan tampilkan halaman error bawaan Android (logo Android / ERR_UNKNOWN_URL_SCHEME)
          <View style={styles.errorFallback}>
            <Text style={[Typography.titleMd, styles.errorTitle]}>
              Menghindari redirect iklan...
            </Text>
            <Text style={[Typography.bodySm, styles.statusText]}>
              Ketuk muat ulang jika video belum muncul.
            </Text>
            <Pressable
              onPress={handleSafeReload}
              style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.retryBtnText}>Muat Ulang Video</Text>
            </Pressable>
          </View>
        )}
        onError={(syntheticEvent: WebViewErrorEvent) => {
          const { url: failedUrl = '', code, description = '' } = syntheticEvent.nativeEvent;
          const lowerUrl = failedUrl.toLowerCase();
          const lowerDesc = description.toLowerCase();

          // Abaikan error dari skema iklan yang sengaja diblokir (shopee://, intent://, dll.)
          const isBlockedSchemeError =
            code === -10 ||
            code === -999 ||
            lowerDesc.includes('err_unknown_url_scheme') ||
            lowerDesc.includes('err_blocked_by_client') ||
            lowerDesc.includes('err_aborted') ||
            BLOCKED_SCHEMES.some((s) => lowerUrl.startsWith(s));

          if (isBlockedSchemeError) {
            return;
          }

          // Hanya tampilkan error jika benar-benar berasal dari host Vidlink / YouTube
          const isAllowedHost = ALLOWED_TOP_HOSTS.some((h) => lowerUrl.includes(h));
          if (!isAllowedHost) {
            return;
          }

          setIsLoading(false);
          setHasError(true);
        }}
        onMessage={handleMessage}
        originWhitelist={['https://*', 'http://*']}
      />

      {isLoading ? (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color={Colors.accent} />
          <Text style={[Typography.labelMd, styles.statusText]}>
            Menyiapkan pemutar video...
          </Text>
        </View>
      ) : null}

      {hasError ? (
        <View style={styles.overlay}>
          <Text style={[Typography.titleMd, styles.errorTitle]}>
            Gagal memuat pemutar
          </Text>
          <Text style={[Typography.bodySm, styles.statusText]}>
            Pastikan koneksi internet stabil lalu coba muat ulang.
          </Text>
          <Pressable
            onPress={handleSafeReload}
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
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
  errorFallback: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.gutterSm,
    padding: Spacing.gutterLg,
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
