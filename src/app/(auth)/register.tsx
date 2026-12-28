import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import React, { useRef, useState } from 'react';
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
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';
import { ApiError } from '@/services/api';
import { useAuthStore } from '@/store/authStore';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen() {
  const requestRegisterOtp = useAuthStore((state) => state.requestRegisterOtp);
  const verifyRegisterOtp = useAuthStore((state) => state.verifyRegisterOtp);

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [helpOpen, setHelpOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [infoMessage, setInfoMessage] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const otpRefs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);

  const handleRequestOtp = async () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length < 2) {
      setSubmitError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setSubmitError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 8) {
      setSubmitError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setSubmitError(undefined);
    setInfoMessage(undefined);
    setLoading(true);
    try {
      const res = await requestRegisterOtp(trimmedName, trimmedEmail, password);
      setChallengeId(res.challengeId);
      setEmailMasked(res.emailMasked || trimmedEmail);
      setOtpDigits(['', '', '', '', '', '']);
      setStep('otp');
      setInfoMessage('Kode verifikasi 6 digit telah dikirim ke email kamu.');
      setTimeout(() => otpRefs.current[0]?.focus(), 120);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim kode OTP. Periksa koneksi ke server.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6 && index + i < 6; i++) {
        next[index + i] = digits[i] ?? '';
      }
      setOtpDigits(next);
      otpRefs.current[Math.min(5, index + digits.length)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = digits.slice(-1);
    setOtpDigits(next);
    if (digits && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const otpValue = otpDigits.join('');

  const handleVerifyOtp = async () => {
    if (otpValue.length !== 6) {
      setSubmitError('Masukkan 6 digit kode OTP.');
      return;
    }
    setSubmitError(undefined);
    setLoading(true);
    try {
      await verifyRegisterOtp(challengeId, otpValue);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Kode OTP tidak valid.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#4b0b0f', '#2b0609', '#0d0304', '#000000']}
        locations={[0, 0.28, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.headerBar}>
          <View style={styles.brandRow}>
            <BrandFMark size={26} />
            <Text style={styles.brandText}>{APP_INFO.appName.toUpperCase()}</Text>
          </View>

          <Link href="/(auth)/login" asChild>
            <Pressable style={styles.signInPill} hitSlop={8}>
              <Text style={styles.signInPillText}>Masuk</Text>
            </Pressable>
          </Link>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {step === 'form' ? (
              <View style={styles.formWrap}>
                <View style={styles.headingBlock}>
                  <Text style={styles.title}>Buat akun barumu</Text>
                  <View style={styles.subRow}>
                    <Text style={styles.subtitle}>Sudah punya akun? </Text>
                    <Link href="/(auth)/login" asChild>
                      <Pressable hitSlop={8}>
                        <Text style={styles.subLink}>Masuk di sini.</Text>
                      </Pressable>
                    </Link>
                  </View>
                </View>

                {submitError ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{submitError}</Text>
                  </View>
                ) : null}

                <View style={styles.inputs}>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Nama lengkap"
                    placeholderTextColor="#9CA3AF"
                    autoComplete="name"
                    style={styles.input}
                  />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="Email"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    style={styles.input}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Kata sandi (min. 8 karakter)"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry
                    autoComplete="new-password"
                    style={styles.input}
                  />
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Ulangi kata sandi"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry
                    autoComplete="new-password"
                    style={styles.input}
                  />
                </View>

                <Pressable
                  onPress={() => void handleRequestOtp()}
                  disabled={loading}
                  style={({ pressed }) => [
                    styles.ctaBtn,
                    loading && { opacity: 0.65 },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.ctaText}>Lanjutkan</Text>
                  )}
                </Pressable>

                <View style={styles.helpSection}>
                  <Pressable
                    onPress={() => setHelpOpen((o) => !o)}
                    style={styles.helpToggle}
                  >
                    <Text style={styles.helpToggleText}>Dapatkan Bantuan</Text>
                    <Ionicons
                      name={helpOpen ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color="#E5E7EB"
                    />
                  </Pressable>
                  {helpOpen ? (
                    <Text style={styles.helpMuted}>
                      Kami akan mengirimkan kode OTP 6 digit ke emailmu untuk memastikan akun aktif dan aman.
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : (
              <View style={styles.formWrap}>
                <Text style={styles.title}>Masukkan kode verifikasi yang kami kirimkan</Text>

                <View style={styles.emailStrip}>
                  <Text style={styles.emailStripText} numberOfLines={1}>
                    {emailMasked || email}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setStep('form');
                      setOtpDigits(['', '', '', '', '', '']);
                      setSubmitError(undefined);
                      setInfoMessage(undefined);
                    }}
                    hitSlop={8}
                  >
                    <Text style={styles.changeLink}>Ubah</Text>
                  </Pressable>
                </View>

                {infoMessage ? (
                  <View style={styles.infoBox}>
                    <Text style={styles.infoText}>{infoMessage}</Text>
                  </View>
                ) : null}

                {submitError ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{submitError}</Text>
                  </View>
                ) : null}

                <View style={styles.otpRow}>
                  {otpDigits.map((digit, i) => (
                    <TextInput
                      key={i}
                      ref={(el) => {
                        otpRefs.current[i] = el;
                      }}
                      value={digit}
                      onChangeText={(val) => handleOtpChange(i, val)}
                      onKeyPress={({ nativeEvent }) => handleOtpKeyPress(i, nativeEvent.key)}
                      keyboardType="number-pad"
                      maxLength={6}
                      textContentType="oneTimeCode"
                      style={styles.otpBox}
                    />
                  ))}
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.helpMuted}>Kode ini akan kedaluwarsa dalam 10 menit.</Text>
                  <View style={styles.subRow}>
                    <Text style={styles.helpMuted}>Tidak menerima kode? </Text>
                    <Pressable disabled={loading} onPress={() => void handleRequestOtp()} hitSlop={8}>
                      <Text style={styles.subLink}>Kirim ulang kode.</Text>
                    </Pressable>
                  </View>
                </View>

                <Pressable
                  onPress={() => void handleVerifyOtp()}
                  disabled={loading || otpValue.length !== 6}
                  style={({ pressed }) => [
                    styles.ctaBtn,
                    (loading || otpValue.length !== 6) && { opacity: 0.55 },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.ctaText}>Verifikasi & Buat Akun</Text>
                  )}
                </Pressable>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  headerBar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#E50914',
    letterSpacing: -0.4,
  },
  signInPill: {
    borderRadius: 5,
    backgroundColor: '#E50914',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  signInPillText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  formWrap: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    gap: 18,
  },
  headingBlock: { gap: 8 },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  subRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  subtitle: { fontSize: 14, color: '#D1D5DB' },
  subLink: { fontSize: 14, color: '#FFFFFF', textDecorationLine: 'underline' },
  inputs: { gap: 12, marginTop: 4 },
  input: {
    height: 52,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(30,26,28,0.82)',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#FFFFFF',
  },
  emailStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  emailStripText: { flex: 1, fontSize: 14, color: '#F3F4F6', fontWeight: '500' },
  changeLink: { fontSize: 12, color: '#FFFFFF', fontWeight: '600', textDecorationLine: 'underline' },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  otpBox: {
    flex: 1,
    height: 56,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(30,26,28,0.85)',
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  ctaBtn: {
    height: 48,
    borderRadius: 6,
    backgroundColor: '#E50914',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  infoBox: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.35)',
    backgroundColor: 'rgba(6,78,59,0.5)',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  infoText: { fontSize: 13, color: '#A7F3D0' },
  errorBox: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.45)',
    backgroundColor: 'rgba(127,29,29,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: { fontSize: 13, color: '#FECACA' },
  helpSection: { paddingTop: 4, gap: 8 },
  helpToggle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  helpToggleText: { fontSize: 14, fontWeight: '500', color: '#E5E7EB' },
  helpMuted: { fontSize: 12, color: '#9CA3AF', lineHeight: 18 },
});
