import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useMediaStore } from '@/store/mediaStore';
import { useT } from '@/store/settingsStore';

export default function DeleteAccountScreen() {
  const t = useT();
  const user = useAuthStore((s) => s.user);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const clearProgress = useMediaStore((s) => s.clearProgress);

  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsPassword = user.hasPassword !== false;

  const handleDelete = () => {
    setError(null);
    if (needsPassword && !password) {
      setError('Masukkan password akun untuk mengonfirmasi.');
      return;
    }
    if (!needsPassword && confirmText.trim().toUpperCase() !== 'HAPUS') {
      setError('Ketik HAPUS untuk mengonfirmasi.');
      return;
    }

    Alert.alert(t.settings.deleteAccount, t.settings.deleteWarning, [
      { text: t.profile.cancel, style: 'cancel' },
      {
        text: t.settings.deleteBtn,
        style: 'destructive',
        onPress: () => {
          setLoading(true);
          void deleteAccount(
            needsPassword ? { password } : { confirm: confirmText.trim().toUpperCase() },
          )
            .then(() => {
              clearProgress();
            })
            .catch((err) => {
              setError(err instanceof ApiError ? err.message : 'Gagal menghapus akun.');
            })
            .finally(() => setLoading(false));
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.headerTitle}>{t.settings.deleteAccount}</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.warningText}>{t.settings.deleteWarning}</Text>

          {needsPassword ? (
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder={t.settings.passwordConfirmLabel}
              placeholderTextColor="#8E8E93"
              secureTextEntry
            />
          ) : (
            <TextInput
              style={styles.input}
              value={confirmText}
              onChangeText={setConfirmText}
              placeholder={t.settings.deleteConfirmLabel}
              placeholderTextColor="#8E8E93"
              autoCapitalize="characters"
            />
          )}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable
            disabled={loading}
            onPress={handleDelete}
            style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.deleteBtnText}>{t.settings.deleteBtn}</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#000000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#262626',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#E50914' },
  content: { padding: 16, gap: 16 },
  warningText: { fontSize: 14, color: '#D4D4D8', lineHeight: 21 },
  input: {
    backgroundColor: '#262626',
    color: '#FFFFFF',
    borderRadius: 4,
    paddingHorizontal: 14,
    height: 52,
    fontSize: 15,
  },
  deleteBtn: {
    marginTop: 4,
    backgroundColor: '#E50914',
    borderRadius: 4,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  errorText: { fontSize: 13, color: '#F87171' },
  pressed: { opacity: 0.78 },
});
