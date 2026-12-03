import React from 'react';
import { Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '@/lib/store';
import { colors, font, radius, spacing } from '@/lib/theme';
import { BroskiLogo } from '@/components/BroskiLogo';
import { Skeleton } from '@/components/Skeleton';

function BootScreen() {
  return (
    <View style={styles.boot}>
      <BroskiLogo size={78} />
      <Text style={styles.brand}>GYM BROSKI</Text>
      <Text style={styles.tagline}>
        Training, nutrition, and recovery in one place.
      </Text>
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
  brand: {
    color: colors.text,
    fontSize: font.h2,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  tagline: {
    color: colors.textMuted,
    fontSize: font.small,
    fontWeight: '500',
    textAlign: 'center',
  },
  skeletonWrap: {
    width: '100%',
    maxWidth: 420,
    gap: spacing.md,
    marginTop: spacing.xxl,
  },
});
