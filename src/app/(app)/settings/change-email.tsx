import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { useT } from '@/store/settingsStore';

export default function ChangeEmailScreen() {
  const t = useT();
  const user = useAuthStore((s) => s.user);
  const requestEmailChangeOtp = useAuthStore((s) => s.requestEmailChangeOtp);
  const confirmEmailChangeOtp = useAuthStore((s) => s.confirmEmailChangeOtp);

  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    setError(null);
    setSuccess(null);
    if (!newEmail.trim() || !currentPassword) {
      setError('Email baru dan password saat ini wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      const challenge = await requestEmailChangeOtp(newEmail.trim(), currentPassword);
      setChallengeId(challenge.challengeId);
      setEmailMasked(challenge.emailMasked);
      setSuccess(`Kode OTP telah dikirim ke ${challenge.emailMasked}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengirim kode OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    const cleaned = otpCode.replace(/\D/g, '').trim();
    if (cleaned.length !== 6) {
      setError('Masukkan 6 digit kode OTP.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await confirmEmailChangeOtp(challengeId, cleaned);
      setSuccess('Email akun berhasil diperbarui.');
      setChallengeId('');
      setOtpCode('');
      setNewEmail('');
      setCurrentPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Kode OTP tidak valid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.headerTitle}>{t.settings.changeEmail}</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.currentBlock}>
            <Text style={styles.currentLabel}>{t.settings.currentEmail}</Text>
            <Text style={styles.currentValue}>{user.email}</Text>
          </View>

          {!challengeId ? (
            <>
              <TextInput
                style={styles.input}
                value={newEmail}
                onChangeText={setNewEmail}
                placeholder={t.settings.newEmail}
                placeholderTextColor="#8E8E93"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <TextInput
                style={styles.input}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder={t.settings.currentPassword}
                placeholderTextColor="#8E8E93"
                secureTextEntry
              />

              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              {success ? <Text style={styles.successText}>{success}</Text> : null}

              <Pressable
                disabled={loading}
                onPress={() => void handleRequestOtp()}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>{t.settings.sendOtp}</Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.infoText}>
                {success || `Kode OTP dikirim ke ${emailMasked}.`}
              </Text>

              <TextInput
                style={styles.input}
                value={otpCode}
                onChangeText={(v) => setOtpCode(v.replace(/\D/g, '').slice(0, 6))}
                placeholder={`${t.settings.otpLabel} (${emailMasked})`}
                placeholderTextColor="#8E8E93"
                keyboardType="number-pad"
                maxLength={6}
              />

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                disabled={loading}
                onPress={() => void handleConfirm()}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>{t.settings.verifySave}</Text>
                )}
              </Pressable>
            </>
          )}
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
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#FFFFFF' },
  content: { padding: 16, gap: 14 },
  currentBlock: { paddingBottom: 6, gap: 2 },
  currentLabel: { fontSize: 12, color: '#8E8E93' },
  currentValue: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  input: {
    backgroundColor: '#262626',
    color: '#FFFFFF',
    borderRadius: 4,
    paddingHorizontal: 14,
    height: 52,
    fontSize: 15,
  },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: '#E50914',
    borderRadius: 4,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  infoText: { fontSize: 14, color: '#A3A3A3', lineHeight: 20 },
  errorText: { fontSize: 13, color: '#F87171' },
  successText: { fontSize: 13, color: '#4ADE80' },
  pressed: { opacity: 0.78 },
});
