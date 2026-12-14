import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  AlertTriangle,
  Dumbbell,
  Play,
  Wind,
  X,
} from 'lucide-react-native';
import { ExerciseTutorial, resolveVideoUrl } from '@/data/exerciseTutorials';
import { previewIntensity } from '@/lib/muscleIntensity';
import { resolveExerciseTutorial } from '@/lib/tutorialCache';
import { Muscle } from '@/lib/types';
import { haptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';
import { MuscleHeatmap } from './MuscleHeatmap';

export interface TutorialTarget {
  name: string;
  muscle: Muscle;
  equipment?: string;
}

interface Props {
  visible: boolean;
  exercise: TutorialTarget | null;
  onClose: () => void;
}

export function ExerciseTutorialModal({ visible, exercise, onClose }: Props) {
  const [tutorial, setTutorial] = useState<ExerciseTutorial | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !exercise) return;
    let active = true;
    setLoading(true);
    setTutorial(null);
    resolveExerciseTutorial(exercise)
      .then((result) => {
        if (active) setTutorial(result);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, exercise?.name, exercise?.muscle, exercise?.equipment]);

  const intensity = useMemo(
    () => previewIntensity(tutorial?.primary ?? [], tutorial?.secondary ?? []),
    [tutorial]
  );

  const openVideo = () => {
    if (!exercise) return;
    haptic('light');
    const url = resolveVideoUrl({
      name: exercise.name,
      youtubeVideoId: tutorial?.youtubeVideoId,
    });
    void Linking.openURL(url).catch(() => {
      // No YouTube app / handler — fall back to the search page.
      void Linking.openURL(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(
          `${exercise.name} proper form tutorial`
        )}`
      );
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismiss}
          onPress={onClose}
          accessibilityLabel="Close tutorial"
        />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerText}>
              <AppText variant="caption" tone="accent" style={styles.eyebrow}>
                EXERCISE TUTORIAL
              </AppText>
              <AppText variant="h2" numberOfLines={2}>
                {exercise?.name ?? 'Tutorial'}
              </AppText>
              {tutorial ? (
                <View style={styles.metaRow}>
                  <Dumbbell size={12} color={colors.textFaint} />
                  <AppText variant="caption" tone="faint">
                    {tutorial.equipment}
                  </AppText>
                </View>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close tutorial"
              style={styles.close}
            >
              <X size={19} color={colors.text} />
            </Pressable>
          </View>

          {loading || !tutorial ? (
            <View style={styles.loading}>
              <ActivityIndicator size="small" color={colors.accent} />
              <AppText variant="small" tone="muted">
                Preparing your tutorial…
              </AppText>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.preview}>
                <MuscleHeatmap intensity={intensity} compact />
                <View style={styles.previewMuscles}>
                  <AppText variant="label" tone="muted">
                    Primary
                  </AppText>
                  <View style={styles.muscleChips}>
                    {tutorial.primary.map((region) => (
                      <View key={region} style={[styles.chip, styles.chipPrimary]}>
                        <AppText variant="caption" style={styles.chipPrimaryText}>
                          {region}
                        </AppText>
                      </View>
                    ))}
                  </View>
                  {tutorial.secondary.length > 0 ? (
                    <>
                      <AppText variant="label" tone="muted" style={styles.secondaryLabel}>
                        Secondary
                      </AppText>
                      <View style={styles.muscleChips}>
                        {tutorial.secondary.map((region) => (
                          <View key={region} style={styles.chip}>
                            <AppText variant="caption" tone="muted">
                              {region}
                            </AppText>
                          </View>
                        ))}
                      </View>
                    </>
                  ) : null}
                </View>
              </View>

              <Pressable
                onPress={openVideo}
                accessibilityRole="button"
                accessibilityLabel={`Watch a form video for ${exercise?.name ?? 'this exercise'}`}
                style={styles.videoButton}
              >
                <View style={styles.videoIcon}>
                  <Play size={15} color={colors.white} fill={colors.white} />
                </View>
                <View style={styles.videoTextWrap}>
                  <AppText variant="body" style={styles.videoText}>
                    Watch Form Video
                  </AppText>
                  <AppText variant="caption" style={styles.videoSub}>
                    Opens the form tutorial in YouTube
                  </AppText>
                </View>
              </Pressable>

              <View style={styles.section}>
                <AppText variant="label" tone="muted">
                  Setup &amp; execution
                </AppText>
                {tutorial.steps.map((step, index) => (
                  <View key={`${index}-${step}`} style={styles.stepRow}>
                    <View style={styles.stepNumber}>
                      <AppText variant="caption" style={styles.stepNumberText}>
                        {index + 1}
                      </AppText>
                    </View>
                    <AppText variant="small" style={styles.stepText}>
                      {step}
                    </AppText>
                  </View>
                ))}
              </View>

              <View style={[styles.callout, styles.breathing]}>
                <Wind size={16} color={colors.info} />
                <View style={styles.calloutText}>
                  <AppText variant="label" tone="muted">
                    Breathing
                  </AppText>
                  <AppText variant="small" style={styles.calloutBody}>
                    {tutorial.breathing}
                  </AppText>
                </View>
              </View>

              <View style={styles.section}>
                <AppText variant="label" tone="muted">
                  Common mistakes
                </AppText>
                {tutorial.mistakes.map((mistake, index) => (
                  <View key={`${index}-${mistake}`} style={styles.mistakeRow}>
                    <AlertTriangle size={13} color={colors.fat} />
                    <AppText variant="small" tone="muted" style={styles.mistakeText}>
                      {mistake}
                    </AppText>
                  </View>
                ))}
              </View>

              {tutorial.source === 'template' ? (
                <AppText variant="caption" tone="faint" style={styles.sourceNote}>
                  Showing an equipment-based form template. Reconnect to Google AI for
                  a tailored tutorial — it will be saved for next time.
                </AppText>
              ) : null}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  dismiss: { flex: 1 },
  sheet: {
    maxHeight: '90%',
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  headerText: { flex: 1, gap: 2 },
  eyebrow: { fontWeight: '800', letterSpacing: 1, fontSize: 9 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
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
  loading: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.huge },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.huge,
    gap: spacing.lg,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  previewMuscles: { flex: 1, gap: spacing.xs },
  secondaryLabel: { marginTop: spacing.xs },
  muscleChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  chip: {
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingHorizontal: 9,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipPrimary: {
    backgroundColor: colors.accentSoft,
    borderColor: 'rgba(255,107,0,0.4)',
  },
  chipPrimaryText: { color: colors.accent, fontWeight: '700' },
  section: { gap: spacing.sm },
  stepRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: { color: colors.accent, fontWeight: '800', fontSize: 10 },
  stepText: { flex: 1, lineHeight: 21 },
  callout: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  breathing: {
    backgroundColor: 'rgba(139,155,255,0.08)',
    borderColor: 'rgba(139,155,255,0.3)',
  },
  calloutText: { flex: 1, gap: 2 },
  calloutBody: { lineHeight: 20 },
  mistakeRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  mistakeText: { flex: 1, lineHeight: 20 },
  sourceNote: { lineHeight: 16 },
  videoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.md,
    minHeight: 58,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    backgroundColor: '#EF4444',
    marginTop: spacing.xs,
  },
  videoIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  videoTextWrap: { flex: 1, gap: 1 },
  videoText: { color: colors.white, fontWeight: '800' },
  videoSub: { color: 'rgba(255,255,255,0.85)', fontSize: 10 },
});
