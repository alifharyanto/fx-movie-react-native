import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { VIDLINK_ORIGIN, parseVidlinkPayload } from '@/services/vidlink';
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

export function VidlinkPlayer({
  url,
  title,
  onMediaData,
  onPlayerEvent,
  onUserInteraction,
}: VidlinkPlayerProps) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== VIDLINK_ORIGIN) return;
      const msg = parseVidlinkPayload(event.data);
      if (!msg) return;

      if (msg.type === 'MEDIA_DATA') {
        onMediaData?.(msg.data);
      } else if (msg.type === 'PLAYER_EVENT') {
        onPlayerEvent?.(msg.data);
      }
    };

    const handlePointer = () => onUserInteraction?.();

    window.addEventListener('message', handleMessage);
    window.addEventListener('pointerdown', handlePointer);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('pointerdown', handlePointer);
    };
  }, [onMediaData, onPlayerEvent, onUserInteraction]);

  return (
    <View style={styles.container}>
      <iframe
        src={url}
        title={title ?? 'Vidlink Player'}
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
