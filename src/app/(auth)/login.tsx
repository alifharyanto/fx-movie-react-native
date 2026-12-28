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

export default function LoginScreen() {
  const requestLoginOtp = useAuthStore((state) => state.requestLoginOtp);
  const verifyLoginOtp = useAuthStore((state) => state.verifyLoginOtp);

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [helpOpen, setHelpOpen] = useState(false);

  const [submitError, setSubmitError] = useState<string | undefined>();
  const [infoText, setInfoText] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const otpRefs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);

  const handleRequestOtp = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setSubmitError('Masukkan alamat email yang valid.');
      return;
    }
    if (!password) {
      setSubmitError('Kata sandi wajib diisi.');
      return;
    }

    setSubmitError(undefined);
    setInfoText(undefined);
    setLoading(true);
    try {
      const challenge = await requestLoginOtp(trimmedEmail, password);
      setChallengeId(challenge.challengeId);
      setEmailMasked(challenge.emailMasked || trimmedEmail);
      setOtpDigits(['', '', '', '', '', '']);
      setStep('otp');
      setInfoText('Kode verifikasi telah dikirim ke email.');
      setTimeout(() => otpRefs.current[0]?.focus(), 120);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Gagal mengirim kode OTP. Coba lagi.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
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

  const otpCode = otpDigits.join('');

  const handleVerifyOtp = async () => {
    if (otpCode.length !== 6) {
      setSubmitError('Masukkan 6 digit kode OTP.');
      return;
    }
    setSubmitError(undefined);
    setLoading(true);
    try {
      await verifyLoginOtp(challengeId, otpCode);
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
        colors={['#4b0b0f', '#2b0609', '#0d0304', '#000000']}
        locations={[0, 0.28, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Netflix-style minimal header */}
        <View style={styles.headerBar}>
          <View style={styles.brandRow}>
            <BrandFMark size={26} />
            <Text style={styles.brandText}>{APP_INFO.appName.toUpperCase()}</Text>
          </View>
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
            <View style={styles.formWrap}>
              {step === 'credentials' ? (
                <>
                  <View style={styles.headingBlock}>
                    <Text style={styles.title}>Masukkan infomu untuk masuk</Text>
                    <View style={styles.subRow}>
                      <Text style={styles.subtitle}>Atau, </Text>
                      <Link href="/(auth)/register" asChild>
                        <Pressable hitSlop={8}>
                          <Text style={styles.subLink}>mulai dengan akun baru.</Text>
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
                      value={email}
                      onChangeText={(t) => {
                        setEmail(t);
                        if (submitError) setSubmitError(undefined);
                      }}
                      placeholder="Email"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                      style={styles.input}
                    />
                    <TextInput
                      value={password}
                      onChangeText={(t) => {
                        setPassword(t);
                        if (submitError) setSubmitError(undefined);
                      }}
                      placeholder="Kata sandi"
                      placeholderTextColor="#9CA3AF"
                      secureTextEntry
                      autoComplete="current-password"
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
                      <View style={styles.helpBody}>
                        <Link href="/(auth)/register" asChild>
                          <Pressable hitSlop={6}>
                            <Text style={styles.helpLink}>
                              Belum punya akun? Daftar akun baru
                            </Text>
                          </Pressable>
                        </Link>
                        <Text style={styles.helpMuted}>
                          Bantuan: {APP_INFO.contactEmail}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.title}>
                    Masukkan kode yang kami kirimkan ke email
                  </Text>

                  <View style={styles.emailStrip}>
                    <Text style={styles.emailStripText} numberOfLines={1}>
                      {emailMasked || email}
                    </Text>
                    <Pressable
                      onPress={() => {
                        setStep('credentials');
                        setOtpDigits(['', '', '', '', '', '']);
                        setSubmitError(undefined);
                        setInfoText(undefined);
                      }}
                      hitSlop={8}
                    >
                      <Text style={styles.changeLink}>Ubah</Text>
                    </Pressable>
                  </View>

                  {submitError ? (
                    <View style={styles.errorBox}>
                      <Text style={styles.errorText}>{submitError}</Text>
                    </View>
                  ) : null}

                  {infoText ? <Text style={styles.infoText}>{infoText}</Text> : null}

                  <View style={styles.otpRow}>
                    {otpDigits.map((digit, idx) => (
                      <TextInput
                        key={idx}
                        ref={(el) => {
                          otpRefs.current[idx] = el;
                        }}
                        value={digit}
                        onChangeText={(txt) => handleOtpChange(idx, txt)}
                        onKeyPress={({ nativeEvent }) => {
                          if (nativeEvent.key === 'Backspace' && !digit && idx > 0) {
                            otpRefs.current[idx - 1]?.focus();
                          }
                        }}
                        keyboardType="number-pad"
                        maxLength={6}
                        style={styles.otpBox}
                        selectionColor="#E50914"
                      />
                    ))}
                  </View>

                  <View style={styles.otpHint}>
                    <Text style={styles.helpMuted}>
                      Kode ini akan kedaluwarsa dalam 10 menit.
                    </Text>
                    <View style={styles.subRow}>
                      <Text style={styles.helpMuted}>Tidak menerima kode? </Text>
                      <Pressable
                        disabled={loading}
                        onPress={() => void handleRequestOtp()}
                        hitSlop={6}
                      >
                        <Text style={styles.resendLink}>Kirim ulang kode.</Text>
                      </Pressable>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => void handleVerifyOtp()}
                    disabled={loading || otpCode.length !== 6}
                    style={({ pressed }) => [
                      styles.ctaBtn,
                      (loading || otpCode.length !== 6) && { opacity: 0.5 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.ctaText}>Verifikasi & Masuk</Text>
                    )}
                  </Pressable>
                </>
              )}
            </View>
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
    justifyContent: 'center',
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
  ctaBtn: {
    height: 48,
    borderRadius: 6,
    backgroundColor: '#E50914',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  errorBox: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.45)',
    backgroundColor: 'rgba(127,29,29,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: { fontSize: 13, color: '#FECACA' },
  infoText: { fontSize: 12, color: '#86EFAC' },
  helpSection: { paddingTop: 4, gap: 10 },
  helpToggle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  helpToggleText: { fontSize: 14, fontWeight: '500', color: '#E5E7EB' },
  helpBody: { gap: 6 },
  helpLink: { fontSize: 13, color: '#FFFFFF', textDecorationLine: 'underline' },
  helpMuted: { fontSize: 12, color: '#9CA3AF' },
  emailStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  emailStripText: { flex: 1, fontSize: 14, fontWeight: '500', color: '#F3F4F6' },
  changeLink: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E5E7EB',
    textDecorationLine: 'underline',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  otpBox: {
    flex: 1,
    height: 54,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    backgroundColor: 'rgba(30,26,28,0.86)',
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  otpHint: { gap: 4 },
  resendLink: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    textDecorationLine: 'underline',
  },
});
