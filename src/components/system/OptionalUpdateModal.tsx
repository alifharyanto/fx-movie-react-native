import React from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';
import type { RemoteAppConfig } from '@/store/appControlStore';

export function OptionalUpdateModal({
  visible,
  config,
  onDismiss,
}: {
  visible: boolean;
  config: RemoteAppConfig;
  onDismiss: () => void;
}) {
  const hasLink = Boolean(config.downloadUrl.trim());

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topLine} />
          <View style={styles.body}>
            <View style={styles.brandRow}>
              <BrandFMark size={22} />
              <Text style={styles.brandText}>{APP_INFO.appName.toUpperCase()}</Text>
            </View>

            <View style={styles.titleBlock}>
              <Text style={styles.title}>{config.updateTitle || 'Ada versi baru'}</Text>
              <Text style={styles.meta}>
                {`Versi ${APP_INFO.version} ke ${config.latestVersion}${
                  config.fileSize ? `  ·  ${config.fileSize}` : ''
                }`}
              </Text>
            </View>

            <Text style={styles.message}>
              {config.updateMessage ||
                'Pembaruan terbaru sudah siap dengan tampilan lebih halus dan perbaikan performa.'}
            </Text>

            {config.releaseNotes ? (
              <ScrollView style={styles.notesScroll}>
                <View style={styles.notesBlock}>
                  <Text style={styles.notesText}>{config.releaseNotes}</Text>
                </View>
              </ScrollView>
            ) : null}

            <View style={styles.actions}>
              <Pressable
                disabled={!hasLink}
                onPress={() => {
                  if (hasLink) void Linking.openURL(config.downloadUrl.trim());
                  onDismiss();
                }}
                style={[styles.primaryBtn, !hasLink && { backgroundColor: '#3F3F46' }]}
              >
                <Text style={styles.primaryBtnText}>Unduh Pembaruan</Text>
              </Pressable>
              <Pressable onPress={onDismiss} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Nanti saja</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#141414',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  topLine: { height: 3, backgroundColor: '#E50914' },
  body: { padding: 24, gap: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontSize: 13, fontWeight: '900', color: '#E50914', letterSpacing: -0.2 },
  titleBlock: { gap: 4 },
  title: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  meta: { fontSize: 12, color: '#9CA3AF' },
  message: { fontSize: 14, lineHeight: 20, color: '#D1D5DB' },
  notesScroll: { maxHeight: 120 },
  notesBlock: { borderLeftWidth: 2, borderLeftColor: '#E50914', paddingLeft: 12 },
  notesText: { fontSize: 12, lineHeight: 18, color: '#D1D5DB' },
  actions: { gap: 8, marginTop: 4 },
  primaryBtn: {
    height: 46,
    borderRadius: 6,
    backgroundColor: '#E50914',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  secondaryBtn: {
    height: 40,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '600', color: '#9CA3AF' },
});
