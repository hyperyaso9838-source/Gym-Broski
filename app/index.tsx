import React from 'react';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Activity } from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Skeleton } from '@/components/Skeleton';

function BootScreen() {
  return (
    <View style={styles.boot}>
      <View style={styles.logo}>
        <Activity color={colors.onAccent} size={30} strokeWidth={2.6} />
      </View>
      <AppText variant="h2" style={styles.brand}>
        Forge
      </AppText>
      <AppText variant="small" tone="muted" style={styles.tagline}>
        Training, nutrition, and recovery in one place.
      </AppText>
      <View style={styles.skeletonWrap}>
        <Skeleton height={84} borderRadius={radius.lg} />
        <Skeleton height={120} borderRadius={radius.lg} />
      </View>
    </View>
  );
}

export default function Index() {
  const { ready, session, data } = useApp();

  if (!ready) return <BootScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!data.profile) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  brand: { letterSpacing: -0.4 },
  tagline: { textAlign: 'center' },
  skeletonWrap: {
    width: '100%',
    maxWidth: 420,
    gap: spacing.md,
    marginTop: spacing.xxl,
  },
});
