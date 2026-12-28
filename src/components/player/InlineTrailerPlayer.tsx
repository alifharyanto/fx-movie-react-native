import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export interface InlineTrailerPlayerProps {
  videoKey: string;
  paused: boolean;
}

/**
 * Pemutar trailer YouTube inline (16:9) bergaya Netflix untuk preview stage di halaman Detail.
 * - Awal masuk: bersih tanpa bar kontrol YouTube (`controls: 0`).
 * - Saat video disentuh: muncul kontrol minimal (Play/Pause, Mute/Unmute, progress bar) lalu auto-hide 3.5 detik.
 * - Auto-pause/resume mengikuti scroll dan mengingat posisi terakhir di memori selama di halaman Detail.
 */
export function InlineTrailerPlayer({ videoKey, paused }: InlineTrailerPlayerProps) {
  const webViewRef = useRef<React.ComponentRef<typeof WebView>>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safeKey = useMemo(() => videoKey.trim().replace(/[^a-zA-Z0-9_-]/g, ''), [videoKey]);

  const [controlsVisible, setControlsVisible] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replayCountdown, setReplayCountdown] = useState<number | null>(null);

  const effectivePaused = paused || userPaused;

  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible((prev) => {
      const next = !prev;
      if (next) scheduleHide();
      return next;
    });
  }, [scheduleHide]);

  const html = useMemo(
    () => `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #000; overflow: hidden; }
    /* Crop atas & bawah agar judul, channel, tombol share, logo YT & rekomendasi tidak terlihat di Android/iOS */
    #player {
      position: absolute;
      top: -18%;
      left: -8%;
      width: 116%;
      height: 136%;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div id="player"></div>
  <script>
    var ytPlayer = null;
    var pendingPaused = false;
    var pendingMuted = false;
    var savedTime = 0;
    var replayTimer = null;
    var replayInterval = null;

    function clearReplay() {
      if (replayTimer) { clearTimeout(replayTimer); replayTimer = null; }
      if (replayInterval) { clearInterval(replayInterval); replayInterval = null; }
      postToRN({ type: 'REPLAY_COUNTDOWN', seconds: null });
    }

    function scheduleReplay() {
      clearReplay();
      var left = 5;
      postToRN({ type: 'REPLAY_COUNTDOWN', seconds: left });
      replayInterval = setInterval(function() {
        left -= 1;
        if (left > 0) {
          postToRN({ type: 'REPLAY_COUNTDOWN', seconds: left });
        }
      }, 1000);
      replayTimer = setTimeout(function() {
        clearReplay();
        savedTime = 0;
        if (!pendingPaused && ytPlayer && typeof ytPlayer.seekTo === 'function') {
          try {
            ytPlayer.seekTo(0, true);
            if (!pendingMuted) {
              ytPlayer.unMute();
              ytPlayer.setVolume(100);
            }
            ytPlayer.playVideo();
          } catch (e) {}
        }
      }, 5000);
    }

    function postToRN(obj) {
      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(obj));
        }
      } catch (e) {}
    }

    function rememberTime() {
      if (!ytPlayer || typeof ytPlayer.getCurrentTime !== 'function') return;
      try {
        var t = ytPlayer.getCurrentTime();
        var d = typeof ytPlayer.getDuration === 'function' ? ytPlayer.getDuration() : 0;
        if (isFinite(t) && t > 0) {
          savedTime = t;
          if (isFinite(d) && d > 0) {
            postToRN({ type: 'PROGRESS', ratio: Math.min(1, Math.max(0, t / d)) });
          }
        }
      } catch (e) {}
    }

    function applyMuteState(shouldMute) {
      pendingMuted = !!shouldMute;
      if (!ytPlayer || typeof ytPlayer.mute !== 'function') return;
      try {
        if (pendingMuted) {
          ytPlayer.mute();
        } else {
          ytPlayer.unMute();
          ytPlayer.setVolume(100);
        }
      } catch (e) {}
    }

    function applyPauseState(shouldPause) {
      pendingPaused = !!shouldPause;
      if (!ytPlayer || typeof ytPlayer.pauseVideo !== 'function') return;
      try {
        if (pendingPaused) {
          clearReplay();
          rememberTime();
          ytPlayer.pauseVideo();
        } else {
          var current = typeof ytPlayer.getCurrentTime === 'function' ? ytPlayer.getCurrentTime() : 0;
          if (savedTime > 2 && (!isFinite(current) || current < savedTime - 1.5)) {
            ytPlayer.seekTo(savedTime, true);
          }
          if (!pendingMuted) {
            ytPlayer.unMute();
            ytPlayer.setVolume(100);
          }
          ytPlayer.playVideo();
        }
      } catch (e) {}
    }

    window.__fxSetTrailerPaused = applyPauseState;
    window.__fxSetTrailerMuted = applyMuteState;

    // Simpan posisi trailer tiap 1 detik selama di halaman detail (hanya di memori)
    setInterval(function() {
      if (!pendingPaused) {
        rememberTime();
      }
    }, 1000);

    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);

    window.onYouTubeIframeAPIReady = function() {
      ytPlayer = new YT.Player('player', {
        width: '100%',
        height: '100%',
        videoId: '${safeKey}',
        playerVars: {
          autoplay: 1,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          iv_load_policy: 3,
          cc_load_policy: 0,
          disablekb: 1,
          fs: 0,
          enablejsapi: 1
        },
        events: {
          onReady: function(ev) {
            try {
              if (pendingMuted) {
                ev.target.mute();
              } else {
                ev.target.unMute();
                ev.target.setVolume(100);
              }
              if (!pendingPaused) {
                if (savedTime > 2) ev.target.seekTo(savedTime, true);
                ev.target.playVideo();
              } else {
                ev.target.pauseVideo();
              }
            } catch (e) {}
          },
          onStateChange: function(ev) {
            // 0 = ENDED, 1 = PLAYING, 2 = PAUSED
            if (ev.data === 0) {
              savedTime = 0;
              postToRN({ type: 'PROGRESS', ratio: 1 });
              if (!pendingPaused) {
                scheduleReplay();
              }
            } else if (ev.data === 2) {
              rememberTime();
            } else if (ev.data === 1) {
              clearReplay();
              if (pendingPaused) {
                rememberTime();
                try { ev.target.pauseVideo(); } catch (e) {}
              }
            }
          }
        }
      });
    };
  </script>
</body>
</html>`,
    [safeKey],
  );

  useEffect(() => {
    const js = `window.__fxSetTrailerPaused && window.__fxSetTrailerPaused(${effectivePaused ? 'true' : 'false'}); true;`;
    webViewRef.current?.injectJavaScript(js);
  }, [effectivePaused]);

  useEffect(() => {
    const js = `window.__fxSetTrailerMuted && window.__fxSetTrailerMuted(${muted ? 'true' : 'false'}); true;`;
    webViewRef.current?.injectJavaScript(js);
  }, [muted]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        ratio?: number;
        seconds?: number | null;
      };
      if (msg.type === 'PROGRESS' && typeof msg.ratio === 'number') {
        setProgress(msg.ratio);
      } else if (msg.type === 'REPLAY_COUNTDOWN') {
        setReplayCountdown(typeof msg.seconds === 'number' ? msg.seconds : null);
      }
    } catch {
      // Abaikan
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        source={{ html, baseUrl: 'https://www.youtube-nocookie.com' }}
        style={styles.webview}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        bounces={false}
        onMessage={handleMessage}
        originWhitelist={['https://*', 'http://*']}
      />

      {/* Tap layer transparan: awalnya bersih, disentuh memunculkan kontrol minimal */}
      <Pressable onPress={revealControls} style={styles.tapLayer}>
        {controlsVisible ? (
          <View style={styles.controlsOverlay}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                setUserPaused((p) => !p);
                scheduleHide();
              }}
              style={styles.centerPlayBtn}
            >
              <Ionicons
                name={effectivePaused ? 'play' : 'pause'}
                size={26}
                color="#FFFFFF"
                style={effectivePaused ? { marginLeft: 3 } : undefined}
              />
            </Pressable>

            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                setMuted((m) => !m);
                scheduleHide();
              }}
              style={styles.muteBtn}
            >
              <Ionicons
                name={muted ? 'volume-mute' : 'volume-high'}
                size={18}
                color="#FFFFFF"
              />
            </Pressable>
          </View>
        ) : null}
      </Pressable>

      {/* Garis progress merah super tipis di tepi bawah (hanya muncul saat kontrol aktif) */}
      {controlsVisible ? (
        <View pointerEvents="none" style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      ) : null}

      {replayCountdown !== null && !effectivePaused ? (
        <View pointerEvents="none" style={styles.replayBadge}>
          <Ionicons name="refresh" size={12} color="#FFFFFF" />
          <Text style={styles.replayText}>{replayCountdown}d</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000000',
  },
  tapLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  controlsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPlayBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  muteBtn: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#E50914',
  },
  replayBadge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  replayText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
