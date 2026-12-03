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
import {
  CalendarDays,
  Check,
  Coffee,
  Dumbbell,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { ExercisePicker } from './ExercisePicker';
import { useApp } from '@/lib/store';
import { Muscle, PlannedExercise, WorkoutDay } from '@/lib/types';
import { DAY_NAMES, todayIndex, uid } from '@/lib/utils';
import { haptic } from '@/lib/haptics';

interface Props {
  visible: boolean;
  onClose: () => void;
}

function buildEmptyWeek(existing: WorkoutDay[] | undefined): WorkoutDay[] {
  return DAY_NAMES.map((day, index) => {
    const current = existing?.find((entry) => entry.dayIndex === index);
    return (
      current ?? {
        dayIndex: index,
        day,
        label: 'Rest Day',
        focus: 'Recovery',
        isRest: true,
        exercises: [],
      }
    );
  });
}

function focusFor(exercises: PlannedExercise[]): string {
  if (!exercises.length) return 'Recovery';
  return Array.from(new Set(exercises.map((ex) => ex.muscle))).join(' · ');
}

export function WeeklyPlanBuilder({ visible, onClose }: Props) {
  const { data, replaceWorkoutDays, showToast } = useApp();
  const [days, setDays] = useState<WorkoutDay[]>(() =>
    buildEmptyWeek(data.plan?.workoutDays)
  );
  const [activeDay, setActiveDay] = useState(todayIndex());
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (visible) {
      setDays(buildEmptyWeek(data.plan?.workoutDays));
      setActiveDay(todayIndex());
      setPickerOpen(false);
    }
    // Rebuild only when the modal opens so in-progress edits are not clobbered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const day = days[activeDay];

  const totalExercises = useMemo(
    () => days.reduce((sum, entry) => sum + entry.exercises.length, 0),
    [days]
  );
  const trainingDays = useMemo(
    () => days.filter((entry) => !entry.isRest && entry.exercises.length > 0).length,
    [days]
  );

  const patchDay = (index: number, patch: Partial<WorkoutDay>) => {
    setDays((prev) =>
      prev.map((entry) => (entry.dayIndex === index ? { ...entry, ...patch } : entry))
    );
  };

  const addExercise = (name: string, muscle: Muscle) => {
    const exercise: PlannedExercise = {
      id: uid('pe'),
      name,
      muscle,
      sets: 3,
      reps: 10,
      restSec: 60,
    };
    const nextExercises = [...day.exercises, exercise];
    patchDay(activeDay, {
      exercises: nextExercises,
      isRest: false,
      label:
        nextExercises.length === 1
          ? name
          : `${nextExercises.length} exercises`,
      focus: focusFor(nextExercises),
    });
    setPickerOpen(false);
  };

  const removeExercise = (id: string) => {
    haptic('light');
    const nextExercises = day.exercises.filter((ex) => ex.id !== id);
    patchDay(activeDay, {
      exercises: nextExercises,
      isRest: nextExercises.length === 0 ? day.isRest : false,
      focus: focusFor(nextExercises),
      label: nextExercises.length === 0 ? 'Rest Day' : day.label,
    });
  };

  const stepExercise = (id: string, field: 'sets' | 'reps', delta: number) => {
    haptic('light');
    patchDay(activeDay, {
      exercises: day.exercises.map((ex) =>
        ex.id === id
          ? {
              ...ex,
              [field]:
                field === 'sets'
                  ? Math.min(10, Math.max(1, ex.sets + delta))
                  : Math.min(50, Math.max(1, ex.reps + delta)),
            }
          : ex
      ),
    });
  };

  const toggleRest = () => {
    haptic('light');
    if (day.isRest) {
      patchDay(activeDay, { isRest: false, label: 'Training day' });
    } else {
      patchDay(activeDay, {
        isRest: true,
        label: 'Rest Day',
        focus: 'Recovery',
        exercises: [],
      });
    }
  };

  const save = () => {
    const cleaned = days.map((entry) => {
      const isRest = entry.isRest || entry.exercises.length === 0;
      const exercises = isRest ? [] : entry.exercises;
      return {
        ...entry,
        isRest,
        exercises,
        label: isRest
          ? 'Rest Day'
          : exercises.length === 1
            ? exercises[0].name
            : `${exercises.length} exercises`,
        focus: isRest ? 'Recovery' : focusFor(exercises),
      };
    });
    haptic('success');
    replaceWorkoutDays(cleaned);
    showToast('Weekly plan saved. It repeats every week.', 'success');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismiss} onPress={onClose} accessibilityLabel="Close weekly plan builder" />
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <View style={styles.headerIcon}>
                <CalendarDays size={18} color={colors.accent} />
              </View>
              <View style={styles.headerText}>
                <AppText variant="h2">Weekly plan builder</AppText>
                <AppText variant="caption" tone="faint">
                  {trainingDays} training day{trainingDays === 1 ? '' : 's'} · {totalExercises}{' '}
                  exercise{totalExercises === 1 ? '' : 's'} · repeats every week
                </AppText>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close weekly plan builder"
                style={styles.close}
              >
                <X size={19} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.dayTabs}>
              {days.map((entry) => {
                const selected = entry.dayIndex === activeDay;
                const isToday = entry.dayIndex === todayIndex();
                const planned = entry.exercises.length;
                return (
                  <Pressable
                    key={entry.dayIndex}
                    onPress={() => {
                      haptic('light');
                      setActiveDay(entry.dayIndex);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${entry.day}, ${planned} exercises`}
                    style={[styles.dayTab, selected && styles.dayTabActive]}
                  >
                    <AppText
                      variant="caption"
                      style={[styles.dayTabLabel, selected && styles.dayTabLabelActive]}
                    >
                      {entry.day.slice(0, 3)}
                    </AppText>
                    <View
                      style={[
                        styles.dayDot,
                        planned > 0 && !entry.isRest && styles.dayDotFilled,
                        selected && planned > 0 && !entry.isRest && styles.dayDotSelected,
                      ]}
                    />
                    {isToday ? <View style={styles.todayMarker} /> : null}
                  </Pressable>
                );
              })}
            </View>

            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.dayHeader}>
                <View style={styles.dayHeaderText}>
                  <AppText variant="h3">{day.day}</AppText>
                  <AppText variant="caption" tone="faint">
                    {day.isRest
                      ? 'Rest day — no exercises scheduled'
                      : `${day.exercises.length} exercise${day.exercises.length === 1 ? '' : 's'} planned`}
                  </AppText>
                </View>
                <Pressable
                  onPress={toggleRest}
                  accessibilityRole="button"
                  accessibilityState={{ selected: day.isRest }}
                  accessibilityLabel={day.isRest ? 'Mark as training day' : 'Mark as rest day'}
                  style={[styles.restToggle, day.isRest && styles.restToggleActive]}
                >
                  <Coffee size={14} color={day.isRest ? colors.accent : colors.textMuted} />
                  <AppText
                    variant="caption"
                    tone={day.isRest ? 'accent' : 'muted'}
                    style={styles.restToggleText}
                  >
                    {day.isRest ? 'Rest Day' : 'Training'}
                  </AppText>
                </Pressable>
              </View>

              {day.exercises.length === 0 ? (
                <View style={styles.empty}>
                  <Dumbbell size={22} color={colors.textFaint} />
                  <AppText variant="body" style={styles.emptyTitle}>
                    {day.isRest ? 'Rest & recover' : 'No exercises yet'}
                  </AppText>
                  <AppText variant="caption" tone="faint" style={styles.emptyText}>
                    {day.isRest
                      ? 'Tap “Training” above to add exercises, or keep this as a recovery day.'
                      : 'Add exercises and set target sets and reps for this day.'}
                  </AppText>
                </View>
              ) : (
                <View style={styles.exerciseList}>
                  {day.exercises.map((exercise) => (
                    <View key={exercise.id} style={styles.exerciseRow}>
                      <View style={styles.exerciseText}>
                        <AppText variant="small" style={styles.exerciseName} numberOfLines={1}>
                          {exercise.name}
                        </AppText>
                        <AppText variant="caption" tone="faint">
                          {exercise.muscle}
                        </AppText>
                      </View>
                      <View style={styles.stepperGroup}>
                        <View style={styles.stepper}>
                          <Pressable
                            onPress={() => stepExercise(exercise.id, 'sets', -1)}
                            accessibilityRole="button"
                            accessibilityLabel={`Fewer sets for ${exercise.name}`}
                            style={styles.stepButton}
                          >
                            <Minus size={12} color={colors.textMuted} />
                          </Pressable>
                          <AppText variant="caption" style={styles.stepValue}>
                            {exercise.sets}
                          </AppText>
                          <Pressable
                            onPress={() => stepExercise(exercise.id, 'sets', 1)}
                            accessibilityRole="button"
                            accessibilityLabel={`More sets for ${exercise.name}`}
                            style={styles.stepButton}
                          >
                            <Plus size={12} color={colors.textMuted} />
                          </Pressable>
                        </View>
                        <AppText variant="caption" tone="faint">
                          sets
                        </AppText>
                      </View>
                      <View style={styles.stepperGroup}>
                        <View style={styles.stepper}>
                          <Pressable
                            onPress={() => stepExercise(exercise.id, 'reps', -1)}
                            accessibilityRole="button"
                            accessibilityLabel={`Fewer reps for ${exercise.name}`}
                            style={styles.stepButton}
                          >
                            <Minus size={12} color={colors.textMuted} />
                          </Pressable>
                          <AppText variant="caption" style={styles.stepValue}>
                            {exercise.reps}
                          </AppText>
                          <Pressable
                            onPress={() => stepExercise(exercise.id, 'reps', 1)}
                            accessibilityRole="button"
                            accessibilityLabel={`More reps for ${exercise.name}`}
                            style={styles.stepButton}
                          >
                            <Plus size={12} color={colors.textMuted} />
                          </Pressable>
                        </View>
                        <AppText variant="caption" tone="faint">
                          reps
                        </AppText>
                      </View>
                      <Pressable
                        onPress={() => removeExercise(exercise.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${exercise.name}`}
                        style={styles.remove}
                        hitSlop={6}
                      >
                        <Trash2 size={14} color={colors.textFaint} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}

              <Pressable
                onPress={() => {
                  haptic('light');
                  setPickerOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Add exercise to ${day.day}`}
                style={styles.addExercise}
              >
                <Plus size={16} color={colors.accent} />
                <AppText variant="small" tone="accent" style={styles.addExerciseText}>
                  Add exercise
                </AppText>
              </Pressable>
            </ScrollView>

            <View style={styles.footer}>
              <Button
                label="Save Weekly Plan"
                onPress={save}
                size="lg"
                icon={<Check size={18} color={colors.onAccent} strokeWidth={3} />}
              />
              <AppText variant="caption" tone="faint" style={styles.footerHint}>
                Saved plans repeat automatically and show up on your Me tab.
              </AppText>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>

      <ExercisePicker
        visible={pickerOpen}
        injuries={data.profile?.injuries ?? []}
        title={`Add to ${day.day}`}
        onClose={() => setPickerOpen(false)}
        onAdd={addExercise}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  dismiss: { flex: 1 },
  sheetWrap: { width: '100%' },
  sheet: {
    maxHeight: '92%',
    backgroundColor: colors.bgSoft,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingTop: spacing.sm,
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
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTabs: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  dayTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayTabActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  dayTabLabel: { fontWeight: '700', fontSize: 11 },
  dayTabLabelActive: { color: colors.onAccent },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'transparent',
  },
  dayDotFilled: { backgroundColor: colors.accent },
  dayDotSelected: { backgroundColor: colors.onAccent },
  todayMarker: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  body: { flexGrow: 0 },
  bodyContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: 280,
    gap: spacing.md,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  dayHeaderText: { flex: 1, gap: 2 },
  restToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  restToggleActive: {
    backgroundColor: colors.accentSoft,
    borderColor: 'rgba(255,107,0,0.4)',
  },
  restToggleText: { fontWeight: '700' },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  emptyTitle: { fontWeight: '700' },
  emptyText: { textAlign: 'center', lineHeight: 18 },
  exerciseList: { gap: spacing.sm },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  exerciseText: { flex: 1, gap: 1 },
  exerciseName: { fontWeight: '700' },
  stepperGroup: { alignItems: 'center', gap: 2 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepButton: {
    width: 24,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 22,
    textAlign: 'center',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  remove: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addExercise: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  addExerciseText: { fontWeight: '700' },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bgSoft,
    gap: spacing.sm,
  },
  footerHint: { textAlign: 'center' },
});
