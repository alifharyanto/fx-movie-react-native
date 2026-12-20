import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { LayarLogo } from '@/components/ui/LayarLogo';
import { TextField } from '@/components/ui/TextField';
import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/services/api';
import { useAuthStore } from '@/store/authStore';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const requestLoginOtp = useAuthStore((state) => state.requestLoginOtp);
  const verifyLoginOtp = useAuthStore((state) => state.verifyLoginOtp);

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [otpCode, setOtpCode] = useState('');

  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [otpError, setOtpError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [infoText, setInfoText] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async () => {
    const trimmedEmail = email.trim();
    let valid = true;

    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError('Masukkan alamat email yang valid.');
      valid = false;
    } else {
      setEmailError(undefined);
    }

    if (!password) {
      setPasswordError('Password wajib diisi.');
      valid = false;
    } else {
      setPasswordError(undefined);
    }

    if (!valid) return;

    setSubmitError(undefined);
    setInfoText(undefined);
    setLoading(true);
    try {
      const challenge = await requestLoginOtp(trimmedEmail, password);
      setChallengeId(challenge.challengeId);
      setEmailMasked(challenge.emailMasked);
      setOtpCode('');
      setStep('otp');
      setInfoText(`Kode OTP 6 digit telah dikirim ke ${challenge.emailMasked}.`);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim kode OTP. Coba lagi.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleaned = otpCode.replace(/\D/g, '').trim();
    if (cleaned.length !== 6) {
      setOtpError('Masukkan 6 digit kode OTP.');
      return;
    }

    setOtpError(undefined);
    setSubmitError(undefined);
    setLoading(true);
    try {
      await verifyLoginOtp(challengeId, cleaned);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : 'Kode OTP tidak valid atau sudah kedaluwarsa.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['rgba(196, 18, 43, 0.22)', Colors.surface, Colors.surfaceDim]}
        locations={[0, 0.36, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.main}>
              <View style={styles.header}>
                <LayarLogo size="lg" />
                <Text style={[Typography.displayLgMobile, styles.headline]}>
                  {step === 'credentials'
                    ? 'Masuk ke ruang sinema pribadimu'
                    : 'Verifikasi Kode OTP'}
                </Text>
                <Text style={[Typography.bodyMd, styles.subtitle]}>
                  {step === 'credentials'
                    ? 'Nikmati katalog film, serial, dan anime favoritmu dengan verifikasi keamanan OTP.'
                    : `Kami telah mengirim kode 6 digit ke ${emailMasked || email}.`}
                </Text>
              </View>

              <View style={styles.card}>
                {step === 'credentials' ? (
                  <>
                    <TextField
                      label="Email"
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        if (emailError) setEmailError(undefined);
                        if (submitError) setSubmitError(undefined);
                      }}
                      placeholder="nama@email.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                      leftIcon="mail-outline"
                      error={emailError}
                    />

                    <TextField
                      label="Password"
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        if (passwordError) setPasswordError(undefined);
                        if (submitError) setSubmitError(undefined);
                      }}
                      placeholder="Masukkan password"
                      isPassword
                      autoComplete="current-password"
                      leftIcon="lock-closed-outline"
                      error={passwordError}
                    />

                    {submitError ? (
                      <View style={styles.errorBanner}>
                        <Ionicons name="alert-circle" size={16} color="#F87171" />
                        <Text style={[Typography.bodySm, styles.errorText]}>
                          {submitError}
                        </Text>
                      </View>
                    ) : null}

                    <Button
                      label="Masuk"
                      variant="accent"
                      fullWidth
                      loading={loading}
                      onPress={() => void handleRequestOtp()}
                    />
                  </>
                ) : (
                  <>
                    {infoText ? (
                      <View style={styles.infoBanner}>
                        <Ionicons name="mail-open-outline" size={16} color={Colors.success} />
                        <Text style={[Typography.bodySm, styles.infoText]}>
                          {infoText}
                        </Text>
                      </View>
                    ) : null}

                    <TextField
                      label="Kode OTP (6 digit)"
                      value={otpCode}
                      onChangeText={(text) => {
                        setOtpCode(text.replace(/\D/g, '').slice(0, 6));
                        if (otpError) setOtpError(undefined);
                        if (submitError) setSubmitError(undefined);
                      }}
                      placeholder="123456"
                      keyboardType="number-pad"
                      maxLength={6}
                      leftIcon="keypad-outline"
                      error={otpError}
                    />

                    {submitError ? (
                      <View style={styles.errorBanner}>
                        <Ionicons name="alert-circle" size={16} color="#F87171" />
                        <Text style={[Typography.bodySm, styles.errorText]}>
                          {submitError}
                        </Text>
                      </View>
                    ) : null}

                    <Button
                      label="Verifikasi & Masuk"
                      variant="accent"
                      fullWidth
                      loading={loading}
                      onPress={() => void handleVerifyOtp()}
                    />

                    <View style={styles.otpActions}>
                      <Pressable
                        onPress={() => void handleRequestOtp()}
                        disabled={loading}
                        hitSlop={8}
                      >
                        <Text style={[Typography.labelMd, styles.otpActionLink]}>
                          Kirim ulang OTP
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setStep('credentials');
                          setSubmitError(undefined);
                          setInfoText(undefined);
                        }}
                        hitSlop={8}
                      >
                        <Text style={[Typography.labelMd, styles.otpActionMuted]}>
                          Ganti email
                        </Text>
                      </Pressable>
                    </View>
                  </>
                )}
              </View>
            </View>

            {step === 'credentials' ? (
              <View style={styles.footer}>
                <Text style={[Typography.bodyMd, styles.footerMuted]}>
                  Belum punya akun?{' '}
                </Text>
                <Link href="/(auth)/register" asChild>
                  <Pressable hitSlop={10} accessibilityRole="link">
                    <Text style={[Typography.labelLg, styles.footerLink]}>
                      Daftar sekarang
                    </Text>
                  </Pressable>
                </Link>
              </View>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.pageMargin,
    paddingVertical: Spacing.gutterXl,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  main: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.gutterXl,
  },
  header: {
    gap: Spacing.gutterMd,
  },
  headline: {
    color: Colors.onSurface,
  },
  subtitle: {
    color: Colors.onSurfaceVariant,
  },
  card: {
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: Radii.lg,
    padding: Spacing.gutterLg,
    gap: Spacing.gutterMd,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.gutterSm,
    padding: Spacing.gutterMd,
    borderRadius: Radii.default,
    backgroundColor: 'rgba(220, 38, 38, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.35)',
  },
  errorText: {
    color: '#FCA5A5',
    flex: 1,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.gutterSm,
    padding: Spacing.gutterMd,
    borderRadius: Radii.default,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.32)',
  },
  infoText: {
    color: '#86EFAC',
    flex: 1,
  },
  otpActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.gutterXs,
  },
  otpActionLink: {
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
  otpActionMuted: {
    color: Colors.onSurfaceVariant,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.gutterLg,
  },
  footerMuted: {
    color: Colors.onSurfaceVariant,
  },
  footerLink: {
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
});
