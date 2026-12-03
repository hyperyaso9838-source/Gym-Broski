import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Eye, EyeOff, Sparkles } from 'lucide-react-native';
import { BroskiLogo } from '@/components/BroskiLogo';
import { useApp } from '@/lib/store';
import { colors, font, layout, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Segmented } from '@/components/Segmented';
import { ForgotPasswordModal } from '@/components/ForgotPasswordModal';
import { haptic } from '@/lib/haptics';

type Mode = 'signin' | 'signup';

export default function AuthScreen() {
  const { signIn, signUp, enterDemo } = useApp();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
  };

  const submit = async () => {
    setError('');
    setLoading(true);
    try {
      const result =
        mode === 'signin'
          ? await signIn(email, password)
          : await signUp(name, email, password);
      if (!result.ok) {
        setError(result.error ?? 'Something went wrong. Try again.');
        haptic('error');
        return;
      }
      if (result.needsConfirmation) {
        haptic('success');
        setNotice(
          `Almost there! Check ${email.trim()} for a confirmation email from Supabase, then come back and log in.`
        );
        setMode('signin');
        return;
      }
      haptic('success');
      router.replace(result.hasProfile ? '/(tabs)' : '/onboarding');
    } catch {
      setError('Could not reach your account. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const startDemo = async () => {
    setError('');
    setDemoLoading(true);
    try {
      await enterDemo();
      haptic('success');
      router.replace('/(tabs)');
    } catch {
      setError('Could not load the demo. Try again.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.inner}>
            <View style={styles.brandRow}>
              <BroskiLogo size={38} />
              <AppText variant="h3" style={styles.brand}>
                GYM BROSKI
              </AppText>
            </View>

            <View style={styles.hero}>
              <AppText variant="display">Train with intent.</AppText>
              <AppText variant="body" tone="muted" style={styles.heroSub}>
                A personal plan, a global food tracker, and a zero-lag gym log — all
                on your device.
              </AppText>
            </View>

            <View style={styles.card}>
              <Segmented
                options={[
                  { label: 'Sign in', value: 'signin' },
                  { label: 'Create account', value: 'signup' },
                ]}
                value={mode}
                onChange={switchMode}
              />

              <View style={styles.fields}>
                {mode === 'signup' ? (
                  <Input
                    label="Name"
                    placeholder="Alex Carter"
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    autoComplete="name"
                    textContentType="name"
                    returnKeyType="next"
                  />
                ) : null}
                <Input
                  label="Email"
                  placeholder="you@example.com"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  inputMode="email"
                  returnKeyType="next"
                />
                <Input
                  label="Password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  textContentType={mode === 'signup' ? 'newPassword' : 'password'}
                  returnKeyType="go"
                  onSubmitEditing={submit}
                  right={
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      onPress={() => setShowPassword((v) => !v)}
                      hitSlop={10}
                    >
                      {showPassword ? (
                        <EyeOff color={colors.textMuted} size={19} />
                      ) : (
                        <Eye color={colors.textMuted} size={19} />
                      )}
                    </Pressable>
                  }
                />
                {mode === 'signin' ? (
                  <Pressable
                    onPress={() => {
                      setNotice('');
                      setForgotOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Forgot password?"
                    style={styles.forgotLink}
                    hitSlop={8}
                  >
                    <AppText variant="caption" tone="accent" style={styles.forgotText}>
                      Forgot Password?
                    </AppText>
                  </Pressable>
                ) : null}
              </View>

              {notice ? (
                <View style={styles.noticeBox} accessibilityRole="alert">
                  <AppText variant="small" tone="accent" style={styles.noticeText}>
                    {notice}
                  </AppText>
                </View>
              ) : null}

              {error ? (
                <View style={styles.errorBox} accessibilityRole="alert">
                  <AppText variant="small" tone="danger">
                    {error}
                  </AppText>
                </View>
              ) : null}

              <Button
                label={mode === 'signin' ? 'Sign in' : 'Create my account'}
                onPress={submit}
                loading={loading}
                size="lg"
              />
              <AppText variant="caption" tone="faint" style={styles.terms}>
                {mode === 'signin'
                  ? 'New here? Create an account and build your plan in under a minute.'
                  : 'Your plan, meals, and workouts sync securely to your account so they follow you to any device.'}
              </AppText>
            </View>

            <View style={styles.divider}>
              <View style={styles.line} />
              <AppText variant="caption" tone="faint">
                or
              </AppText>
              <View style={styles.line} />
            </View>

            <Button
              label={demoLoading ? 'Loading demo…' : 'Explore demo mode'}
              onPress={startDemo}
              variant="secondary"
              size="lg"
              loading={demoLoading}
              icon={<Sparkles color={colors.accent} size={18} />}
            />
            <AppText variant="caption" tone="faint" style={styles.demoNote}>
              Jump straight in with a sample plan, meals, and two completed workouts.
            </AppText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ForgotPasswordModal
        visible={forgotOpen}
        initialEmail={email}
        onClose={() => setForgotOpen(false)}
        onEmailChanged={(next) => {
          setEmail(next);
          setError('');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: layout.screenPadding,
  },
  inner: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    gap: spacing.xl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { letterSpacing: -0.2 },
  hero: { gap: spacing.sm },
  heroSub: { lineHeight: 22, maxWidth: 380 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  fields: { gap: spacing.lg },
  forgotLink: { alignSelf: 'flex-end', marginTop: -spacing.xs },
  forgotText: { fontWeight: '700' },
  noticeBox: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.3)',
  },
  noticeText: { lineHeight: 17 },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,97,97,0.25)',
  },
  terms: { textAlign: 'center', lineHeight: 16, marginTop: -spacing.xs },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  demoNote: {
    textAlign: 'center',
    lineHeight: 16,
    marginTop: -spacing.sm,
    fontSize: font.tiny,
  },
});
