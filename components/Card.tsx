import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, spacing } from '@/lib/theme';

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  padded?: boolean;
  tone?: 'default' | 'alt' | 'accent';
}

export function Card({ children, style, padded = true, tone = 'default' }: Props) {
  return (
    <View
      style={[
        styles.card,
        tone === 'alt' && styles.alt,
        tone === 'accent' && styles.accent,
        padded && styles.padded,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  alt: {
    backgroundColor: colors.cardAlt,
  },
  accent: {
    backgroundColor: colors.accentSoft,
    borderColor: 'rgba(201,245,63,0.28)',
  },
  padded: {
    padding: spacing.lg,
  },
});
