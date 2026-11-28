import React, { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { colors, font, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';

interface Props extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  right?: React.ReactNode;
  containerStyle?: ViewStyle;
}

export function Input({
  label,
  error,
  hint,
  right,
  containerStyle,
  onFocus,
  onBlur,
  style,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? (
        <AppText variant="label" tone="muted" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View
        style={[
          styles.field,
          focused && styles.focused,
          error ? styles.fieldError : null,
        ]}
      >
        <TextInput
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          placeholderTextColor={colors.textFaint}
          style={[styles.input, rest.multiline && styles.multiline, style]}
          selectionColor={colors.accent}
          accessibilityLabel={label ?? rest.placeholder}
        />
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {error ? (
        <AppText variant="small" tone="danger" style={styles.helper}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" tone="faint" style={styles.helper}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { marginLeft: 2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  focused: {
    borderColor: colors.accent,
    backgroundColor: colors.card,
  },
  fieldError: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: font.body,
    fontWeight: '500',
    paddingVertical: 14,
    outlineStyle: 'none',
  } as never,
  multiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  right: { marginLeft: spacing.sm },
  helper: { marginLeft: 2 },
});
