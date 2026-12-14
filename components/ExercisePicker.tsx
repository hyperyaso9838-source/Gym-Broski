import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  AlertTriangle,
  Dumbbell,
  Info,
  Plus,
  Search,
  Smartphone,
  Users,
  Wifi,
  X,
} from 'lucide-react-native';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';
import { Input } from './Input';
import { ExerciseTutorialModal, TutorialTarget } from './ExerciseTutorialModal';
import { EXERCISE_LIBRARY, MUSCLE_GROUPS } from '@/lib/exercises';
import { Muscle } from '@/lib/types';
import { haptic } from '@/lib/haptics';
import {
  TieredExercise,
  searchExercisesTiered,
  shareExercise,
} from '@/lib/tieredSearch';

/** Filter labels shown directly under the search bar. */
const FILTERS = [
  'All',
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Core',
] as const;

const BICEPS_PATTERN = /curl|bicep/;
const TRICEPS_PATTERN = /tricep|pushdown|skull|close[- ]?grip|dip|extension/;

/**
 * "Legs" is a display group covering every lower-body bucket. Biceps and
 * triceps split the coarse Arms bucket by exercise name, since the library
 * stores both as "Arms".
 */
function matchesFilter(
  exercise: { name: string; muscle: Muscle },
  filter: string
): boolean {
  if (filter === 'All') return true;
  if (filter === 'Legs') {
    return (
      exercise.muscle === 'Quads' ||
      exercise.muscle === 'Hamstrings' ||
      exercise.muscle === 'Glutes' ||
      exercise.muscle === 'Calves'
    );
  }
  if (filter === 'Biceps') {
    return exercise.muscle === 'Arms' && BICEPS_PATTERN.test(exercise.name.toLowerCase());
  }
  if (filter === 'Triceps') {
    return (
      exercise.muscle === 'Arms' && TRICEPS_PATTERN.test(exercise.name.toLowerCase())
    );
  }
  return exercise.muscle === filter;
}

interface Props {
  visible: boolean;
  injuries: string[];
  onClose: () => void;
  onAdd: (name: string, muscle: Muscle) => void;
  title?: string;
}

