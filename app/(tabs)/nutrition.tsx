import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import {
  Droplets,
  Minus,
  Plus,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { colors, font, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { ProgressRing } from '@/components/ProgressRing';
import { Button } from '@/components/Button';
import { PlanMissing } from '@/components/PlanMissing';
import { MEAL_TYPES, MealType } from '@/lib/types';
import { dateKey, formatNumber, friendlyDate } from '@/lib/utils';
import { haptic } from '@/lib/haptics';

function defaultMeal(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'Breakfast';
  if (hour < 16) return 'Lunch';
  if (hour < 21) return 'Dinner';
  return 'Snacks';
}

export default function NutritionScreen() {
  const { data, addWater, removeFood, showToast, ready } = useApp();
  const plan = data.plan;

  const today = dateKey();
  const logs = useMemo(
    () => data.foodLogs.filter((entry) => entry.dateKey === today),
    [data.foodLogs, today]
  );

  const consumed = useMemo(
    () =>
      logs.reduce(
        (acc, entry) => ({
          calories: acc.calories + entry.calories,
          protein: acc.protein + entry.protein,
          carbs: acc.carbs + entry.carbs,
          fat: acc.fat + entry.fat,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [logs]
  );

  const week = useMemo(() => {
    const days: { key: string; label: string; total: number; isToday: boolean }[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      const key = dateKey(date);
      const total = data.foodLogs
        .filter((entry) => entry.dateKey === key)
        .reduce((sum, entry) => sum + entry.calories, 0);
      days.push({
        key,
        label: date.toLocaleDateString(undefined, { weekday: 'narrow' }),
        total,
        isToday: offset === 0,
      });
    }
    return days;
  }, [data.foodLogs]);

  const weekAverage = Math.round(
    week.reduce((sum, day) => sum + day.total, 0) / week.length
  );

  if (!plan) {
    if (ready) return <PlanMissing />;
    return (
      <Screen>
        <Skeleton width={180} height={30} />
        <Skeleton height={250} borderRadius={radius.xl} style={{ marginTop: spacing.xl }} />
        <Skeleton height={110} borderRadius={radius.lg} style={{ marginTop: spacing.lg }} />
        <Skeleton height={180} borderRadius={radius.lg} style={{ marginTop: spacing.lg }} />
      </Screen>
    );
  }

  const remaining = plan.calorieTarget - consumed.calories;
  const calorieProgress = consumed.calories / plan.calorieTarget;
  const over = remaining < 0;

  const openSearch = (meal: MealType) => {
    haptic('light');
    router.push({ pathname: '/food-search', params: { meal } });
  };

  const handleRemove = (id: string, name: string) => {
    haptic('light');
    removeFood(id);
    showToast(`${name} removed.`, 'info');
  };

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <AppText variant="caption" tone="muted">
            {friendlyDate()}
          </AppText>
          <AppText variant="h1">Nutrition</AppText>
        </View>
        <Button
          label="Add food"
          size="sm"
          fullWidth={false}
          onPress={() => openSearch(defaultMeal())}
          icon={<Plus size={16} color={colors.onAccent} />}
        />
      </View>

      <Card style={styles.ringCard}>
        <View style={styles.calorieRingWrap}>
          <ProgressRing
            size={176}
            strokeWidth={13}
            progress={calorieProgress}
            color={over ? colors.danger : colors.accent}
            trackColor={colors.cardHigh}
          >
            <AppText variant="caption" tone={over ? 'danger' : 'muted'}>
              {over ? 'Over budget' : 'Remaining'}
            </AppText>
            <AppText
              variant="display"
              tone={over ? 'danger' : 'default'}
              style={styles.calorieValue}
            >
              {formatNumber(Math.abs(remaining))}
            </AppText>
            <AppText variant="caption" tone="faint">
              kcal
            </AppText>
          </ProgressRing>
        </View>

        <View style={styles.consumedRow}>
          <View style={styles.consumedItem}>
            <AppText variant="caption" tone="faint">
              Eaten
            </AppText>
            <AppText variant="h3" style={styles.consumedValue}>
              {formatNumber(consumed.calories)}
            </AppText>
          </View>
          <View style={styles.consumedDivider} />
          <View style={styles.consumedItem}>
            <AppText variant="caption" tone="faint">
              Target
            </AppText>
            <AppText variant="h3" style={styles.consumedValue}>
              {formatNumber(plan.calorieTarget)}
            </AppText>
          </View>
          <View style={styles.consumedDivider} />
          <View style={styles.consumedItem}>
            <AppText variant="caption" tone="faint">
              Left
            </AppText>
            <AppText variant="h3" tone={over ? 'danger' : 'accent'} style={styles.consumedValue}>
              {formatNumber(Math.max(0, remaining))}
            </AppText>
          </View>
        </View>

        <View style={styles.macroRings}>
          <MacroRing
            label="Protein"
            value={consumed.protein}
            target={plan.macros.protein}
            color={colors.protein}
          />
          <MacroRing
            label="Carbs"
            value={consumed.carbs}
            target={plan.macros.carbs}
            color={colors.carbs}
          />
          <MacroRing
            label="Fat"
            value={consumed.fat}
            target={plan.macros.fat}
            color={colors.fat}
          />
        </View>
      </Card>

      <Card style={styles.waterCard}>
        <View style={styles.waterLeft}>
          <View style={styles.waterIcon}>
            <Droplets size={18} color={colors.carbs} />
          </View>
          <View>
            <AppText variant="small" style={styles.waterTitle}>
              Hydration
            </AppText>
            <AppText variant="caption" tone="faint">
              {data.water} of {plan.hydrationTarget} glasses
            </AppText>
          </View>
        </View>
        <View style={styles.waterControls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove a glass of water"
            onPress={() => {
              haptic('light');
              addWater(-1);
            }}
            style={styles.waterButton}
          >
            <Minus size={16} color={colors.textMuted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a glass of water"
            onPress={() => {
              haptic('light');
              addWater(1);
            }}
            style={[styles.waterButton, styles.waterButtonAdd]}
          >
            <Plus size={16} color={colors.carbs} />
          </Pressable>
        </View>
      </Card>

      <Card style={styles.weekCard}>
        <View style={styles.weekHeader}>
          <View style={styles.weekHeaderText}>
            <AppText variant="h3">This week</AppText>
            <AppText variant="caption" tone="faint">
              Avg {formatNumber(weekAverage)} kcal / day
            </AppText>
          </View>
          <AppText variant="caption" tone="faint">
            Target {formatNumber(plan.calorieTarget)}
          </AppText>
        </View>
        <View style={styles.weekChart}>
          {week.map((day) => {
            const ratio = plan.calorieTarget > 0 ? day.total / plan.calorieTarget : 0;
            const barHeight = Math.max(4, Math.min(1.15, ratio) * 72);
            const over = day.total > plan.calorieTarget;
            return (
              <View key={day.key} style={styles.weekCol}>
                <View style={styles.weekBarTrack}>
                  <View
                    style={[
                      styles.weekBar,
                      {
                        height: barHeight,
                        backgroundColor: over
                          ? colors.danger
                          : day.isToday
                            ? colors.accent
                            : colors.accentDim,
                      },
                    ]}
                  />
                </View>
                <AppText
                  variant="caption"
                  tone={day.isToday ? 'accent' : 'faint'}
                  style={styles.weekDay}
                >
                  {day.label}
                </AppText>
              </View>
            );
          })}
        </View>
      </Card>

      <View style={styles.mealsHeader}>
        <AppText variant="h3">Meals</AppText>
        <AppText variant="caption" tone="faint">
          {logs.length} item{logs.length === 1 ? '' : 's'} logged
        </AppText>
      </View>

      <View style={styles.mealSections}>
        {MEAL_TYPES.map((meal) => {
          const entries = logs.filter((entry) => entry.meal === meal);
          const kcal = entries.reduce((sum, entry) => sum + entry.calories, 0);
          return (
            <Card key={meal} style={styles.mealCard}>
              <View style={styles.mealHeader}>
                <View style={styles.mealHeaderLeft}>
                  <View style={styles.mealDot} />
                  <AppText variant="h3" style={styles.mealTitle}>
                    {meal}
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    {kcal} kcal
                  </AppText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Add food to ${meal}`}
                  onPress={() => openSearch(meal)}
                  style={styles.mealAdd}
                  hitSlop={6}
                >
                  <Plus size={17} color={colors.accent} />
                </Pressable>
              </View>

              {entries.length === 0 ? (
                <Pressable
                  onPress={() => openSearch(meal)}
                  style={styles.mealEmpty}
                  accessibilityRole="button"
                  accessibilityLabel={`Log your first ${meal} item`}
                >
                  <UtensilsCrossed size={16} color={colors.textFaint} />
                  <AppText variant="caption" tone="faint">
                    Nothing logged — tap to add
                  </AppText>
                </Pressable>
              ) : (
                <View style={styles.entryList}>
                  {entries.map((entry, index) => (
                    <View
                      key={entry.id}
                      style={[styles.entryRow, index > 0 && styles.entryBorder]}
                    >
                      <View style={styles.entryText}>
                        <AppText variant="small" style={styles.entryName} numberOfLines={1}>
                          {entry.name}
                        </AppText>
                        <AppText variant="caption" tone="faint" numberOfLines={1}>
                          {entry.serving} · {entry.protein}P / {entry.carbs}C / {entry.fat}F
                        </AppText>
                      </View>
                      <AppText variant="small" style={styles.entryKcal}>
                        {entry.calories}
                      </AppText>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${entry.name}`}
                        onPress={() => handleRemove(entry.id, entry.name)}
                        style={styles.deleteButton}
                        hitSlop={8}
                      >
                        <Trash2 size={15} color={colors.textFaint} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

function MacroRing({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const progress = target > 0 ? value / target : 0;
  const left = Math.max(0, Math.round(target - value));
  return (
    <View style={styles.macroRingItem}>
      <ProgressRing size={88} strokeWidth={7} progress={progress} color={color}>
        <AppText variant="h3" style={styles.macroRingValue}>
          {left}
        </AppText>
        <AppText variant="caption" tone="faint" style={styles.macroRingUnit}>
          g left
        </AppText>
      </ProgressRing>
      <AppText variant="caption" tone="muted" style={styles.macroRingLabel}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  headerText: { gap: 2, flex: 1 },
  ringCard: {
    marginTop: spacing.xl,
    alignItems: 'center',
    gap: spacing.lg,
  },
  calorieRingWrap: { alignItems: 'center' },
  calorieValue: { fontVariant: ['tabular-nums'], fontSize: 34, lineHeight: 40 },
  consumedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  consumedItem: { flex: 1, alignItems: 'center', gap: 2 },
  consumedValue: { fontVariant: ['tabular-nums'], fontSize: 17 },
  consumedDivider: { width: 1, height: 26, backgroundColor: colors.border },
  macroRings: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    justifyContent: 'space-around',
  },
  macroRingItem: { alignItems: 'center', gap: spacing.xs },
  macroRingValue: { fontVariant: ['tabular-nums'], fontSize: 16 },
  macroRingUnit: { fontSize: 9, marginTop: -1 },
  macroRingLabel: { fontWeight: '600' },
  waterCard: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  waterLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  waterIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(91,168,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterTitle: { fontWeight: '700' },
  waterControls: { flexDirection: 'row', gap: spacing.sm },
  waterButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterButtonAdd: {
    backgroundColor: 'rgba(91,168,255,0.12)',
    borderColor: 'rgba(91,168,255,0.25)',
  },
  weekCard: { marginTop: spacing.md, gap: spacing.md },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  weekHeaderText: { gap: 2 },
  weekChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  weekCol: { flex: 1, alignItems: 'center', gap: spacing.xs },
  weekBarTrack: {
    height: 80,
    justifyContent: 'flex-end',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  weekBar: { width: 16, borderRadius: 5 },
  weekDay: { fontSize: 10, fontWeight: '700' },
  mealsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  mealSections: { gap: spacing.md },
  mealCard: { gap: spacing.md },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mealHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  mealDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  mealTitle: { fontSize: font.body + 1 },
  mealAdd: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  entryList: { gap: 0 },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  entryBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  entryText: { flex: 1, gap: 2 },
  entryName: { fontWeight: '600' },
  entryKcal: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  deleteButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
});
