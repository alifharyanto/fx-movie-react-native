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

export default function RegisterScreen() {
  const registerWithEmail = useAuthStore((state) => state.registerWithEmail);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const [errors, setErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const handleRegister = async () => {
    const nextErrors: typeof errors = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      nextErrors.fullName = 'Nama lengkap minimal 2 karakter.';
    }
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Masukkan alamat email yang valid.';
    }
    if (password.length < 8 || password.length > 72) {
      nextErrors.password = 'Password harus 8 hingga 72 karakter.';
    }
    if (!confirmPassword || confirmPassword !== password) {
      nextErrors.confirmPassword = 'Konfirmasi password tidak sama.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitError(undefined);
    setLoading(true);
    try {
      await registerWithEmail(trimmedName, trimmedEmail, password);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : 'Gagal mendaftar. Periksa koneksi ke backend.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['rgba(196, 18, 43, 0.20)', Colors.surface, Colors.surfaceDim]}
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
                  Buat akun baru
                </Text>
                <Text style={[Typography.bodyMd, styles.subtitle]}>
                  Daftar sekali untuk tersambung dengan database akun Neon PostgreSQL.
                </Text>
              </View>

              <View style={styles.card}>
                <TextField
                  label="Nama lengkap"
                  value={fullName}
                  onChangeText={(text) => {
                    setFullName(text);
                    if (errors.fullName) setErrors((e) => ({ ...e, fullName: undefined }));
                  }}
                  placeholder="Nama lengkap kamu"
                  autoComplete="name"
                  leftIcon="person-outline"
                  error={errors.fullName}
                />

                <TextField
                  label="Email"
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (errors.email) setErrors((e) => ({ ...e, email: undefined }));
                  }}
                  placeholder="nama@email.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  leftIcon="mail-outline"
                  error={errors.email}
                />

                <TextField
                  label="Password"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
                  }}
                  placeholder="Minimal 8 karakter"
                  isPassword
                  autoComplete="new-password"
                  leftIcon="lock-closed-outline"
                  error={errors.password}
                />

                <TextField
                  label="Konfirmasi password"
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (errors.confirmPassword) {
                      setErrors((e) => ({ ...e, confirmPassword: undefined }));
                    }
                  }}
                  placeholder="Ulangi password"
                  isPassword
                  autoComplete="new-password"
                  leftIcon="shield-outline"
                  error={errors.confirmPassword}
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
                  label="Daftar"
                  variant="accent"
                  fullWidth
                  loading={loading}
                  onPress={() => void handleRegister()}
                />
              </View>
            </View>

            <View style={styles.footer}>
              <Text style={[Typography.bodyMd, styles.footerMuted]}>
                Sudah punya akun?{' '}
              </Text>
              <Link href="/(auth)/login" asChild>
                <Pressable hitSlop={10} accessibilityRole="link">
                  <Text style={[Typography.labelLg, styles.footerLink]}>Masuk</Text>
                </Pressable>
              </Link>
            </View>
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