export function ExercisePicker({
  visible,
  injuries,
  onClose,
  onAdd,
  title = 'Add exercise',
}: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('All');
  const [tiered, setTiered] = useState<TieredExercise[]>([]);
  const [tierCounts, setTierCounts] = useState({
    local: 0,
    shared: 0,
    live: 0,
  });
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteTried, setRemoteTried] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<Muscle>('Chest');
  const [tutorialTarget, setTutorialTarget] = useState<TutorialTarget | null>(null);

  const openTutorial = (name: string, muscle: Muscle, equipment?: string) => {
    setTutorialTarget({ name, muscle, equipment });
  };

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setFilter('All');
      setTiered([]);
      setRemoteLoading(false);
      setRemoteTried(false);
      setSearchError(null);
      setCustomName('');
    }
  }, [visible]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((exercise) => {
      if (filter !== 'All' && !matchesFilter(exercise, filter)) return false;
      if (!q) return true;
      return (
        exercise.name.toLowerCase().includes(q) ||
        exercise.muscle.toLowerCase().includes(q) ||
        exercise.equipment.toLowerCase().includes(q)
      );
    }).slice(0, 60);
  }, [query, filter]);

  /**
   * Searches the local device store, the shared Supabase cloud, and a direct
   * Google Gemini AI search. A Gemini failure is surfaced verbatim.
   */
  useEffect(() => {
    const term = query.trim();
    if (!visible || term.length < 3) {
      setTiered([]);
      setRemoteLoading(false);
      setRemoteTried(false);
      setSearchError(null);
      return;
    }
    let active = true;
    setRemoteLoading(true);
    setSearchError(null);
    const timer = setTimeout(async () => {
      try {
        const tieredFound = await searchExercisesTiered(term);
        if (!active) return;
        setTiered(tieredFound.results);
        setTierCounts(tieredFound.counts);
        setSearchError(tieredFound.error ?? null);
      } catch (error) {
        if (!active) return;
        setTiered([]);
        setSearchError(
          error instanceof Error ? error.message : 'Google AI search failed.'
        );
      } finally {
        if (active) {
          setRemoteLoading(false);
          setRemoteTried(true);
        }
      }
    }, 450);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, visible]);

  const localNames = useMemo(
    () => new Set(results.map((exercise) => exercise.name.toLowerCase())),
    [results]
  );

  const deviceResults = useMemo(
    () =>
      tiered.filter(
        (exercise) =>
          exercise.tier === 'local' &&
          !localNames.has(exercise.name.toLowerCase())
      ),
    [tiered, localNames]
  );

  const sharedResults = useMemo(
    () =>
      tiered.filter(
        (exercise) =>
          exercise.tier === 'shared' &&
          !localNames.has(exercise.name.toLowerCase())
      ),
    [tiered, localNames]
  );

  const webResults = useMemo(
    () =>
      tiered.filter(
        (exercise) =>
          exercise.tier === 'live' &&
          !localNames.has(exercise.name.toLowerCase())
      ),
    [tiered, localNames]
  );

  const addCustom = () => {
    const name = customName.trim();
    if (!name) return;
    onAdd(name, customMuscle);
    // Share it with the community so the next person finds it instantly.
    void shareExercise({
      name,
      primaryGroup: customMuscle,
      equipment: 'Bodyweight',
      description: '',
    });
    setCustomName('');
  };

  const liveCount = webResults.length;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <Pressable
          style={styles.modalDismiss}
          onPress={onClose}
          accessibilityLabel="Close exercise picker"
        />
        <KeyboardAvoidingView
          style={styles.modalAvoid}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <View style={styles.headerText}>
              <AppText variant="h2">{title}</AppText>
              <AppText variant="caption" tone="faint">
                {results.length} bundled · {deviceResults.length} device ·{' '}
                {tierCounts.shared} shared · {liveCount} live
              </AppText>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close exercise picker"
              style={styles.close}
            >
              <X size={19} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.pickerSearch}>
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="Search any exercise online"
              autoCapitalize="none"
              returnKeyType="search"
              right={<Search size={16} color={colors.textFaint} />}
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScroll}
            contentContainerStyle={styles.filterRow}
          >
            {FILTERS.map((group) => {
              const active = filter === group;
              return (
                <Pressable
                  key={group}
                  onPress={() => {
                    haptic('light');
                    setFilter(group);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter by ${group}`}
                  accessibilityState={{ selected: active }}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <AppText
                    variant="caption"
                    tone="default"
                    style={[styles.filterText, active && styles.filterTextActive]}
                  >
                    {group}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView
            contentContainerStyle={styles.pickerList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {results.map((exercise) => {
              const unsafe = exercise.avoidFor.filter((injury) =>
                injuries.includes(injury)
              );
              return (
                <Pressable
                  key={`${exercise.name}-${exercise.muscle}`}
                  onPress={() => onAdd(exercise.name, exercise.muscle)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${exercise.name}`}
                  style={({ pressed }) => [
                    styles.pickerRow,
                    pressed && styles.pickerRowPressed,
                  ]}
                >
                  <View style={styles.pickerIcon}>
                    <Dumbbell size={16} color={colors.accent} />
                  </View>
                  <View style={styles.pickerText}>
                    <AppText variant="small" style={styles.pickerName}>
                      {exercise.name}
                    </AppText>
                    <AppText variant="caption" tone="faint">
                      {exercise.muscle} · {exercise.equipment}
                    </AppText>
                    {unsafe.length > 0 ? (
                      <View style={styles.caution}>
                        <AlertTriangle size={11} color={colors.fat} />
                        <AppText variant="caption" tone="faint" style={styles.cautionText}>
                          Loads {unsafe.map((injury) => injury.replace('_', ' ')).join(', ')} — you flagged this
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={() =>
                      openTutorial(exercise.name, exercise.muscle, exercise.equipment)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`How to do ${exercise.name}`}
                    hitSlop={8}
                    style={styles.tutorialButton}
                  >
                    <Info size={16} color={colors.textMuted} />
                  </Pressable>
                  <Plus size={16} color={colors.textFaint} />
                </Pressable>
              );
            })}

            {query.trim().length >= 3 ? (
              <View style={styles.remoteSection}>
                {deviceResults.length > 0 ? (
                  <View style={styles.communityHeader}>
                    <Smartphone size={13} color={colors.info} />
                    <AppText variant="caption" tone="accent" style={styles.remoteHeaderText}>
                      SAVED ON THIS DEVICE
                    </AppText>
                  </View>
                ) : null}

                {deviceResults.map((exercise) => (
                  <ExerciseRow
                    key={exercise.id}
                    name={exercise.name}
                    group={exercise.primaryGroup}
                    equipment={exercise.equipment}
                    form={exercise.form}
                    badge={exercise.detail}
                    onPress={() => onAdd(exercise.name, exercise.muscle)}
                    onTutorial={() =>
                      openTutorial(exercise.name, exercise.muscle, exercise.equipment)
                    }
                  />
                ))}

                {sharedResults.length > 0 ? (
                  <View style={styles.communityHeader}>
                    <Users size={13} color={colors.info} />
                    <AppText variant="caption" tone="accent" style={styles.remoteHeaderText}>
                      SHARED BY THE COMMUNITY
                    </AppText>
                  </View>
                ) : null}

                {sharedResults.map((exercise) => (
                  <ExerciseRow
                    key={exercise.id}
                    name={exercise.name}
                    group={exercise.primaryGroup}
                    equipment={exercise.equipment}
                    form={exercise.form}
                    badge={exercise.detail}
                    onPress={() => onAdd(exercise.name, exercise.muscle)}
                    onTutorial={() =>
                      openTutorial(exercise.name, exercise.muscle, exercise.equipment)
                    }
                  />
                ))}

                <View style={styles.remoteHeader}>
                  <Wifi size={13} color={colors.accent} />
                  <AppText variant="caption" tone="accent" style={styles.remoteHeaderText}>
                    {remoteLoading ? 'SEARCHING WITH GOOGLE AI…' : 'GOOGLE AI RESULTS'}
                  </AppText>
                </View>

                {remoteLoading && webResults.length === 0 ? (
                  <View style={styles.aiLoadingRow}>
                    <ActivityIndicator size="small" color={colors.accent} />
                    <AppText variant="caption" tone="muted">
                      Searching with Google AI…
                    </AppText>
                  </View>
                ) : null}

                {webResults.map((exercise) => (
                  <ExerciseRow
                    key={exercise.id}
                    name={exercise.name}
                    group={exercise.primaryGroup}
                    equipment={exercise.equipment}
                    form={exercise.form}
                    badge={exercise.detail}
                    onPress={() => onAdd(exercise.name, exercise.muscle)}
                    onTutorial={() =>
                      openTutorial(exercise.name, exercise.muscle, exercise.equipment)
                    }
                  />
                ))}

                {!remoteLoading && searchError ? (
                  <View style={styles.aiErrorRow}>
                    <AlertTriangle size={13} color={colors.danger} />
                    <AppText variant="caption" tone="danger" style={styles.aiErrorText}>
                      {searchError}
                    </AppText>
                  </View>
                ) : null}

                {!remoteLoading && remoteTried && !searchError && tiered.length === 0 ? (
                  <AppText variant="caption" tone="faint" style={styles.remoteEmpty}>
                    Nothing found for “{query.trim()}” on this device, in the community
                    database or on Google AI. Add it as a custom exercise below.
                  </AppText>
                ) : null}
              </View>
            ) : null}

            <View style={styles.customCard}>
              <AppText variant="label" tone="muted">
                Custom exercise
              </AppText>
              <View style={styles.customRow}>
                <Input
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder="e.g. Landmine press"
                  autoCapitalize="words"
                  containerStyle={styles.customInput}
                />
                <Pressable
                  onPress={addCustom}
                  accessibilityRole="button"
                  accessibilityLabel="Add custom exercise"
                  style={[styles.customAdd, !customName.trim() && styles.customAddDisabled]}
                >
                  <Plus size={18} color={colors.onAccent} />
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.customMuscleRow}
              >
                {MUSCLE_GROUPS.map((group) => (
                  <Pressable
                    key={group}
                    onPress={() => setCustomMuscle(group)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: customMuscle === group }}
                    style={[
                      styles.filterChip,
                      customMuscle === group && styles.filterChipActive,
                    ]}
                  >
                    <AppText
                      variant="caption"
                      style={[
                        styles.filterText,
                        customMuscle === group && styles.filterTextActive,
                      ]}
                    >
                      {group}
                    </AppText>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>

      <ExerciseTutorialModal
        visible={Boolean(tutorialTarget)}
        exercise={tutorialTarget}
        onClose={() => setTutorialTarget(null)}
      />
    </Modal>
  );
}

function ExerciseRow({
  name,
  group,
  equipment,
  form,
  badge,
  onPress,
  onTutorial,
}: {
  name: string;
  group: string;
  equipment: string;
  form?: string;
  badge?: string;
  onPress: () => void;
  onTutorial: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Add ${name}`}
      style={({ pressed }) => [
        styles.pickerRow,
        pressed && styles.pickerRowPressed,
      ]}
    >
      <View style={styles.pickerIcon}>
        <Dumbbell size={16} color={colors.accent} />
      </View>
      <View style={styles.pickerText}>
        <View style={styles.rowTitleLine}>
          <AppText variant="small" style={styles.pickerName} numberOfLines={1}>
            {name}
          </AppText>
          {badge ? (
            <View style={styles.rowBadge}>
              <AppText variant="caption" tone="faint" style={styles.rowBadgeText}>
                {badge}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="caption" tone="muted">
          {group} · {equipment}
        </AppText>
        {form ? (
          <AppText variant="caption" tone="faint" style={styles.formText}>
            {form}
          </AppText>
        ) : null}
      </View>
      <Pressable
        onPress={onTutorial}
        accessibilityRole="button"
        accessibilityLabel={`How to do ${name}`}
        hitSlop={8}
        style={styles.tutorialButton}
      >
        <Info size={16} color={colors.textMuted} />
      </Pressable>
      <Plus size={16} color={colors.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalDismiss: { flex: 1 },
  modalAvoid: { width: '100%' },
  modalSheet: {
    maxHeight: '88%',
    backgroundColor: colors.bgSoft,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingTop: spacing.sm,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  headerText: { flex: 1, gap: 2 },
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
  pickerSearch: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  filterScroll: { flexGrow: 0, flexShrink: 0, minHeight: 46 },
  filterRow: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  filterChip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 15,
    flexShrink: 0,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  filterText: { fontWeight: '700', fontSize: 12, color: '#FFFFFF' },
  filterTextActive: { color: colors.onAccent, fontWeight: '800' },
  pickerList: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 280,
    gap: spacing.sm,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 62,
  },
  pickerRowPressed: { backgroundColor: colors.cardAlt },
  tutorialButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickerIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerText: { flex: 1, gap: 1 },
  pickerName: { fontWeight: '700' },
  formText: { fontSize: 10, lineHeight: 14, marginTop: 2 },
  caution: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  cautionText: { fontSize: 10 },
  remoteSection: { gap: spacing.sm, marginTop: spacing.md },
  remoteHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  communityHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs },
  remoteHeaderText: { fontWeight: '800', letterSpacing: 0.8, fontSize: 10 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowBadgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  remoteEmpty: { lineHeight: 17 },
  aiLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  aiErrorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'rgba(255,97,97,0.3)',
  },
  aiErrorText: { flex: 1, lineHeight: 16 },
  customCard: {
    marginTop: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  customRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  customInput: { flex: 1 },
  customAdd: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customAddDisabled: { opacity: 0.4 },
  customMuscleRow: { gap: spacing.sm },
});
