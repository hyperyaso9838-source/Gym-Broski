import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { ArrowLeft, Check, KeyRound, Mail, X } from 'lucide-react-native';
import { colors, font, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Input } from './Input';
import { haptic } from '@/lib/haptics';
import {
  supabaseSendReset,
  supabaseUpdatePassword,
  supabaseVerifyRecovery,
} from '@/lib/supabaseAuth';

type Step = 'email' | 'code' | 'done';

interface Props {
  visible: boolean;
  initialEmail?: string;
  onClose: () => void;
  onEmailChanged?: (email: string) => void;
}

export function ForgotPasswordModal({ visible, initialEmail, onClose, onEmailChanged }: Props) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(initialEmail ?? '');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const reset = () => {
    setStep('email');
    setToken('');
    setPassword('');
    setConfirm('');
    setError('');
    setNotice('');
    setBusy(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const sendLink = async () => {
    setError('');
    setBusy(true);
    try {
      const result = await supabaseSendReset(email);
      if (!result.ok) {
        setError(result.error ?? 'Could not send the reset link.');
        haptic('error');
        return;
      }
      haptic('success');
      onEmailChanged?.(email.trim().toLowerCase());
      setNotice(
        `If an account exists for ${email.trim()}, a reset email is on its way. Paste the code — or the whole reset link — below to set a new password.`
      );
      setStep('code');
    } finally {
      setBusy(false);
    }
  };

  const applyCode = async () => {
    setError('');
    if (password.length < 6) {
      setError('Use at least 6 characters for your new password.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const verified = await supabaseVerifyRecovery(email, token);
      if (!verified.ok || !verified.session) {
        setError(verified.error ?? 'That code is invalid or has expired.');
        haptic('error');
        return;
      }
      const updated = await supabaseUpdatePassword(
        verified.session.access_token,
        password
      );
      if (!updated.ok) {
        setError(updated.error ?? 'Could not update your password.');
        haptic('error');
        return;
      }
      haptic('success');
      onEmailChanged?.(email.trim().toLowerCase());
      setStep('done');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          style={styles.avoid}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.card}>
            <View style={styles.header}>
              <View style={styles.headerIcon}>
                <KeyRound size={18} color={colors.accent} />
              </View>
              <View style={styles.headerText}>
                <AppText variant="h3">Reset your password</AppText>
                <AppText variant="caption" tone="faint">
                  {step === 'done'
                    ? 'You are all set'
                    : 'We never lock you out — reset with a link or a code'}
                </AppText>
              </View>
              <Pressable
                onPress={close}
                accessibilityRole="button"
                accessibilityLabel="Close password reset"
                style={styles.close}
                hitSlop={8}
              >
                <X size={18} color={colors.textMuted} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.body}
            >
              {step === 'email' ? (
                <>
                  <AppText variant="small" tone="muted" style={styles.help}>
                    Enter the email on your account and we’ll send a password reset
                    link from Supabase. You can then paste the code or the full link
                    on the next step — no deep links required.
                  </AppText>
                  <Input
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    inputMode="email"
                    autoComplete="email"
                    textContentType="emailAddress"
                  />
                  {error ? (
                    <AppText variant="small" tone="danger">
                      {error}
                    </AppText>
                  ) : null}
                  <Button
                    label="Send Reset Link"
                    onPress={sendLink}
                    loading={busy}
                    icon={<Mail size={16} color={colors.onAccent} />}
                  />
                  <Pressable
                    onPress={() => {
                      setError('');
                      setStep('code');
                    }}
                    accessibilityRole="button"
                    style={styles.switchLink}
                  >
                    <AppText variant="caption" tone="accent" style={styles.switchText}>
                      I already have a reset code
                    </AppText>
                  </Pressable>
                </>
              ) : null}

              {step === 'code' ? (
                <>
                  {notice ? (
                    <View style={styles.noticeBox}>
                      <AppText variant="caption" tone="muted" style={styles.noticeText}>
                        {notice}
                      </AppText>
                    </View>
                  ) : null}
                  <Input
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    inputMode="email"
                  />
                  <Input
                    label="Recovery code or reset link"
                    value={token}
                    onChangeText={setToken}
                    placeholder="Paste the code or the whole link from the email"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Input
                    label="New password"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="At least 6 characters"
                    secureTextEntry
                    autoCapitalize="none"
                  />
                  <Input
                    label="Confirm new password"
                    value={confirm}
                    onChangeText={setConfirm}
                    placeholder="Type it again"
                    secureTextEntry
                    autoCapitalize="none"
                  />
                  {error ? (
                    <AppText variant="small" tone="danger">
                      {error}
                    </AppText>
                  ) : null}
                  <Button label="Set New Password" onPress={applyCode} loading={busy} />
                  <View style={styles.rowBetween}>
                    <Pressable
                      onPress={() => {
                        setError('');
                        setStep('email');
                      }}
                      accessibilityRole="button"
                      style={styles.backLink}
                    >
                      <ArrowLeft size={13} color={colors.textMuted} />
                      <AppText variant="caption" tone="muted">
                        Resend link
                      </AppText>
                    </Pressable>
                    <Pressable
                      onPress={sendLink}
                      accessibilityRole="button"
                      disabled={busy}
                    >
                      <AppText variant="caption" tone="accent" style={styles.switchText}>
                        {busy ? 'Sending…' : 'Email me a code'}
                      </AppText>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {step === 'done' ? (
                <View style={styles.doneWrap}>
                  <View style={styles.doneIcon}>
                    <Check size={26} color={colors.onAccent} strokeWidth={3} />
                  </View>
                  <AppText variant="h3" style={styles.doneTitle}>
                    Password updated
                  </AppText>
                  <AppText variant="small" tone="muted" style={styles.help}>
                    Your new password is ready. Log in with {email.trim()} to sync
                    your plan, meals, and workouts.
                  </AppText>
                  <Button label="Back to log in" onPress={close} />
                </View>
              ) : null}
            </ScrollView>

            {busy ? (
              <View style={styles.busyOverlay} pointerEvents="none">
                <ActivityIndicator color={colors.accent} />
              </View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  avoid: { width: '100%', maxWidth: 460, alignItems: 'center' },
  card: {
    width: '100%',
    backgroundColor: colors.bgSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, gap: 1 },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { gap: spacing.md, paddingBottom: spacing.xs },
  help: { lineHeight: 19 },
  noticeBox: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.3)',
    padding: spacing.sm,
  },
  noticeText: { lineHeight: 17 },
  switchLink: { alignItems: 'center', paddingVertical: spacing.xs },
  switchText: { fontWeight: '700' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  doneWrap: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  doneIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: { textAlign: 'center' },
  busyOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,15,20,0.35)',
    borderRadius: radius.xl,
  },
  busyText: { fontSize: font.tiny },
});
