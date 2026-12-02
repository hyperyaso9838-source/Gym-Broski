import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Target } from 'lucide-react-native';
import { colors, radius } from '@/lib/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Screen } from './Screen';

export function PlanMissing() {
  return (
    <Screen>
      <View style={styles.wrap}>
        <View style={styles.icon}>
          <Target size={24} color={colors.accent} />
        </View>
        <AppText variant="h2" style={styles.title}>
          Let’s rebuild your plan
        </AppText>
        <AppText variant="small" tone="muted" style={styles.text}>
          Your saved plan is missing or out of date. Answer a few quick questions and
          we’ll recalculate your calories and macros. Your weekly plan stays yours to
          build.
        </AppText>
        <Button
          label="Rebuild my plan"
          onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { textAlign: 'center' },
  text: { textAlign: 'center', maxWidth: 320, lineHeight: 20, marginBottom: 6 },
});
