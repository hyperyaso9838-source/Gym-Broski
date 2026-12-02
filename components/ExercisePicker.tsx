import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  AlertTriangle,
  Dumbbell,
  Plus,
  Search,
  Wifi,
  X,
} from 'lucide-react-native';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';
import { Input } from './Input';
import { EXERCISE_LIBRARY, MUSCLE_GROUPS } from '@/lib/exercises';
import { Muscle } from '@/lib/types';
import { LiveExercise, lookupExercisesCached } from '@/lib/liveLookup';
import { RemoteExercise, searchRemoteExercises } from '@/lib/wger';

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
  const [filter, setFilter] = useState<Muscle | 'All'>('All');
  const [remote, setRemote] = useState<RemoteExercise[]>([]);
  const [live, setLive] = useState<LiveExercise[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteTried, setRemoteTried] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<Muscle>('Chest');

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setFilter('All');
      setRemote([]);
      setLive([]);
      setRemoteLoading(false);
      setRemoteTried(false);
      setCustomName('');
    }
  }, [visible]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((exercise) => {
      if (filter !== 'All' && exercise.muscle !== filter) return false;
      if (!q) return true;
      return (
        exercise.name.toLowerCase().includes(q) ||
        exercise.muscle.toLowerCase().includes(q) ||
        exercise.equipment.toLowerCase().includes(q)
      );
    }).slice(0, 60);
  }, [query, filter]);

  useEffect(() => {
    const term = query.trim();
    if (!visible || term.length < 3) {
      setRemote([]);
      setLive([]);
      setRemoteLoading(false);
      setRemoteTried(false);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      const [liveFound, wgerFound] = await Promise.all([
        lookupExercisesCached(term).catch(() => []),
        searchRemoteExercises(term).catch(() => []),
      ]);
      if (!active) return;
      setLive(liveFound);
      setRemote(wgerFound);
      setRemoteLoading(false);
      setRemoteTried(true);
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
  const liveResults = live.filter(
    (exercise) => !localNames.has(exercise.name.toLowerCase())
  );
  const remoteResults = remote.filter(
    (exercise) =>
      !localNames.has(exercise.name.toLowerCase()) &&
      !liveResults.some((entry) => entry.name.toLowerCase() === exercise.name.toLowerCase())
  );

  const addCustom = () => {
    const name = customName.trim();
    if (!name) return;
    onAdd(name, customMuscle);
    setCustomName('');
  };

  const liveCount = liveResults.length + remoteResults.length;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <Pressable
          style={styles.modalDismiss}
          onPress={onClose}
          accessibilityLabel="Close exercise picker"
        />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <View style={styles.headerText}>
              <AppText variant="h2">{title}</AppText>
              <AppText variant="caption" tone="faint">
                {results.length} local · {liveCount} live from the web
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
            contentContainerStyle={styles.filterRow}
          >
            {(['All', ...MUSCLE_GROUPS] as (Muscle | 'All')[]).map((group) => (
              <Pressable
                key={group}
                onPress={() => setFilter(group)}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === group }}
                style={[styles.filterChip, filter === group && styles.filterChipActive]}
              >
                <AppText
                  variant="caption"
                  tone={filter === group ? 'accent' : 'muted'}
                  style={styles.filterText}
                >
                  {group}
                </AppText>
              </Pressable>
            ))}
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
                  <Plus size={16} color={colors.textFaint} />
                </Pressable>
              );
            })}

            {query.trim().length >= 3 ? (
              <View style={styles.remoteSection}>
                <View style={styles.remoteHeader}>
                  <Wifi size={13} color={colors.accent} />
                  <AppText variant="caption" tone="accent" style={styles.remoteHeaderText}>
                    LIVE FROM THE WEB
                  </AppText>
                  {remoteLoading ? (
                    <AppText variant="caption" tone="faint">
                      searching…
                    </AppText>
                  ) : null}
                </View>

                {liveResults.map((exercise) => (
                  <Pressable
                    key={exercise.id}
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
                      <AppText variant="caption" tone="muted">
                        {exercise.primaryGroup} · {exercise.equipment}
                      </AppText>
                      {exercise.form ? (
                        <AppText variant="caption" tone="faint" style={styles.formText}>
                          {exercise.form}
                        </AppText>
                      ) : null}
                    </View>
                    <Plus size={16} color={colors.textFaint} />
                  </Pressable>
                ))}

                {remoteResults.map((exercise) => (
                  <Pressable
                    key={exercise.id}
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
                      <AppText variant="caption" tone="muted">
                        {exercise.muscle} · {exercise.equipment}
                      </AppText>
                      {exercise.form ? (
                        <AppText variant="caption" tone="faint" style={styles.formText}>
                          {exercise.form}
                        </AppText>
                      ) : null}
                    </View>
                    <Plus size={16} color={colors.textFaint} />
                  </Pressable>
                ))}

                {!remoteLoading && remoteTried && liveCount === 0 ? (
                  <AppText variant="caption" tone="faint" style={styles.remoteEmpty}>
                    No online matches for “{query.trim()}”. Add it as a custom exercise
                    below.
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
                      tone={customMuscle === group ? 'accent' : 'muted'}
                      style={styles.filterText}
                    >
                      {group}
                    </AppText>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalDismiss: { flex: 1 },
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
  filterRow: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  filterChip: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: 'rgba(255,107,0,0.4)',
  },
  filterText: { fontWeight: '600' },
  pickerList: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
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
  remoteHeaderText: { fontWeight: '800', letterSpacing: 0.8, fontSize: 10 },
  remoteEmpty: { lineHeight: 17 },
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
