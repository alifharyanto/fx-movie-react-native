import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

export interface InlineTrailerPlayerProps {
  videoKey: string;
  paused: boolean;
}

export function InlineTrailerPlayer({ videoKey, paused }: InlineTrailerPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const safeKey = encodeURIComponent(videoKey.trim());

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const func = paused ? 'pauseVideo' : 'playVideo';
    win.postMessage(
      JSON.stringify({ event: 'command', func, args: '' }),
      '*',
    );
    if (!paused) {
      win.postMessage(
        JSON.stringify({ event: 'command', func: 'unMute', args: '' }),
        '*',
      );
    }
  }, [paused]);

  return (
    <View style={styles.container}>
      <iframe
        ref={iframeRef}
        src={`https://www.youtube-nocookie.com/embed/${safeKey}?enablejsapi=1&autoplay=1&rel=0&playsinline=1&modestbranding=1`}
        title="Trailer"
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          backgroundColor: '#000000',
        }}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
});
