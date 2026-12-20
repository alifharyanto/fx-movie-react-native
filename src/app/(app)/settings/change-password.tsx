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

export default function ChangePasswordScreen() {
  const t = useT();
  const requestPasswordChangeOtp = useAuthStore((s) => s.requestPasswordChangeOtp);
  const requestForgotPasswordOtp = useAuthStore((s) => s.requestForgotPasswordOtp);
  const confirmPasswordChangeOtp = useAuthStore((s) => s.confirmPasswordChangeOtp);

  const [mode, setMode] = useState<'normal' | 'forgot'>('normal');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    setError(null);
    setSuccess(null);

    if (mode === 'normal' && !currentPassword) {
      setError('Password saat ini wajib diisi.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak sama.');
      return;
    }

    setLoading(true);
    try {
      const challenge =
        mode === 'forgot'
          ? await requestForgotPasswordOtp(newPassword)
          : await requestPasswordChangeOtp(currentPassword, newPassword);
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
      const msg = await confirmPasswordChangeOtp(challengeId, cleaned);
      setSuccess(msg || 'Password berhasil diperbarui.');
      setChallengeId('');
      setOtpCode('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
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
        <Text style={styles.headerTitle}>{t.settings.changePassword}</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {!challengeId ? (
            <>
              {mode === 'normal' ? (
                <TextInput
                  style={styles.input}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder={t.settings.currentPassword}
                  placeholderTextColor="#8E8E93"
                  secureTextEntry
                />
              ) : null}

              <TextInput
                style={styles.input}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder={t.settings.newPassword}
                placeholderTextColor="#8E8E93"
                secureTextEntry
              />

              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder={t.settings.confirmNewPassword}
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

              <Pressable
                onPress={() => {
                  setMode((m) => (m === 'normal' ? 'forgot' : 'normal'));
                  setError(null);
                }}
                style={styles.linkBtn}
              >
                <Text style={styles.linkText}>
                  {mode === 'normal' ? t.settings.forgotOtp : 'Gunakan password saat ini'}
                </Text>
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
  linkBtn: { alignItems: 'center', paddingVertical: 10 },
  linkText: { fontSize: 14, color: '#D4D4D8', textDecorationLine: 'underline' },
  infoText: { fontSize: 14, color: '#A3A3A3', lineHeight: 20 },
  errorText: { fontSize: 13, color: '#F87171' },
  successText: { fontSize: 13, color: '#4ADE80' },
  pressed: { opacity: 0.78 },
});
