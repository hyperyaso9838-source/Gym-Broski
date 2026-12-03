import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Dumbbell,
  Flame,
  Moon,
  Pencil,
  Play,
  Plus,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  UtensilsCrossed,
} from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { PlanMissing } from '@/components/PlanMissing';
import { WeeklyPlanBuilder } from '@/components/WeeklyPlanBuilder';
import { ExerciseLog, MealType, WorkoutDay } from '@/lib/types';
import { formatNumber, todayIndex, uid, friendlyDate, dateKey } from '@/lib/utils';
import { haptic } from '@/lib/haptics';

const MEAL_ICON: Record<MealType, string> = {
  Breakfast: 'B',
  Lunch: 'L',
  Dinner: 'D',
  Snacks: 'S',
};

const INJURY_LABEL: Record<string, string> = {
  knee: 'Knees',
  lower_back: 'Lower back',
  shoulder: 'Shoulders',
  wrist: 'Wrists',
  ankle: 'Ankles',
  neck: 'Neck',
};

const DIET_LABEL: Record<string, string> = {
  none: 'No diet preference',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  pescatarian: 'Pescatarian',
  halal: 'Halal',
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function estimateMinutes(day: WorkoutDay): number {
  if (day.isRest) return 0;
  const seconds = day.exercises.reduce(
    (total, ex) => total + ex.sets * (ex.restSec + 40),
    0
  );
  return Math.max(15, Math.round(seconds / 60));
}

export default function PlanScreen() {
  const { data, session, startWorkout, logPlannedMeal, showToast, ready } = useApp();
  const [expanded, setExpanded] = useState<number | null>(todayIndex());
  const [planBuilderOpen, setPlanBuilderOpen] = useState(false);

  const today = todayIndex();
  const profile = data.profile;
  const plan = data.plan;
  const workout = plan?.workoutDays[today];
  const diet = plan?.diet[today];

  const totals = useMemo(() => {
    if (!diet) return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    return diet.meals.reduce(
      (acc, meal) => ({
        calories: acc.calories + meal.calories,
        protein: acc.protein + meal.protein,
        carbs: acc.carbs + meal.carbs,
        fat: acc.fat + meal.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [diet]);

  const loggedMeals = useMemo(() => {
    const todayKey = dateKey();
    const set = new Set<string>();
    for (const entry of data.foodLogs) {
      if (entry.dateKey === todayKey) set.add(`${entry.meal}|${entry.name}`);
    }
    return set;
  }, [data.foodLogs]);

  const beginWorkout = () => {
    haptic('medium');
    if (data.activeSession) {
      router.push('/workout/active');
      return;
    }
    if (!workout || workout.isRest || workout.exercises.length === 0) {
      setPlanBuilderOpen(true);
      return;
    }
    const exercises: ExerciseLog[] = workout.exercises.map((ex) => ({
      id: uid('ex'),
      name: ex.name,
      muscle: ex.muscle,
      sets: [{ id: uid('set'), reps: ex.reps, weight: 0 }],
    }));
    startWorkout(workout.label, exercises);
    router.push('/workout/active');
  };

  if (!plan || !profile) {
    if (ready) return <PlanMissing />;
    return (
      <Screen>
        <View style={styles.headerRow}>
          <View style={{ gap: 8 }}>
            <Skeleton width={140} height={14} />
            <Skeleton width={210} height={30} />
          </View>
          <Skeleton width={44} height={44} borderRadius={22} />
        </View>
        <Skeleton height={190} borderRadius={radius.xl} style={{ marginTop: spacing.xl }} />
        <Skeleton height={92} borderRadius={radius.lg} style={{ marginTop: spacing.lg }} />
        <Skeleton height={150} borderRadius={radius.lg} style={{ marginTop: spacing.lg }} />
      </Screen>
    );
  }

  const initials = profile.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const isRest = Boolean(workout?.isRest);
  const active = Boolean(data.activeSession);

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <AppText variant="caption" tone="muted">
            {greeting()} · {friendlyDate()}
          </AppText>
          <AppText variant="h1">{profile.name.split(' ')[0]}&apos;s plan</AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile and settings"
          onPress={() => router.push('/profile')}
          style={styles.avatar}
        >
          <AppText variant="h3" tone="accent" style={styles.avatarText}>
            {initials || 'A'}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.badgeRow}>
        <View style={styles.badge}>
          <Sparkles size={12} color={colors.accent} />
          <AppText variant="caption" tone="accent" style={styles.badgeText}>
            {session?.isDemo ? 'Demo mode' : 'Plan active'}
          </AppText>
        </View>
        <View style={styles.badge}>
          <ShieldCheck size={12} color={colors.success} />
          <AppText variant="caption" tone="muted" style={styles.badgeText}>
            {profile.injuries.length === 0
              ? 'No injuries flagged'
              : `${profile.injuries.length} injury filter${profile.injuries.length > 1 ? 's' : ''} on`}
          </AppText>
        </View>
      </View>

      <Pressable
        onPress={beginWorkout}
        accessibilityRole="button"
        accessibilityLabel={
          isRest ? 'Rest day, browse workouts' : `Start ${workout?.label ?? 'workout'}`
        }
        style={styles.heroPress}
      >
        <LinearGradient
          colors={isRest ? ['#20202A', '#16161C'] : ['#FF8A2B', '#FF6B00']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, isRest && styles.heroRest]}
        >
          <View style={styles.heroTop}>
            <View style={[styles.heroPill, isRest && styles.heroPillDark]}>
              {isRest ? (
                <Moon size={12} color={colors.textMuted} />
              ) : (
                <Dumbbell size={12} color={colors.onAccent} />
              )}
              <AppText
                variant="caption"
                tone={isRest ? 'muted' : 'default'}
                style={[styles.heroPillText, !isRest && styles.heroPillTextDark]}
              >
                {active ? 'Session in progress' : isRest ? 'Recovery day' : 'Today’s session'}
              </AppText>
            </View>
            <AppText
              variant="caption"
              tone={isRest ? 'faint' : 'default'}
              style={[styles.heroDay, !isRest && styles.heroDayDark]}
            >
              {workout?.day}
            </AppText>
          </View>

          <View style={styles.heroBody}>
            <AppText
              variant="display"
              style={[styles.heroTitle, isRest && styles.heroTitleRest]}
            >
              {isRest
                ? 'Rest & Recover'
                : workout && workout.exercises.length > 0
                  ? workout.label
                  : 'Plan your week'}
            </AppText>
            <AppText
              variant="small"
              style={[styles.heroFocus, isRest && styles.heroFocusRest]}
            >
              {workout?.exercises.length
                ? workout?.focus
                : 'Build your week in Workouts — add the exercises you want to train.'}
            </AppText>
          </View>

          <View style={styles.heroFooter}>
            <View style={styles.heroMeta}>
              <AppText
                variant="caption"
                style={[styles.heroMetaText, isRest && styles.heroMetaTextRest]}
              >
                {isRest
                  ? 'Mobility · Sleep · Hydration'
                  : workout?.exercises.length
                    ? `${workout.exercises.length} exercises · ~${estimateMinutes(workout as WorkoutDay)} min`
                    : 'No exercises planned yet'}
              </AppText>
            </View>
            <View style={[styles.heroCta, isRest && styles.heroCtaRest]}>
              {isRest ? (
                <ArrowRight size={16} color={colors.text} />
              ) : workout && workout.exercises.length > 0 ? (
                <Play size={15} color={colors.accent} fill={colors.accent} />
              ) : (
                <ArrowRight size={16} color={colors.accent} />
              )}
              <AppText
                variant="small"
                style={[styles.heroCtaText, isRest && styles.heroCtaTextRest]}
              >
                {active
                  ? 'Resume'
                  : isRest
                    ? 'Browse'
                    : workout && workout.exercises.length > 0
                      ? 'Start'
                      : 'Plan Week'}
              </AppText>
            </View>
          </View>
        </LinearGradient>
      </Pressable>

      <View style={styles.statRow}>
        <StatTile label="BMI" value={`${plan.bmi}`} hint={plan.bmiCategory} Icon={Target} />
        <StatTile
          label="Daily burn"
          value={formatNumber(plan.tdee)}
          hint="TDEE kcal"
          Icon={Flame}
        />
        <StatTile
          label="Water"
          value={`${plan.hydrationTarget}`}
          hint="glasses"
          Icon={Droplets}
        />
      </View>

      <SectionHeader
        title="Daily targets"
        action="Edit plan"
        onAction={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })}
      />
      <Card style={styles.targetsCard}>
        <View style={styles.calorieRow}>
          <View style={styles.calorieLeft}>
            <AppText variant="caption" tone="muted">
              Calorie budget
            </AppText>
            <View style={styles.calorieValueRow}>
              <AppText variant="h1">{formatNumber(plan.calorieTarget)}</AppText>
              <AppText variant="small" tone="faint" style={styles.kcal}>
                kcal
              </AppText>
            </View>
          </View>
          <View style={styles.goalPill}>
            <AppText variant="caption" tone="accent" style={styles.goalPillText}>
              {profile.goal === 'fat_loss'
                ? 'Fat loss'
                : profile.goal === 'muscle_gain'
                  ? 'Muscle gain'
                  : 'Maintenance'}
            </AppText>
          </View>
        </View>
        <View style={styles.macroRow}>
          <MacroTarget label="Protein" value={plan.macros.protein} color={colors.protein} />
          <MacroTarget label="Carbs" value={plan.macros.carbs} color={colors.carbs} />
          <MacroTarget label="Fat" value={plan.macros.fat} color={colors.fat} />
        </View>
      </Card>

      <View style={styles.preferenceRow}>
        <View style={styles.preferenceChip}>
          <Settings2 size={13} color={colors.textMuted} />
          <AppText variant="caption" tone="muted">
            {DIET_LABEL[profile.diet] ?? 'No preference'}
          </AppText>
        </View>
        {profile.allergies.length > 0 ? (
          <View style={styles.preferenceChip}>
            <ShieldCheck size={13} color={colors.success} />
            <AppText variant="caption" tone="muted">
              {profile.allergies.length} allergen{profile.allergies.length > 1 ? 's' : ''} excluded
            </AppText>
          </View>
        ) : null}
        {profile.injuries.length > 0 ? (
          <View style={styles.preferenceChip}>
            <AppText variant="caption" tone="muted">
              Avoiding {profile.injuries.map((i) => INJURY_LABEL[i] ?? i).join(', ')}
            </AppText>
          </View>
        ) : null}
      </View>

      <SectionHeader
        title="Today’s meals"
        action="Open tracker"
        onAction={() => router.navigate('/nutrition')}
      />
      <Card style={styles.mealsCard}>
        {diet && diet.meals.length === 0 ? (
          <View style={styles.emptyMeals}>
            <UtensilsCrossed size={20} color={colors.textFaint} />
            <AppText variant="small" tone="muted" style={styles.emptyMealsText}>
              No meals are planned yet. Log what you eat in Nutrition and your
              targets will track automatically.
            </AppText>
            <Pressable
              onPress={() => router.navigate('/nutrition')}
              accessibilityRole="button"
              accessibilityLabel="Open nutrition tracker"
              style={styles.emptyMealsAction}
            >
              <AppText variant="caption" tone="accent" style={styles.emptyMealsActionText}>
                Open tracker
              </AppText>
            </Pressable>
          </View>
        ) : null}
        {diet?.meals.map((meal) => {
          const logged = loggedMeals.has(`${meal.type}|${meal.name}`);
          return (
            <View key={meal.type} style={styles.mealRow}>
              <View style={styles.mealIcon}>
                <AppText variant="caption" tone="accent" style={styles.mealIconText}>
                  {MEAL_ICON[meal.type]}
                </AppText>
              </View>
              <View style={styles.mealText}>
                <AppText variant="caption" tone="faint">
                  {meal.type}
                </AppText>
                <AppText variant="body" style={styles.mealName} numberOfLines={1}>
                  {meal.name}
                </AppText>
                <AppText variant="caption" tone="faint">
                  {meal.serving}
                </AppText>
              </View>
              <View style={styles.mealKcal}>
                <AppText variant="small" style={styles.mealKcalValue}>
                  {meal.calories}
                </AppText>
                <AppText variant="caption" tone="faint">
                  kcal
                </AppText>
              </View>
              {logged ? (
                <View style={styles.mealLogged} accessibilityLabel={`${meal.name} logged`}>
                  <Check size={15} color={colors.success} strokeWidth={3} />
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    haptic('light');
                    logPlannedMeal(meal);
                    showToast(`${meal.name} added to ${meal.type}.`, 'success');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Log ${meal.name} to ${meal.type}`}
                  hitSlop={6}
                  style={styles.mealAdd}
                >
                  <Plus size={16} color={colors.accent} />
                </Pressable>
              )}
            </View>
          );
        })}
        <View style={styles.mealTotal}>
          <AppText variant="small" tone="muted">
            Planned total
          </AppText>
          <AppText variant="small" style={styles.mealTotalValue}>
            {formatNumber(totals.calories)} kcal · {totals.protein}P / {totals.carbs}C / {totals.fat}F
          </AppText>
        </View>
      </Card>

      <SectionHeader
        title="This week"
        action="Formulate plan"
        onAction={() => {
          haptic('light');
          setPlanBuilderOpen(true);
        }}
      />
      <View style={styles.weekList}>
        {plan.workoutDays.map((day) => {
          const isToday = day.dayIndex === today;
          const open = expanded === day.dayIndex;
          return (
            <Pressable
              key={day.dayIndex}
              accessibilityRole="button"
              accessibilityLabel={`${day.day}: ${day.label}`}
              onPress={() => {
                haptic('light');
                setExpanded(open ? null : day.dayIndex);
              }}
              style={[styles.weekRow, isToday && styles.weekRowToday]}
            >
              <View style={[styles.dayBadge, isToday && styles.dayBadgeToday]}>
                <AppText
                  variant="caption"
                  tone={isToday ? 'accent' : 'muted'}
                  style={styles.dayBadgeText}
                >
                  {day.day.slice(0, 3).toUpperCase()}
                </AppText>
              </View>
              <View style={styles.weekText}>
                <View style={styles.weekTitleRow}>
                  <AppText variant="body" style={styles.weekTitle}>
                    {day.label}
                  </AppText>
                  {isToday ? (
                    <View style={styles.todayPill}>
                      <AppText variant="caption" tone="accent" style={styles.todayPillText}>
                        Today
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <AppText variant="caption" tone="faint" numberOfLines={1}>
                  {day.isRest
                    ? 'Rest · mobility and recovery'
                    : day.exercises.length === 0
                      ? 'No exercises yet · build this day in Workouts'
                      : `${day.focus} · ${day.exercises.length} exercises`}
                </AppText>
              </View>
              {open ? (
                <ChevronUp size={17} color={colors.textFaint} />
              ) : (
                <ChevronDown size={17} color={colors.textFaint} />
              )}

              {open ? (
                <View style={styles.dayDetail}>
                  {day.isRest ? (
                    <View style={styles.restRow}>
                      <Moon size={16} color={colors.textMuted} />
                      <AppText variant="small" tone="muted" style={styles.restText}>
                        Take an easy walk, stretch for 10 minutes, and aim for 8 hours
                        of sleep. Recovery is where you adapt.
                      </AppText>
                    </View>
                  ) : (
                    day.exercises.map((exercise) => (
                      <View key={exercise.id} style={styles.exerciseRow}>
                        <View style={styles.exerciseDot} />
                        <AppText variant="small" style={styles.exerciseName}>
                          {exercise.name}
                        </AppText>
                        <AppText variant="caption" tone="faint">
                          {exercise.sets} × {exercise.reps}
                        </AppText>
                      </View>
                    ))
                  )}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })}
        style={styles.editCard}
        accessibilityRole="button"
        accessibilityLabel="Edit my plan"
      >
        <Pencil size={16} color={colors.accent} />
        <View style={styles.editText}>
          <AppText variant="small" style={styles.editTitle}>
            Recalculate my plan
          </AppText>
          <AppText variant="caption" tone="faint">
            Update weight, goal, injuries, or allergies
          </AppText>
        </View>
        <ArrowRight size={16} color={colors.textFaint} />
      </Pressable>

      <WeeklyPlanBuilder
        visible={planBuilderOpen}
        onClose={() => setPlanBuilderOpen(false)}
      />
    </Screen>
  );
}

function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="h3">{title}</AppText>
      {action && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
          <AppText variant="small" tone="accent" style={styles.sectionAction}>
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function StatTile({
  label,
  value,
  hint,
  Icon,
}: {
  label: string;
  value: string;
  hint: string;
  Icon: typeof Target;
}) {
  return (
    <View style={styles.statTile}>
      <View style={styles.statTop}>
        <AppText variant="caption" tone="muted">
          {label}
        </AppText>
        <Icon size={14} color={colors.textFaint} />
      </View>
      <AppText variant="h2" style={styles.statValue}>
        {value}
      </AppText>
      <AppText variant="caption" tone="faint">
        {hint}
      </AppText>
    </View>
  );
}

function MacroTarget({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <View style={styles.macroItem}>
      <View style={[styles.macroDot, { backgroundColor: color }]} />
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText variant="h3" style={styles.macroValue}>
        {value}
        <AppText variant="caption" tone="faint">
          {' '}
          g
        </AppText>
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
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { letterSpacing: 0.4 },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  badgeText: { fontSize: 11, fontWeight: '600' },
  heroPress: { marginTop: spacing.lg },
  hero: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.lg,
    minHeight: 186,
    justifyContent: 'space-between',
  },
  heroRest: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10,10,12,0.12)',
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
  },
  heroPillDark: {
    backgroundColor: colors.cardAlt,
  },
  heroPillText: { fontSize: 11, fontWeight: '700' },
  heroPillTextDark: { color: '#0A0A0C' },
  heroDay: { fontWeight: '700', color: 'rgba(10,10,12,0.55)' },
  heroDayDark: { color: colors.textFaint },
  heroBody: { gap: 4 },
  heroTitle: { color: colors.onAccent, fontSize: 30, lineHeight: 34 },
  heroTitleRest: { color: colors.text },
  heroFocus: { color: 'rgba(10,10,12,0.68)', fontWeight: '600' },
  heroFocusRest: { color: colors.textMuted },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  heroMeta: { flex: 1 },
  heroMetaText: { color: 'rgba(10,10,12,0.6)', fontWeight: '600' },
  heroMetaTextRest: { color: colors.textFaint },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.onAccent,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
  },
  heroCtaRest: {
    backgroundColor: colors.cardHigh,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  heroCtaText: { color: '#FFFFFF', fontWeight: '700' },
  heroCtaTextRest: { color: colors.text },
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  statTile: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statValue: { fontSize: 20, fontVariant: ['tabular-nums'] },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  sectionAction: { fontWeight: '700' },
  targetsCard: { gap: spacing.lg },
  calorieRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calorieLeft: { gap: 2 },
  calorieValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  kcal: { fontWeight: '600' },
  goalPill: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  goalPillText: { fontWeight: '700' },
  macroRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.lg,
  },
  macroItem: { flex: 1, gap: 2 },
  macroDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 4 },
  macroValue: { fontSize: 18, fontVariant: ['tabular-nums'] },
  preferenceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  preferenceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  mealsCard: { gap: spacing.md },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mealIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealIconText: { fontWeight: '800' },
  mealText: { flex: 1, gap: 1 },
  mealName: { fontWeight: '600' },
  mealKcal: { alignItems: 'flex-end' },
  mealKcalValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  mealAdd: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealLogged: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  mealTotalValue: { fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  weekList: { gap: spacing.sm },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    flexWrap: 'wrap',
  },
  weekRowToday: {
    borderColor: 'rgba(255,107,0,0.35)',
    backgroundColor: colors.cardAlt,
  },
  dayBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBadgeToday: { backgroundColor: colors.accentSoft },
  dayBadgeText: { fontWeight: '700', fontSize: 10, letterSpacing: 0.5 },
  weekText: { flex: 1, gap: 2 },
  weekTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  weekTitle: { fontWeight: '700' },
  todayPill: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingVertical: 1,
    paddingHorizontal: 7,
  },
  todayPillText: { fontSize: 10, fontWeight: '700' },
  dayDetail: {
    width: '100%',
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  exerciseDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.accentDim,
  },
  exerciseName: { flex: 1, fontWeight: '600' },
  restRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  restText: { flex: 1, lineHeight: 19 },
  editCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xl,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  emptyMeals: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  emptyMealsText: { textAlign: 'center', lineHeight: 19 },
  emptyMealsAction: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  emptyMealsActionText: { fontWeight: '700' },
  editText: { flex: 1, gap: 2 },
  editTitle: { fontWeight: '700' },
});
