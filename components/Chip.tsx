import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, font, radius, spacing } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { AppText } from './AppText';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  style?: ViewStyle;
  subtitle?: string;
}

export function Chip({ label, selected = false, onPress, icon, style, subtitle }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={() => {
        haptic('light');
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
    >
      {icon}
      <View style={styles.textWrap}>
        <AppText
          variant="small"
          tone={selected ? 'accent' : 'default'}
          style={styles.label}
        >
          {label}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone={selected ? 'accent' : 'faint'}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
  },
  selected: {
    backgroundColor: colors.accentSoft,
    borderColor: 'rgba(201,245,63,0.45)',
  },
  pressed: { opacity: 0.75 },
  textWrap: { gap: 1 },
  label: { fontSize: font.small, fontWeight: '600' },
});
