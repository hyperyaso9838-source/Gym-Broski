import React from 'react';
import { Link, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Compass } from 'lucide-react-native';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={styles.container}>
        <View style={styles.icon}>
          <Compass size={26} color={colors.accent} />
        </View>
        <AppText variant="h2" style={styles.title}>
          This screen doesn’t exist
        </AppText>
        <AppText variant="small" tone="muted" style={styles.text}>
          The link may be out of date. Head back to your plan and keep training.
        </AppText>
        <Link href="/" style={styles.link}>
          <AppText variant="small" tone="accent" style={styles.linkText}>
            Go to home
          </AppText>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    backgroundColor: colors.bg,
  },
  icon: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  title: { textAlign: 'center' },
  text: { textAlign: 'center', maxWidth: 320, lineHeight: 20 },
  link: {
    marginTop: spacing.md,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  linkText: { fontWeight: '700' },
});
