import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Flame, Target, X } from 'lucide-react-native';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Input } from './Input';
import { haptic } from '@/lib/haptics';
import { buildPlan } from '@/lib/nutrition';
import type { DailyTargets, Plan, Profile } from '@/lib/types';

interface Props {
  visible: boolean;
  profile: Profile;
  plan: Plan;
  onClose: () => void;
  onSave: (targets: DailyTargets) => void;
}

interface Fields {
  calorieTarget: string;
  protein: string;
  carbs: string;
  fat: string;
}

function toFields(targets: DailyTargets): Fields {
  return {
    calorieTarget: String(Math.round(targets.calorieTarget)),
    protein: String(Math.round(targets.protein)),
    carbs: String(Math.round(targets.carbs)),
    fat: String(Math.round(targets.fat)),
  };
}

/** Keeps only digits so the numeric pad can never produce junk input. */
function digits(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, 5);
}

export function EditTargetsModal({ visible, profile, plan, onClose, onSave }: Props) {
  const [fields, setFields] = useState<Fields>({
    calorieTarget: String(Math.round(plan.calorieTarget)),
    protein: String(Math.round(plan.macros.protein)),
    carbs: String(Math.round(plan.macros.carbs)),
    fat: String(Math.round(plan.macros.fat)),
  });
  const [error, setError] = useState('');

  const defaults = useMemo<DailyTargets>(() => {
    const base = buildPlan(profile);
    return {
      calorieTarget: base.calorieTarget,
      protein: base.macros.protein,
      carbs: base.macros.carbs,
      fat: base.macros.fat,
    };
  }, [profile]);

  // Re-seed the inputs from the live plan every time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setFields(toFields({
      calorieTarget: plan.calorieTarget,
      protein: plan.macros.protein,
      carbs: plan.macros.carbs,
      fat: plan.macros.fat,
    }));
    setError('');
  }, [visible, plan.calorieTarget, plan.macros.protein, plan.macros.carbs, plan.macros.fat]);

  const patch = (key: keyof Fields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: digits(value) }));
    setError('');
  };

  const save = () => {
    const parsed: DailyTargets = {
      calorieTarget: Number(fields.calorieTarget),
      protein: Number(fields.protein),
      carbs: Number(fields.carbs),
      fat: Number(fields.fat),
    };
    const values = [
      ['calorie budget', parsed.calorieTarget],
      ['protein', parsed.protein],
      ['carbs', parsed.carbs],
      ['fat', parsed.fat],
    ] as const;
    const invalid = values.find(([, value]) => !Number.isFinite(value) || value <= 0);
    if (invalid) {
      setError(`Enter a positive number for ${invalid[0]}.`);
      haptic('error');
      return;
    }
    haptic('success');
    onSave(parsed);
  };

  const resetToDefaults = () => {
    setFields(toFields(defaults));
    setError('');
    haptic('light');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismiss}
          onPress={onClose}
          accessibilityLabel="Close daily targets editor"
        />
        <KeyboardAvoidingView
          style={styles.avoid}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <View style={styles.headerIcon}>
                <Target size={18} color={colors.accent} />
              </View>
              <View style={styles.headerText}>
                <AppText variant="h3">Edit Daily Targets</AppText>
                <AppText variant="caption" tone="faint">
                  Fine-tune your daily numbers — workouts and meals stay untouched
                </AppText>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close daily targets editor"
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
              <Input
                label="Calorie budget"
                value={fields.calorieTarget}
                onChangeText={(value) => patch('calorieTarget', value)}
                keyboardType="numeric"
                inputMode="numeric"
                placeholder="e.g. 2200"
                right={
                  <View style={styles.unitIcon}>
                    <Flame size={14} color={colors.textFaint} />
                    <AppText variant="caption" tone="faint">
                      kcal
                    </AppText>
                  </View>
                }
              />

              <View style={styles.macroGrid}>
                <Input
                  label="Protein"
                  containerStyle={styles.macroHalf}
                  value={fields.protein}
                  onChangeText={(value) => patch('protein', value)}
                  keyboardType="numeric"
                  inputMode="numeric"
                  placeholder="0"
                  right={<AppText variant="caption" tone="faint">g</AppText>}
                />
                <Input
                  label="Carbs"
                  containerStyle={styles.macroHalf}
                  value={fields.carbs}
                  onChangeText={(value) => patch('carbs', value)}
                  keyboardType="numeric"
                  inputMode="numeric"
                  placeholder="0"
                  right={<AppText variant="caption" tone="faint">g</AppText>}
                />
              </View>

              <Input
                label="Fat"
                value={fields.fat}
                onChangeText={(value) => patch('fat', value)}
                keyboardType="numeric"
                inputMode="numeric"
                placeholder="0"
                right={<AppText variant="caption" tone="faint">g</AppText>}
              />

              {error ? (
                <AppText variant="small" tone="danger">
                  {error}
                </AppText>
              ) : (
                <AppText variant="caption" tone="faint" style={styles.hint}>
                  These custom values stay in place — including on other devices — until
                  you recalculate your plan.
                </AppText>
              )}

              <Button label="Save Targets" onPress={save} />
              <Button label="Cancel" variant="ghost" onPress={onClose} />

              <Pressable
                onPress={resetToDefaults}
                accessibilityRole="button"
                accessibilityLabel="Reset to plan defaults"
                style={styles.resetLink}
              >
                <AppText variant="caption" tone="accent" style={styles.resetText}>
                  Reset to Plan Defaults
                </AppText>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  dismiss: { flex: 1 },
  avoid: { width: '100%' },
  sheet: {
    maxHeight: '90%',
    backgroundColor: '#0D1117',
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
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
  body: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  macroGrid: { flexDirection: 'row', gap: spacing.md },
  macroHalf: { flex: 1 },
  unitIcon: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hint: { lineHeight: 17 },
  resetLink: { alignItems: 'center', paddingVertical: spacing.xs },
  resetText: { fontWeight: '700' },
});