import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { colors, font } from '@/lib/theme';

type Variant =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'body'
  | 'small'
  | 'caption'
  | 'label';

type Tone = 'default' | 'muted' | 'faint' | 'accent' | 'danger' | 'success';

const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontSize: font.display, fontWeight: '800', letterSpacing: -0.8, lineHeight: 38 },
  h1: { fontSize: font.h1, fontWeight: '800', letterSpacing: -0.5, lineHeight: 32 },
  h2: { fontSize: font.h2, fontWeight: '700', letterSpacing: -0.3, lineHeight: 27 },
  h3: { fontSize: font.h3, fontWeight: '700', letterSpacing: -0.1, lineHeight: 23 },
  body: { fontSize: font.body, fontWeight: '500', lineHeight: 22 },
  small: { fontSize: font.small, fontWeight: '500', lineHeight: 19 },
  caption: { fontSize: font.tiny + 1, fontWeight: '500', lineHeight: 16 },
  label: {
    fontSize: font.tiny,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
};

const TONES: Record<Tone, string> = {
  default: colors.text,
  muted: colors.textMuted,
  faint: colors.textFaint,
  accent: colors.accent,
  danger: colors.danger,
  success: colors.success,
};

interface Props extends TextProps {
  variant?: Variant;
  tone?: Tone;
}

export function AppText({ variant = 'body', tone = 'default', style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[VARIANTS[variant], { color: TONES[tone] }, style]}
    />
  );
}
