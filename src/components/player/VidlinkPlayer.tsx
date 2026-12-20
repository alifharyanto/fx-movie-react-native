import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Colors, Spacing, Typography } from '@/constants/theme';
import {
  VIDLINK_ORIGIN,
  buildWebViewBridgeJs,
  parseVidlinkPayload,
} from '@/services/vidlink';
import type { VidlinkPlayerEventData, VidlinkProgressMap } from '@/types';

export interface VidlinkPlayerProps {
  url: string;
  title?: string;
  initialProgressJson?: string;
  onMediaData?: (data: VidlinkProgressMap) => void;
  onPlayerEvent?: (event: VidlinkPlayerEventData) => void;
  onUserInteraction?: () => void;
}

/**
 * Pemutar embed Vidlink.pro untuk Android & iOS menggunakan WebView.
 * Memulihkan `vidLinkProgress` ke localStorage di dalam WebView & meneruskan
 * event MEDIA_DATA, PLAYER_EVENT, serta interaksi layar user ke React Native.
 */
export function VidlinkPlayer({
  url,
  title,
  initialProgressJson,
  onMediaData,
  onPlayerEvent,
  onUserInteraction,
}: VidlinkPlayerProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const injectedJs = useMemo(
    () => buildWebViewBridgeJs(initialProgressJson),
    [initialProgressJson],
  );

  const htmlWrapper = useMemo(() => {
    const safeUrl = url.replace(/"/g, '&quot;');
    const safeTitle = (title ?? 'Pemutar Video').replace(/"/g, '&quot;');
    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000000; overflow: hidden; }
    iframe { width: 100%; height: 100%; border: 0; display: block; background: #000000; }
  </style>
</head>
<body>
  <iframe
    src="${safeUrl}"
    title="${safeTitle}"
    frameborder="0"
    allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
    allowfullscreen
  ></iframe>
</body>
</html>`;
  }, [url, title]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data) as {
        origin?: string;
        payload?: unknown;
      };

      if (
        parsed.origin === 'fx-local' &&
        (parsed.payload as { type?: string } | undefined)?.type === 'USER_INTERACTION'
      ) {
        onUserInteraction?.();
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
      // Abaikan pesan yang tidak valid
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        source={{ html: htmlWrapper, baseUrl: VIDLINK_ORIGIN }}
        style={styles.webview}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        injectedJavaScriptBeforeContentLoaded={injectedJs}
        onLoadEnd={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        onMessage={handleMessage}
        originWhitelist={['*']}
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
});
