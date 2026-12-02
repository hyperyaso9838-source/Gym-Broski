import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Minus,
  Plus,
  Trash2,
  Trophy,
  X,
} from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { colors, font, layout, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Skeleton } from '@/components/Skeleton';
import { ExercisePicker } from '@/components/ExercisePicker';
import {
  ExerciseLog,
  Muscle,
  SetEntry,
  Unit,
  WorkoutSession,
} from '@/lib/types';
import {
  formatDuration,
  formatNumber,
  formatVolume,
  kgToLb,
  lbToKg,
  parseNumber,
  round,
} from '@/lib/utils';
import { computeCalories, computeVolume } from '@/lib/workout';
import { haptic } from '@/lib/haptics';

const MAX_WORKOUT_MINUTES = 300;
const MAX_WORKOUT_SECONDS = MAX_WORKOUT_MINUTES * 60;

export default function ActiveWorkoutScreen() {
  const {
    data,
    updateActiveSession,
    finishWorkout,
    discardWorkout,
    setUnit,
    showToast,
  } = useApp();
  const active = data.activeSession;
  const [baseElapsed, setBaseElapsed] = useState(0);
  const [timerEditorOpen, setTimerEditorOpen] = useState(false);
  const [timerInput, setTimerInput] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const [summary, setSummary] = useState<WorkoutSession | null>(null);
  const [settled, setSettled] = useState(false);
  const [rest, setRest] = useState(0);

  useEffect(() => {
    const id = setTimeout(() => setSettled(true), 700);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!active || summary) return;
    const start = new Date(active.startedAt).getTime();
    const tick = () =>
      setBaseElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [active?.id, active?.startedAt, summary]);

  // The stored duration acts as a manual offset so the timer can be adjusted
  // by the user and still survives leaving the screen.
  const manualOffset = active?.durationSec ?? 0;
  const elapsed = Math.min(MAX_WORKOUT_SECONDS, Math.max(0, baseElapsed + manualOffset));

  const openTimerEditor = () => {
    setTimerInput(String(Math.round(elapsed / 60)));
    setTimerEditorOpen(true);
  };

  const applyTimer = (minutes: number) => {
    const safe = Math.max(0, Math.min(MAX_WORKOUT_MINUTES, Math.round(minutes)));
    const target = safe * 60;
    const offset = target - baseElapsed;
    updateActiveSession((session) => ({ ...session, durationSec: offset }));
    setTimerEditorOpen(false);
    showToast(`Timer set to ${safe} min.`, 'success');
  };

  const volume = useMemo(
    () => (active ? computeVolume(active.exercises) : 0),
    [active]
  );
  const totalSets = useMemo(
    () => (active ? active.exercises.reduce((sum, ex) => sum + ex.sets.length, 0) : 0),
    [active]
  );
  const liveCalories = computeCalories(
    Math.max(elapsed, 60),
    volume,
    data.profile?.weightKg ?? 70
  );

  useEffect(() => {
    if (rest <= 0) return;
    const id = setTimeout(() => {
      if (rest === 1) haptic('success');
      setRest((value) => Math.max(0, value - 1));
    }, 1000);
    return () => clearTimeout(id);
  }, [rest]);

  const startRest = (seconds = 60) => {
    haptic('light');
    setRest(seconds);
  };

  const updateSet = (exerciseId: string, setId: string, patch: Partial<SetEntry>) => {
    updateActiveSession((session) => ({
      ...session,
      exercises: session.exercises.map((exercise) =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: exercise.sets.map((set) =>
                set.id === setId ? { ...set, ...patch } : set
              ),
            }
          : exercise
      ),
    }));
  };

  const addSet = (exerciseId: string) => {
    haptic('light');
    updateActiveSession((session) => ({
      ...session,
      exercises: session.exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const last = exercise.sets[exercise.sets.length - 1];
        return {
          ...exercise,
          sets: [
            ...exercise.sets,
            {
              id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              reps: last?.reps ?? 10,
              weight: last?.weight ?? 0,
            },
          ],
        };
      }),
    }));
    startRest(60);
  };

  const removeSet = (exerciseId: string, setId: string) => {
    updateActiveSession((session) => ({
      ...session,
      exercises: session.exercises.map((exercise) =>
        exercise.id === exerciseId
          ? { ...exercise, sets: exercise.sets.filter((set) => set.id !== setId) }
          : exercise
      ),
    }));
  };

  const removeExercise = (exerciseId: string) => {
    haptic('light');
    updateActiveSession((session) => ({
      ...session,
      exercises: session.exercises.filter((exercise) => exercise.id !== exerciseId),
    }));
  };

  const addExercise = (name: string, muscle: Muscle) => {
    haptic('success');
    const log: ExerciseLog = {
      id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      muscle,
      sets: [{ id: `set_${Date.now()}_a`, reps: 10, weight: 0 }],
    };
    updateActiveSession((session) => ({
      ...session,
      exercises: [...session.exercises, log],
    }));
    setPickerOpen(false);
  };

  const finish = () => {
    if (totalSets === 0) {
      showToast('Add at least one set before finishing.', 'error');
      return;
    }
    haptic('success');
    const completed = finishWorkout(Math.max(elapsed, 60));
    if (completed) setSummary(completed);
  };

  const discard = () => {
    haptic('medium');
    discardWorkout();
    router.back();
  };

  if (summary) {
    return (
      <SummaryView
        session={summary}
        unit={data.unit}
        onDone={() => router.back()}
      />
    );
  }

  if (!active) {
    if (!settled) {
      return (
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.emptyWrap}>
            <Skeleton width={180} height={26} />
            <Skeleton width={260} height={14} />
            <Skeleton width={220} height={14} />
          </View>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIcon}>
            <Dumbbell size={26} color={colors.accent} />
          </View>
          <AppText variant="h2" style={styles.emptyTitle}>
            No active session
          </AppText>
          <AppText variant="small" tone="muted" style={styles.emptyText}>
            Start a workout from the Workouts or My Plan tab and your sets will save
            here instantly.
          </AppText>
          <Button label="Back to workouts" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => setDiscardConfirm(true)}
            accessibilityRole="button"
            accessibilityLabel="Close workout"
            style={styles.close}
          >
            <X size={20} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={openTimerEditor}
            accessibilityRole="button"
            accessibilityLabel="Edit workout duration"
            style={styles.headerCenter}
          >
            <AppText variant="caption" tone="faint">
              ACTIVE SESSION
            </AppText>
            <AppText variant="h3" style={styles.timer}>
              {formatDuration(elapsed)}
            </AppText>
            <AppText variant="caption" tone="accent" style={styles.timerHint}>
              Tap to edit
            </AppText>
          </Pressable>
          <View style={styles.unitToggle}>
            {(['kg', 'lb'] as Unit[]).map((u) => (
              <Pressable
                key={u}
                onPress={() => setUnit(u)}
                accessibilityRole="button"
                accessibilityState={{ selected: data.unit === u }}
                accessibilityLabel={`Use ${u}`}
                style={[styles.unitItem, data.unit === u && styles.unitItemActive]}
              >
                <AppText
                  variant="caption"
                  tone={data.unit === u ? 'accent' : 'faint'}
                  style={styles.unitText}
                >
                  {u}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>

        {timerEditorOpen ? (
          <View style={styles.timerEditor}>
            <View style={styles.timerEditorHeader}>
              <AppText variant="label" tone="muted">
                Set duration
              </AppText>
              <Pressable
                onPress={() => setTimerEditorOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close duration editor"
                hitSlop={8}
              >
                <X size={16} color={colors.textFaint} />
              </Pressable>
            </View>
            <View style={styles.timerEditorRow}>
              <Pressable
                onPress={() =>
                  applyTimer(Math.max(0, (parseNumber(timerInput) || 0) - 5))
                }
                accessibilityRole="button"
                accessibilityLabel="Subtract 5 minutes"
                style={styles.timerStep}
              >
                <Minus size={16} color={colors.textMuted} />
              </Pressable>
              <View style={styles.timerInputWrap}>
                <TextInput
                  value={timerInput}
                  onChangeText={setTimerInput}
                  keyboardType="number-pad"
                  inputMode="numeric"
                  placeholder="45"
                  placeholderTextColor={colors.textFaint}
                  style={styles.timerInput}
                  selectionColor={colors.accent}
                  accessibilityLabel="Duration in minutes"
                  maxLength={3}
                />
                <AppText variant="caption" tone="faint">
                  minutes (max {MAX_WORKOUT_MINUTES})
                </AppText>
              </View>
              <Pressable
                onPress={() =>
                  applyTimer((parseNumber(timerInput) || 0) + 5)
                }
                accessibilityRole="button"
                accessibilityLabel="Add 5 minutes"
                style={styles.timerStep}
              >
                <Plus size={16} color={colors.textMuted} />
              </Pressable>
            </View>
            <View style={styles.timerEditorActions}>
              <Button
                label="Apply"
                size="sm"
                onPress={() => applyTimer(parseNumber(timerInput))}
                style={styles.timerApply}
              />
              <Button
                label="Reset to clock"
                size="sm"
                variant="ghost"
                onPress={() => {
                  updateActiveSession((session) => ({ ...session, durationSec: 0 }));
                  setTimerEditorOpen(false);
                  showToast('Timer reset to the wall clock.', 'info');
                }}
                style={styles.timerReset}
              />
            </View>
          </View>
        ) : null}

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.titleRow}>
            <View style={styles.titleText}>
              <AppText variant="h1">{active.name}</AppText>
              <AppText variant="caption" tone="faint">
                Started {new Date(active.startedAt).toLocaleTimeString(undefined, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </AppText>
            </View>
            <Pressable
              onPress={() => startRest(60)}
              accessibilityRole="button"
              accessibilityLabel="Start a 60 second rest timer"
              style={styles.restButton}
            >
              <Clock size={14} color={colors.accent} />
              <AppText variant="caption" tone="accent" style={styles.restButtonText}>
                Rest 60s
              </AppText>
            </Pressable>
          </View>

          <View style={styles.liveStats}>
            <LiveStat icon={<Clock size={13} color={colors.textFaint} />} label="Time" value={formatDuration(elapsed)} />
            <LiveStat icon={<Dumbbell size={13} color={colors.textFaint} />} label="Sets" value={`${totalSets}`} />
            <LiveStat
              icon={<Trophy size={13} color={colors.textFaint} />}
              label="Volume"
              value={formatVolume(volume, data.unit)}
            />
            <LiveStat
              icon={<Flame size={13} color={colors.textFaint} />}
              label="Est. burn"
              value={`${liveCalories}`}
            />
          </View>

          {active.exercises.length === 0 ? (
            <Card style={styles.noExerciseCard}>
              <Dumbbell size={22} color={colors.textFaint} />
              <AppText variant="body" style={styles.noExerciseTitle}>
                Add your first exercise
              </AppText>
              <AppText variant="caption" tone="faint" style={styles.noExerciseText}>
                Pick from the exercise library. Each set saves as you type, even with
                no connection.
              </AppText>
            </Card>
          ) : (
            <View style={styles.exerciseList}>
              {active.exercises.map((exercise) => (
                <Card key={exercise.id} style={styles.exerciseCard}>
                  <View style={styles.exerciseHeader}>
                    <View style={styles.exerciseHeaderText}>
                      <AppText variant="h3" style={styles.exerciseName}>
                        {exercise.name}
                      </AppText>
                      <AppText variant="caption" tone="faint">
                        {exercise.muscle}
                      </AppText>
                    </View>
                    <Pressable
                      onPress={() => removeExercise(exercise.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${exercise.name}`}
                      style={styles.iconButton}
                      hitSlop={6}
                    >
                      <Trash2 size={15} color={colors.textFaint} />
                    </Pressable>
                  </View>

                  <View style={styles.setTableHeader}>
                    <AppText variant="caption" tone="faint" style={styles.setColIndex}>
                      SET
                    </AppText>
                    <AppText variant="caption" tone="faint" style={styles.setColInput}>
                      REPS
                    </AppText>
                    <AppText variant="caption" tone="faint" style={styles.setColInput}>
                      WEIGHT ({data.unit})
                    </AppText>
                    <View style={styles.setColRemove} />
                  </View>

                  {exercise.sets.map((set, index) => (
                    <SetRow
                      key={set.id}
                      index={index + 1}
                      set={set}
                      unit={data.unit}
                      onChange={(patch) => updateSet(exercise.id, set.id, patch)}
                      onRemove={() => removeSet(exercise.id, set.id)}
                    />
                  ))}

                  <Pressable
                    onPress={() => addSet(exercise.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Add a set to ${exercise.name}`}
                    style={styles.addSet}
                  >
                    <Plus size={15} color={colors.accent} />
                    <AppText variant="caption" tone="accent" style={styles.addSetText}>
                      Add set
                    </AppText>
                  </Pressable>
                </Card>
              ))}
            </View>
          )}

          <Pressable
            onPress={() => {
              haptic('light');
              setPickerOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add exercise"
            style={styles.addExercise}
          >
            <Plus size={18} color={colors.accent} />
            <AppText variant="body" tone="accent" style={styles.addExerciseText}>
              Add exercise
            </AppText>
          </Pressable>
        </ScrollView>

        <View style={styles.footer}>
          {rest > 0 ? (
            <RestBar
              remaining={rest}
              onAdd={() => setRest((value) => Math.min(600, value + 15))}
              onSub={() => setRest((value) => Math.max(0, value - 15))}
              onSkip={() => setRest(0)}
            />
          ) : null}
          {discardConfirm ? (
            <View style={styles.discardBar}>
              <AppText variant="small" tone="muted" style={styles.discardText}>
                Discard this session? Logged sets will be lost.
              </AppText>
              <Pressable
                onPress={() => setDiscardConfirm(false)}
                accessibilityRole="button"
                accessibilityLabel="Keep training"
                style={styles.discardKeep}
              >
                <AppText variant="caption" style={styles.discardKeepText}>
                  Keep training
                </AppText>
              </Pressable>
              <Pressable
                onPress={discard}
                accessibilityRole="button"
                accessibilityLabel="Discard workout"
                style={styles.discardButton}
              >
                <AppText variant="caption" tone="danger" style={styles.discardButtonText}>
                  Discard
                </AppText>
              </Pressable>
            </View>
          ) : (
            <Button
              label="Finish workout"
              onPress={finish}
              size="lg"
              icon={<Check size={18} color={colors.onAccent} strokeWidth={3} />}
            />
          )}
        </View>
      </KeyboardAvoidingView>

      <ExercisePicker
        visible={pickerOpen}
        injuries={data.profile?.injuries ?? []}
        onClose={() => setPickerOpen(false)}
        onAdd={addExercise}
      />
    </SafeAreaView>
  );
}

function SetRow({
  index,
  set,
  unit,
  onChange,
  onRemove,
}: {
  index: number;
  set: SetEntry;
  unit: Unit;
  onChange: (patch: Partial<SetEntry>) => void;
  onRemove: () => void;
}) {
  const [repsText, setRepsText] = useState(String(set.reps));
  const [weightText, setWeightText] = useState(
    String(unit === 'kg' ? set.weight : round(kgToLb(set.weight), 1))
  );
  const previousUnit = React.useRef(unit);

  useEffect(() => {
    if (previousUnit.current !== unit) {
      setWeightText(String(unit === 'kg' ? set.weight : round(kgToLb(set.weight), 1)));
      previousUnit.current = unit;
    }
  }, [unit, set.weight]);

  return (
    <View style={styles.setRow}>
      <View style={styles.setIndex}>
        <AppText variant="small" style={styles.setIndexText}>
          {index}
        </AppText>
      </View>
      <TextInput
        value={repsText}
        onChangeText={(text) => {
          setRepsText(text);
          onChange({ reps: Math.max(0, Math.round(parseNumber(text))) });
        }}
        keyboardType="number-pad"
        inputMode="numeric"
        placeholder="0"
        placeholderTextColor={colors.textFaint}
        style={styles.setInput}
        selectionColor={colors.accent}
        accessibilityLabel={`Set ${index} reps`}
        maxLength={3}
      />
      <TextInput
        value={weightText}
        onChangeText={(text) => {
          setWeightText(text);
          const parsed = parseNumber(text);
          onChange({ weight: unit === 'kg' ? parsed : round(lbToKg(parsed), 2) });
        }}
        keyboardType="decimal-pad"
        inputMode="decimal"
        placeholder="0"
        placeholderTextColor={colors.textFaint}
        style={styles.setInput}
        selectionColor={colors.accent}
        accessibilityLabel={`Set ${index} weight in ${unit}`}
        maxLength={6}
      />
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Remove set ${index}`}
        style={styles.setRemove}
        hitSlop={6}
      >
        <X size={14} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}

function LiveStat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.liveStat}>
      <View style={styles.liveStatTop}>
        {icon}
        <AppText variant="caption" tone="faint" style={styles.liveStatLabel}>
          {label}
        </AppText>
      </View>
      <AppText variant="small" style={styles.liveStatValue}>
        {value}
      </AppText>
    </View>
  );
}

function RestBar({
  remaining,
  onAdd,
  onSub,
  onSkip,
}: {
  remaining: number;
  onAdd: () => void;
  onSub: () => void;
  onSkip: () => void;
}) {
  return (
    <View style={styles.restBar}>
      <View style={styles.restInfo}>
        <View style={styles.restIcon}>
          <Clock size={16} color={colors.accent} />
        </View>
        <View style={styles.restInfoText}>
          <AppText variant="caption" tone="faint" style={styles.restLabel}>
            REST
          </AppText>
          <AppText variant="h3" style={styles.restTime}>
            {formatDuration(remaining)}
          </AppText>
        </View>
      </View>
      <View style={styles.restActions}>
        <Pressable
          onPress={onSub}
          accessibilityRole="button"
          accessibilityLabel="Reduce rest by 15 seconds"
          style={styles.restChip}
        >
          <Minus size={14} color={colors.textMuted} />
        </Pressable>
        <Pressable
          onPress={onAdd}
          accessibilityRole="button"
          accessibilityLabel="Add 15 seconds of rest"
          style={styles.restChip}
        >
          <Plus size={14} color={colors.textMuted} />
        </Pressable>
        <Pressable
          onPress={onSkip}
          accessibilityRole="button"
          accessibilityLabel="Skip rest"
          style={[styles.restChip, styles.restSkip]}
        >
          <AppText variant="caption" tone="accent" style={styles.restSkipText}>
            Skip
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

function SummaryView({
  session,
  unit,
  onDone,
}: {
  session: WorkoutSession;
  unit: Unit;
  onDone: () => void;
}) {
  const totalSets = session.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.summaryScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryInner}>
          <View style={styles.summaryBadge}>
            <CheckCircle2 size={34} color={colors.onAccent} />
          </View>
          <AppText variant="caption" tone="accent" style={styles.summaryEyebrow}>
            WORKOUT COMPLETE
          </AppText>
          <AppText variant="display" style={styles.summaryTitle}>
            {session.name}
          </AppText>
          <AppText variant="small" tone="muted" style={styles.summarySub}>
            Every set is saved. Here is what you put in today.
          </AppText>

          <View style={styles.summaryStats}>
            <View style={styles.summaryStat}>
              <Clock size={15} color={colors.textFaint} />
              <AppText variant="h2" style={styles.summaryStatValue}>
                {formatDuration(session.durationSec)}
              </AppText>
              <AppText variant="caption" tone="faint">
                Duration
              </AppText>
            </View>
            <View style={styles.summaryStat}>
              <Flame size={15} color={colors.textFaint} />
              <AppText variant="h2" style={styles.summaryStatValue}>
                {formatNumber(session.caloriesBurned)}
              </AppText>
              <AppText variant="caption" tone="faint">
                Calories
              </AppText>
            </View>
            <View style={styles.summaryStat}>
              <Trophy size={15} color={colors.textFaint} />
              <AppText variant="h2" style={styles.summaryStatValue}>
                {formatNumber(unit === 'lb' ? session.volume * 2.20462 : session.volume)}
              </AppText>
              <AppText variant="caption" tone="faint">
                {unit} volume
              </AppText>
            </View>
            <View style={styles.summaryStat}>
              <Dumbbell size={15} color={colors.textFaint} />
              <AppText variant="h2" style={styles.summaryStatValue}>
                {totalSets}
              </AppText>
              <AppText variant="caption" tone="faint">
                Sets
              </AppText>
            </View>
          </View>

          <Card style={styles.muscleCard}>
            <AppText variant="label" tone="muted">
              Muscle groups targeted
            </AppText>
            <View style={styles.muscleWrap}>
              {session.muscles.length === 0 ? (
                <AppText variant="small" tone="faint">
                  No muscle groups logged.
                </AppText>
              ) : (
                session.muscles.map((muscle) => (
                  <View key={muscle} style={styles.summaryMuscle}>
                    <Check size={12} color={colors.accent} strokeWidth={3} />
                    <AppText variant="small" tone="accent" style={styles.summaryMuscleText}>
                      {muscle}
                    </AppText>
                  </View>
                ))
              )}
            </View>
          </Card>

          <Card style={styles.summaryList}>
            {session.exercises.map((exercise) => (
              <View key={exercise.id} style={styles.summaryRow}>
                <View style={styles.summaryRowText}>
                  <AppText variant="small" style={styles.summaryRowName}>
                    {exercise.name}
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    {exercise.muscle} · {exercise.sets.length} sets
                  </AppText>
                </View>
                <AppText variant="caption" tone="muted" style={styles.summaryRowSets}>
                  {exercise.sets
                    .map(
                      (set) =>
                        `${set.reps}×${
                          unit === 'lb' ? round(kgToLb(set.weight), 1) : set.weight
                        }`
                    )
                    .join(' · ')}
                </AppText>
              </View>
            ))}
          </Card>

          <Button label="Done" onPress={onDone} size="lg" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center', gap: 1 },
  timer: { fontVariant: ['tabular-nums'] },
  timerHint: { fontSize: 9, fontWeight: '700' },
  timerEditor: {
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  timerEditorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerEditorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  timerStep: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerInputWrap: { alignItems: 'center', gap: 2, minWidth: 120 },
  timerInput: {
    minWidth: 100,
    textAlign: 'center',
    color: colors.text,
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    outlineStyle: 'none',
  } as never,
  timerEditorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  timerApply: { minWidth: 120 },
  timerReset: { flex: 1 },
  unitToggle: {
    flexDirection: 'row',
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 3,
  },
  unitItem: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
  },
  unitItemActive: { backgroundColor: colors.accentSoft },
  unitText: { fontWeight: '700' },
  scroll: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titleText: { flex: 1, gap: 2 },
  restButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.3)',
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
  },
  restButtonText: { fontWeight: '700' },
  restBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.3)',
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  restInfo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  restIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restInfoText: { gap: 0 },
  restLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  restTime: { fontVariant: ['tabular-nums'] },
  restActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  restChip: {
    width: 38,
    height: 36,
    borderRadius: 9,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restSkip: { width: 'auto', paddingHorizontal: spacing.md },
  restSkipText: { fontWeight: '700' },
  liveStats: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  liveStat: { flex: 1, gap: 4 },
  liveStatTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveStatLabel: { fontSize: 9, fontWeight: '600' },
  liveStatValue: { fontWeight: '700', fontVariant: ['tabular-nums'], fontSize: 13 },
  noExerciseCard: { marginTop: spacing.lg, alignItems: 'center', gap: spacing.sm },
  noExerciseTitle: { fontWeight: '700' },
  noExerciseText: { textAlign: 'center', lineHeight: 18 },
  exerciseList: { gap: spacing.md, marginTop: spacing.lg },
  exerciseCard: { gap: spacing.md },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  exerciseHeaderText: { flex: 1, gap: 1 },
  exerciseName: { fontSize: font.body + 1 },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setTableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  setColIndex: { width: 34, fontSize: 9, fontWeight: '700' },
  setColInput: { flex: 1, fontSize: 9, fontWeight: '700', textAlign: 'center' },
  setColRemove: { width: 30 },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  setIndex: {
    width: 34,
    height: 40,
    borderRadius: 9,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setIndexText: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  setInput: {
    flex: 1,
    height: 40,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    color: colors.text,
    fontSize: font.body,
    fontWeight: '600',
    textAlign: 'center',
    outlineStyle: 'none',
    fontVariant: ['tabular-nums'],
  } as never,
  setRemove: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSet: {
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
  addSetText: { fontWeight: '700' },
  addExercise: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  addExerciseText: { fontWeight: '700' },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  discardBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,97,97,0.25)',
    padding: spacing.md,
  },
  discardText: { flex: 1, minWidth: 140 },
  discardKeep: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.cardAlt,
  },
  discardKeepText: { fontWeight: '700' },
  discardButton: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,97,97,0.16)',
  },
  discardButtonText: { fontWeight: '700' },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { textAlign: 'center' },
  emptyText: { textAlign: 'center', maxWidth: 320, lineHeight: 20 },
  summaryScroll: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.xl,
  },
  summaryInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryBadge: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  summaryEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1, marginTop: spacing.sm },
  summaryTitle: { textAlign: 'center' },
  summarySub: { textAlign: 'center', maxWidth: 300, lineHeight: 20 },
  summaryStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.lg,
    alignSelf: 'stretch',
  },
  summaryStat: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: 2,
  },
  summaryStatValue: { fontVariant: ['tabular-nums'], marginTop: 2 },
  muscleCard: { alignSelf: 'stretch', gap: spacing.md },
  muscleWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  summaryMuscle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 11,
  },
  summaryMuscleText: { fontWeight: '600' },
  summaryList: { alignSelf: 'stretch', gap: spacing.md },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.md,
  },
  summaryRowText: { flex: 1, gap: 1 },
  summaryRowName: { fontWeight: '700' },
  summaryRowSets: { flexShrink: 1, textAlign: 'right', fontSize: 10 },
});
