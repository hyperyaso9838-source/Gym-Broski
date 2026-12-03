import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Flame,
  Moon,
  Play,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { PlanMissing } from '@/components/PlanMissing';
import { ExercisePicker } from '@/components/ExercisePicker';
import { WeeklyPlanBuilder } from '@/components/WeeklyPlanBuilder';
import { Muscle, PlannedExercise, WorkoutSession } from '@/lib/types';
import {
  formatDuration,
  formatNumber,
  formatVolume,
  friendlyDate,
  round,
  timeAgo,
  todayIndex,
  dateKey,
  uid,
} from '@/lib/utils';
import { logsFromDay } from '@/lib/workout';
import { haptic } from '@/lib/haptics';

export default function WorkoutsScreen() {
  const { data, startWorkout, deleteSession, updatePlanDay, showToast, ready } = useApp();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [planDay, setPlanDay] = useState<number | null>(null);
  const [expandedPlanDay, setExpandedPlanDay] = useState<number | null>(null);
  const [planBuilderOpen, setPlanBuilderOpen] = useState(false);

  const plan = data.plan;
  const today = todayIndex();
  const workout = plan?.workoutDays[today];

  const stats = useMemo(() => {
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    weekStart.setHours(0, 0, 0, 0);
    const week = data.sessions.filter(
      (session) => new Date(session.startedAt).getTime() >= weekStart.getTime()
    );
    return {
      count: week.length,
      volume: week.reduce((sum, session) => sum + session.volume, 0),
      calories: week.reduce((sum, session) => sum + session.caloriesBurned, 0),
    };
  }, [data.sessions]);

  const plannedCount = useMemo(
    () =>
      (plan?.workoutDays ?? []).reduce(
        (sum, day) => sum + day.exercises.length,
        0
      ),
    [plan]
  );

  const consistency = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const session of data.sessions) {
      const key = dateKey(new Date(session.startedAt));
      byDay.set(key, (byDay.get(key) ?? 0) + session.volume);
    }

    const series: { key: string; label: string; volume: number; isToday: boolean }[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      const key = dateKey(date);
      series.push({
        key,
        label: date.toLocaleDateString(undefined, { weekday: 'narrow' }),
        volume: byDay.get(key) ?? 0,
        isToday: offset === 0,
      });
    }

    let streak = 0;
    const cursor = new Date();
    if (!byDay.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (byDay.has(dateKey(cursor)) && streak < 365) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const maxVolume = Math.max(1, ...series.map((day) => day.volume));
    return { series, streak, maxVolume };
  }, [data.sessions]);

  const begin = (label: string, exercises: ReturnType<typeof logsFromDay>) => {
    haptic('medium');
    if (data.activeSession) {
      router.push('/workout/active');
      return;
    }
    startWorkout(label, exercises);
    router.push('/workout/active');
  };

  const startToday = () => {
    if (!workout || workout.isRest || workout.exercises.length === 0) {
      setPlanBuilderOpen(true);
      return;
    }
    begin(workout.label, logsFromDay(workout));
  };

  const startQuick = () => begin('Workout', []);

  if (!plan) {
    if (ready) return <PlanMissing />;
    return (
      <Screen>
        <Skeleton width={180} height={30} />
        <Skeleton height={150} borderRadius={radius.xl} style={{ marginTop: spacing.xl }} />
        <Skeleton height={92} borderRadius={radius.lg} style={{ marginTop: spacing.lg }} />
        <Skeleton height={160} borderRadius={radius.lg} style={{ marginTop: spacing.lg }} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <AppText variant="caption" tone="muted">
            {friendlyDate()}
          </AppText>
          <AppText variant="h1">Workouts</AppText>
        </View>
        <Button
          label="Start workout"
          size="sm"
          variant="secondary"
          fullWidth={false}
          onPress={startQuick}
          icon={<Plus size={15} color={colors.text} />}
        />
      </View>

      {data.activeSession ? (
        <Pressable
          onPress={() => router.push('/workout/active')}
          accessibilityRole="button"
          accessibilityLabel="Resume active workout"
          style={styles.activeCard}
        >
          <View style={styles.activePulse}>
            <Activity size={18} color={colors.accent} />
          </View>
          <View style={styles.activeText}>
            <AppText variant="caption" tone="accent" style={styles.activeEyebrow}>
              SESSION IN PROGRESS
            </AppText>
            <AppText variant="h3">{data.activeSession.name}</AppText>
            <AppText variant="caption" tone="muted">
              {data.activeSession.exercises.length} exercises · started{' '}
              {timeAgo(data.activeSession.startedAt).toLowerCase()}
            </AppText>
          </View>
          <View style={styles.resumePill}>
            <Play size={13} color={colors.onAccent} fill={colors.onAccent} />
            <AppText variant="caption" style={styles.resumeText}>
              Resume
            </AppText>
          </View>
        </Pressable>
      ) : null}

      <Pressable
        onPress={startToday}
        accessibilityRole="button"
        accessibilityLabel={
          !workout || workout.isRest || workout.exercises.length === 0
            ? 'Formulate weekly exercise plan'
            : `Start ${workout.label}`
        }
        style={styles.todayPress}
      >
        <LinearGradient
          colors={
            workout?.isRest
              ? ['#1E1E27', '#15151B']
              : ['rgba(255,107,0,0.18)', 'rgba(255,107,0,0.04)']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.todayCard, workout?.isRest && styles.todayRest]}
        >
          <View style={styles.todayTop}>
            <View style={styles.todayPill}>
              {workout?.isRest ? (
                <Moon size={12} color={colors.textMuted} />
              ) : (
                <Dumbbell size={12} color={colors.accent} />
              )}
              <AppText variant="caption" tone={workout?.isRest ? 'muted' : 'accent'}>
                {workout?.isRest ? 'Recovery day' : 'Today’s plan'}
              </AppText>
            </View>
            <AppText variant="caption" tone="faint">
              {workout?.day}
            </AppText>
          </View>
          <AppText variant="h1" style={styles.todayTitle}>
            {workout?.isRest
              ? 'Rest & Recover'
              : workout && workout.exercises.length > 0
                ? workout.label
                : 'Plan your week'}
          </AppText>
          <AppText variant="small" tone="muted" style={styles.todayFocus}>
            {workout?.isRest
              ? 'No lifting scheduled. Take a walk or start a workout if you feel good.'
              : workout && workout.exercises.length > 0
                ? workout.focus
                : 'Your week is empty. Add the exercises you want to train, then start them here.'}
          </AppText>
          <View style={styles.todayFooter}>
            <AppText variant="caption" tone="faint">
              {workout?.isRest
                ? 'Mobility · Sleep · Hydration'
                : workout && workout.exercises.length > 0
                  ? `${workout.exercises.length} exercises`
                  : 'Nothing planned yet'}
            </AppText>
            {!workout || workout.isRest || workout.exercises.length === 0 ? (
              <View style={styles.startPill}>
                <Plus size={13} color={colors.onAccent} />
                <AppText variant="caption" style={styles.startText}>
                  Formulate Plan
                </AppText>
              </View>
            ) : (
              <View style={styles.startPill}>
                <Play size={13} color={colors.onAccent} fill={colors.onAccent} />
                <AppText variant="caption" style={styles.startText}>
                  Start workout
                </AppText>
              </View>
            )}
          </View>
        </LinearGradient>
      </Pressable>

      <View style={styles.statRow}>
        <View style={styles.statTile}>
          <View style={styles.statTop}>
            <AppText variant="caption" tone="muted">
              This week
            </AppText>
            <CalendarDays size={14} color={colors.textFaint} />
          </View>
          <AppText variant="h2" style={styles.statValue}>
            {stats.count}
          </AppText>
          <AppText variant="caption" tone="faint">
            workout{stats.count === 1 ? '' : 's'}
          </AppText>
        </View>
        <View style={styles.statTile}>
          <View style={styles.statTop}>
            <AppText variant="caption" tone="muted">
              Volume
            </AppText>
            <TrendingUp size={14} color={colors.textFaint} />
          </View>
          <AppText variant="h2" style={styles.statValue}>
            {formatNumber(
              data.unit === 'lb' ? stats.volume * 2.20462 : stats.volume
            )}
          </AppText>
          <AppText variant="caption" tone="faint">
            {data.unit} lifted
          </AppText>
        </View>
        <View style={styles.statTile}>
          <View style={styles.statTop}>
            <AppText variant="caption" tone="muted">
              Burned
            </AppText>
            <Flame size={14} color={colors.textFaint} />
          </View>
          <AppText variant="h2" style={styles.statValue}>
            {formatNumber(stats.calories)}
          </AppText>
          <AppText variant="caption" tone="faint">
            kcal
          </AppText>
        </View>
      </View>

      <Card style={styles.consistencyCard}>
        <View style={styles.consistencyHeader}>
          <View style={styles.streakBox}>
            <View style={styles.streakIcon}>
              <Flame size={16} color={colors.fat} />
            </View>
            <View style={styles.streakText}>
              <AppText variant="h2" style={styles.streakValue}>
                {consistency.streak}
              </AppText>
              <AppText variant="caption" tone="faint">
                day streak
              </AppText>
            </View>
          </View>
          <View style={styles.consistencyMeta}>
            <AppText variant="caption" tone="muted">
              Last 7 days
            </AppText>
            <AppText variant="caption" tone="faint">
              Volume lifted
            </AppText>
          </View>
        </View>
        <View style={styles.volumeChart}>
          {consistency.series.map((day) => {
            const barHeight = Math.max(4, (day.volume / consistency.maxVolume) * 60);
            return (
              <View key={day.key} style={styles.volumeCol}>
                <View style={styles.volumeBarTrack}>
                  <View
                    style={[
                      styles.volumeBar,
                      {
                        height: barHeight,
                        backgroundColor:
                          day.volume > 0
                            ? day.isToday
                              ? colors.accent
                              : colors.accentDim
                            : colors.cardHigh,
                      },
                    ]}
                  />
                </View>
                <AppText
                  variant="caption"
                  tone={day.isToday ? 'accent' : 'faint'}
                  style={styles.volumeDay}
                >
                  {day.label}
                </AppText>
              </View>
            );
          })}
        </View>
      </Card>

      <View style={styles.sectionHeader}>
        <AppText variant="h3">My weekly plan</AppText>
        <View style={styles.planHeaderRight}>
          <AppText variant="caption" tone="faint">
            {plannedCount} exercise{plannedCount === 1 ? '' : 's'}
          </AppText>
          <Pressable
            onPress={() => {
              haptic('light');
              setPlanBuilderOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Formulate weekly exercise plan"
            hitSlop={8}
          >
            <AppText variant="small" tone="accent" style={styles.planEditAction}>
              Formulate plan
            </AppText>
          </Pressable>
        </View>
      </View>

      <View style={styles.planList}>
        {plan.workoutDays.map((day) => {
          const open = expandedPlanDay === day.dayIndex;
          const isToday = day.dayIndex === today;
          return (
            <View
              key={day.dayIndex}
              style={[styles.planCard, isToday && styles.planCardToday]}
            >
              <Pressable
                onPress={() =>
                  setExpandedPlanDay(open ? null : day.dayIndex)
                }
                accessibilityRole="button"
                accessibilityLabel={`${day.day} plan`}
                style={styles.planHeader}
              >
                <View style={styles.planHeaderText}>
                  <AppText variant="body" style={styles.planTitle}>
                    {day.day}
                    {isToday ? ' · Today' : ''}
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    {day.exercises.length === 0
                      ? 'Nothing planned yet'
                      : `${day.exercises.length} exercise${
                          day.exercises.length === 1 ? '' : 's'
                        } · ${day.exercises
                          .map((ex) => ex.name)
                          .join(', ')}`}
                  </AppText>
                </View>
                {open ? (
                  <ChevronUp size={17} color={colors.textFaint} />
                ) : (
                  <ChevronDown size={17} color={colors.textFaint} />
                )}
              </Pressable>

              {open ? (
                <View style={styles.planBody}>
                  {day.exercises.map((exercise) => (
                    <View key={exercise.id} style={styles.planExercise}>
                      <View style={styles.planExerciseText}>
                        <AppText variant="small" style={styles.planExerciseName}>
                          {exercise.name}
                        </AppText>
                        <AppText variant="caption" tone="faint">
                          {exercise.muscle}
                        </AppText>
                      </View>
                      <View style={styles.planStepper}>
                        <Pressable
                          onPress={() =>
                            updatePlanDay(day.dayIndex, (current) => ({
                              ...current,
                              exercises: current.exercises.map((ex) =>
                                ex.id === exercise.id
                                  ? { ...ex, sets: Math.max(1, ex.sets - 1) }
                                  : ex
                              ),
                            }))
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Fewer sets for ${exercise.name}`}
                          style={styles.planStepperButton}
                        >
                          <AppText variant="caption" tone="muted">
                            −
                          </AppText>
                        </Pressable>
                        <AppText variant="caption" style={styles.planStepperText}>
                          {exercise.sets}×{exercise.reps}
                        </AppText>
                        <Pressable
                          onPress={() =>
                            updatePlanDay(day.dayIndex, (current) => ({
                              ...current,
                              exercises: current.exercises.map((ex) =>
                                ex.id === exercise.id
                                  ? { ...ex, sets: Math.min(10, ex.sets + 1) }
                                  : ex
                              ),
                            }))
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`More sets for ${exercise.name}`}
                          style={styles.planStepperButton}
                        >
                          <AppText variant="caption" tone="muted">
                            +
                          </AppText>
                        </Pressable>
                      </View>
                      <Pressable
                        onPress={() =>
                          updatePlanDay(day.dayIndex, (current) => ({
                            ...current,
                            exercises: current.exercises.filter(
                              (ex) => ex.id !== exercise.id
                            ),
                          }))
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${exercise.name} from ${day.day}`}
                        style={styles.planRemove}
                        hitSlop={6}
                      >
                        <Trash2 size={14} color={colors.textFaint} />
                      </Pressable>
                    </View>
                  ))}

                  <Pressable
                    onPress={() => setPlanDay(day.dayIndex)}
                    accessibilityRole="button"
                    accessibilityLabel={`Add exercise to ${day.day}`}
                    style={styles.planAdd}
                  >
                    <Plus size={15} color={colors.accent} />
                    <AppText variant="caption" tone="accent" style={styles.planAddText}>
                      Add exercise
                    </AppText>
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={styles.sectionHeader}>
        <AppText variant="h3">History</AppText>
        <AppText variant="caption" tone="faint">
          {data.sessions.length} session{data.sessions.length === 1 ? '' : 's'}
        </AppText>
      </View>

      {data.sessions.length === 0 ? (
        <EmptyState
          icon={<Dumbbell size={22} color={colors.accent} />}
          title="No workouts logged yet"
          message="Start today’s session or a workout of your own. Every set saves instantly, even offline."
          actionLabel="Start today’s workout"
          onAction={startToday}
        />
      ) : (
        <View style={styles.historyList}>
          {data.sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              unit={data.unit}
              expanded={expanded === session.id}
              confirming={confirmDelete === session.id}
              onToggle={() => {
                haptic('light');
                setExpanded(expanded === session.id ? null : session.id);
              }}
              onAskDelete={() => setConfirmDelete(session.id)}
              onCancelDelete={() => setConfirmDelete(null)}
              onDelete={() => {
                haptic('medium');
                deleteSession(session.id);
                setConfirmDelete(null);
              }}
            />
          ))}
        </View>
      )}

      <ExercisePicker
        visible={planDay !== null}
        injuries={data.profile?.injuries ?? []}
        title={planDay !== null ? `Add to ${plan.workoutDays[planDay]?.day}` : 'Add exercise'}
        onClose={() => setPlanDay(null)}
        onAdd={(name: string, muscle: Muscle) => {
          if (planDay === null) return;
          const exercise: PlannedExercise = {
            id: uid('pe'),
            name,
            muscle,
            sets: 3,
            reps: 10,
            restSec: 60,
          };
          updatePlanDay(planDay, (day) => ({
            ...day,
            label: day.exercises.length === 0 ? name : day.label,
            focus:
              day.exercises.length === 0
                ? name
                : Array.from(
                    new Set([...day.exercises.map((ex) => ex.muscle), muscle])
                  ).join(' · '),
            exercises: [...day.exercises, exercise],
          }));
          showToast(`${name} added to ${plan.workoutDays[planDay]?.day}.`, 'success');
          setPlanDay(null);
        }}
      />

      <WeeklyPlanBuilder
        visible={planBuilderOpen}
        onClose={() => setPlanBuilderOpen(false)}
      />
    </Screen>
  );
}

function SessionCard({
  session,
  unit,
  expanded,
  confirming,
  onToggle,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: {
  session: WorkoutSession;
  unit: 'kg' | 'lb';
  expanded: boolean;
  confirming: boolean;
  onToggle: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}) {
  return (
    <Card style={styles.sessionCard}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${session.name}, ${expanded ? 'collapse' : 'expand'} details`}
        style={styles.sessionTop}
      >
        <View style={styles.sessionIcon}>
          <CheckCircle2 size={19} color={colors.success} />
        </View>
        <View style={styles.sessionText}>
          <AppText variant="body" style={styles.sessionName}>
            {session.name}
          </AppText>
          <AppText variant="caption" tone="faint">
            {timeAgo(session.endedAt ?? session.startedAt)} ·{' '}
            {formatDuration(session.durationSec)} · {session.caloriesBurned} kcal
          </AppText>
        </View>
        {expanded ? (
          <ChevronUp size={17} color={colors.textFaint} />
        ) : (
          <ChevronDown size={17} color={colors.textFaint} />
        )}
      </Pressable>

      <View style={styles.muscleRow}>
        {session.muscles.map((muscle) => (
          <View key={muscle} style={styles.muscleChip}>
            <AppText variant="caption" tone="muted" style={styles.muscleChipText}>
              {muscle}
            </AppText>
          </View>
        ))}
      </View>

      <View style={styles.sessionMeta}>
        <AppText variant="caption" tone="faint">
          {formatVolume(session.volume, unit)} volume ·{' '}
          {session.exercises.reduce((sum, ex) => sum + ex.sets.length, 0)} sets
        </AppText>
        <Pressable
          onPress={onAskDelete}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${session.name}`}
          hitSlop={8}
          style={styles.deleteButton}
        >
          <Trash2 size={14} color={colors.textFaint} />
        </Pressable>
      </View>

      {expanded ? (
        <View style={styles.sessionDetail}>
          {session.exercises.map((exercise) => (
            <View key={exercise.id} style={styles.detailRow}>
              <View style={styles.detailText}>
                <AppText variant="small" style={styles.detailName}>
                  {exercise.name}
                </AppText>
                <AppText variant="caption" tone="faint">
                  {exercise.muscle} · {exercise.sets.length} sets
                </AppText>
              </View>
              <AppText variant="caption" tone="muted" style={styles.detailSets}>
                {exercise.sets
                  .map(
                    (set) =>
                      `${set.reps}×${
                        unit === 'lb' ? round(set.weight * 2.20462, 1) : set.weight
                      }`
                  )
                  .join(' · ')}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      {confirming ? (
        <View style={styles.confirmRow}>
          <AppText variant="small" tone="danger" style={styles.confirmText}>
            Delete this workout?
          </AppText>
          <Pressable
            onPress={onCancelDelete}
            style={styles.confirmButton}
            accessibilityRole="button"
            accessibilityLabel="Cancel delete"
          >
            <AppText variant="caption" tone="muted" style={styles.confirmButtonText}>
              Cancel
            </AppText>
          </Pressable>
          <Pressable
            onPress={onDelete}
            style={[styles.confirmButton, styles.confirmDelete]}
            accessibilityRole="button"
            accessibilityLabel="Confirm delete workout"
          >
            <AppText variant="caption" tone="danger" style={styles.confirmButtonText}>
              Delete
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </Card>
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
  activeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.35)',
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  activePulse: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeText: { flex: 1, gap: 1 },
  activeEyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  resumePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 7,
    paddingHorizontal: 11,
  },
  resumeText: { color: colors.onAccent, fontWeight: '700' },
  todayPress: { marginTop: spacing.lg },
  todayCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.25)',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  todayRest: { borderColor: colors.border },
  todayTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  todayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  todayTitle: { marginTop: spacing.xs },
  todayFocus: { lineHeight: 21 },
  todayFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.md,
  },
  startPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  startText: { color: colors.onAccent, fontWeight: '700' },
  statRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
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
  consistencyCard: { marginTop: spacing.md, gap: spacing.md },
  consistencyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  streakBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  streakIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(255,206,92,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: { gap: 0 },
  streakValue: { fontVariant: ['tabular-nums'], lineHeight: 26 },
  consistencyMeta: { alignItems: 'flex-end', gap: 2 },
  volumeChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  volumeCol: { flex: 1, alignItems: 'center', gap: spacing.xs },
  volumeBarTrack: {
    height: 64,
    justifyContent: 'flex-end',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  volumeBar: { width: 14, borderRadius: 5 },
  volumeDay: { fontSize: 10, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  planHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  planEditAction: { fontWeight: '700' },
  planList: { gap: spacing.sm },
  planCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  },
  planCardToday: {
    borderColor: 'rgba(255,107,0,0.35)',
    backgroundColor: colors.cardAlt,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  planHeaderText: { flex: 1, gap: 2 },
  planTitle: { fontWeight: '700' },
  planBody: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  planExercise: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  planExerciseText: { flex: 1, gap: 1 },
  planExerciseName: { fontWeight: '600' },
  planStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.pill,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  planStepperButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planStepperText: { fontWeight: '700', minWidth: 40, textAlign: 'center' },
  planRemove: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  planAddText: { fontWeight: '700' },
  historyList: { gap: spacing.md },
  sessionCard: { gap: spacing.md },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sessionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionText: { flex: 1, gap: 2 },
  sessionName: { fontWeight: '700' },
  muscleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  muscleChip: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  muscleChipText: { fontSize: 10, fontWeight: '600' },
  sessionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  deleteButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionDetail: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  detailText: { flex: 1, gap: 1 },
  detailName: { fontWeight: '600' },
  detailSets: { flexShrink: 1, textAlign: 'right', fontSize: 10 },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  confirmText: { flex: 1 },
  confirmButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.cardAlt,
  },
  confirmDelete: { backgroundColor: 'rgba(255,97,97,0.16)' },
  confirmButtonText: { fontWeight: '700' },
});
