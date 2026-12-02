import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  HeartPulse,
  Sparkles,
  Target,
  Utensils,
} from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { ACTIVITY_LABELS } from '@/lib/nutrition';
import {
  ActivityLevel,
  Allergy,
  DietPref,
  Gender,
  Goal,
  HeightUnit,
  Injury,
  Profile,
  Unit,
} from '@/lib/types';
import { colors, font, layout, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Input } from '@/components/Input';
import { Segmented } from '@/components/Segmented';
import { ProgressRing } from '@/components/ProgressRing';
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, round } from '@/lib/utils';
import { haptic } from '@/lib/haptics';

const TOTAL_STEPS = 6;

const GOALS: { value: Goal; title: string; description: string; Icon: typeof Flame }[] = [
  { value: 'fat_loss', title: 'Fat loss', description: 'Drop fat while keeping muscle', Icon: Flame },
  { value: 'muscle_gain', title: 'Muscle gain', description: 'Add size and get stronger', Icon: Dumbbell },
  { value: 'maintenance', title: 'Maintenance', description: 'Recomp, energy, and consistency', Icon: Target },
];

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

const ACTIVITIES: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'very_active'];

const INJURIES: { value: Injury; label: string }[] = [
  { value: 'knee', label: 'Knees' },
  { value: 'lower_back', label: 'Lower back' },
  { value: 'shoulder', label: 'Shoulders' },
  { value: 'wrist', label: 'Wrists' },
  { value: 'ankle', label: 'Ankles' },
  { value: 'neck', label: 'Neck' },
];

const ALLERGIES: { value: Allergy; label: string }[] = [
  { value: 'dairy', label: 'Dairy' },
  { value: 'gluten', label: 'Gluten' },
  { value: 'nuts', label: 'Nuts' },
  { value: 'shellfish', label: 'Shellfish' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'soy', label: 'Soy' },
  { value: 'fish', label: 'Fish' },
  { value: 'pork', label: 'Pork' },
  { value: 'beef', label: 'Beef' },
];

const DIETS: { value: DietPref; label: string; description: string }[] = [
  { value: 'none', label: 'No preference', description: 'Anything goes' },
  { value: 'vegetarian', label: 'Vegetarian', description: 'No meat or fish' },
  { value: 'vegan', label: 'Vegan', description: 'Plant-based only' },
  { value: 'pescatarian', label: 'Pescatarian', description: 'Fish, no other meat' },
  { value: 'halal', label: 'Halal', description: 'No pork or alcohol' },
];

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function OnboardingScreen() {
  const { session, data, saveProfile, signOut, setUnit, setHeightUnit: setHeightUnitPref } = useApp();
  const params = useLocalSearchParams<{ edit?: string }>();
  const editing = params.edit === '1' && Boolean(data.profile);
  const existing = data.profile;

  const [step, setStep] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<ScrollView>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [name, setName] = useState(existing?.name ?? session?.name ?? '');
  const [age, setAge] = useState(existing ? String(existing.age) : '');
  const [gender, setGender] = useState<Gender | null>(existing?.gender ?? null);
  const [height, setHeight] = useState(existing ? String(existing.heightCm) : '');
  const [weight, setWeight] = useState(
    existing
      ? String(
          round(
            (data.unit ?? 'kg') === 'lb'
              ? kgToLb(existing.weightKg)
              : existing.weightKg,
            1
          )
        )
      : ''
  );
  const [heightUnit, setHeightUnitState] = useState<HeightUnit>(
    data.heightUnit ?? 'cm'
  );
  const [weightUnit, setWeightUnitState] = useState<Unit>(data.unit ?? 'kg');
  const [heightFeet, setHeightFeet] = useState('');
  const [heightInches, setHeightInches] = useState('');
  const [goal, setGoal] = useState<Goal | null>(existing?.goal ?? null);
  const [activity, setActivity] = useState<ActivityLevel | null>(existing?.activity ?? null);
  const [injuries, setInjuries] = useState<Injury[]>(existing?.injuries ?? []);
  const [allergies, setAllergies] = useState<Allergy[]>(existing?.allergies ?? []);
  const [diet, setDiet] = useState<DietPref>(existing?.diet ?? 'none');

  // Seed the imperial height fields from the saved profile.
  useEffect(() => {
    if (!existing) return;
    const { feet, inches } = cmToFeetInches(existing.heightCm);
    setHeightFeet(String(feet));
    setHeightInches(String(inches));
    setWeight(
      String(round((data.unit ?? 'kg') === 'lb' ? kgToLb(existing.weightKg) : existing.weightKg, 1))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setHeightUnit = (unit: HeightUnit) => {
    haptic('light');
    if (unit === heightUnit) return;
    if (unit === 'ft') {
      const cm = Number(height) || 0;
      if (cm > 0) {
        const { feet, inches } = cmToFeetInches(cm);
        setHeightFeet(String(feet));
        setHeightInches(String(inches));
      }
    } else {
      const cm = feetInchesToCm(Number(heightFeet) || 0, Number(heightInches) || 0);
      if (cm > 0) setHeight(String(round(cm, 1)));
    }
    setHeightUnitState(unit);
    setHeightUnitPref(unit);
  };

  const setWeightUnit = (unit: Unit) => {
    haptic('light');
    if (unit === weightUnit) return;
    const current = Number(weight) || 0;
    if (current > 0) {
      setWeight(
        String(round(unit === 'lb' ? kgToLb(current) : lbToKg(current), 1))
      );
    }
    setWeightUnitState(unit);
    setUnit(unit);
  };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const goTo = (next: number) => {
    setError('');
    setStep(next);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const validate = (index: number): string => {
    if (index === 0) {
      if (name.trim().length < 2) return 'Add your name to personalize your plan.';
      const ageNum = Number(age);
      if (!ageNum || ageNum < 13 || ageNum > 100) return 'Enter an age between 13 and 100.';
      if (!gender) return 'Pick the option that fits you best.';
    }
    if (index === 1) {
      const h = Number(height);
      const w = Number(weight);
      if (heightUnit === 'cm') {
        if (!h || h < 120 || h > 230) return 'Enter a height between 120 and 230 cm.';
      } else {
        const feet = Number(heightFeet);
        const inches = Number(heightInches || 0);
        if (!feet || feet < 3 || feet > 7) return 'Enter a height between 3 and 7 feet.';
        if (!Number.isFinite(inches) || inches < 0 || inches >= 12) {
          return 'Enter inches between 0 and 11.';
        }
      }
      if (weightUnit === 'kg') {
        if (!w || w < 35 || w > 250) return 'Enter a weight between 35 and 250 kg.';
      } else if (!w || w < 77 || w > 550) {
        return 'Enter a weight between 77 and 550 lbs.';
      }
    }
    if (index === 2 && !goal) return 'Choose your primary goal.';
    if (index === 3 && !activity) return 'Choose how active you are in a normal week.';
    return '';
  };

  const next = () => {
    const message = validate(step);
    if (message) {
      setError(message);
      haptic('error');
      return;
    }
    haptic('light');
    if (step === TOTAL_STEPS - 1) {
      finish();
    } else {
      goTo(step + 1);
    }
  };

  const back = () => {
    if (step === 0) {
      if (editing) router.back();
      else {
        void signOut().then(() => router.replace('/auth'));
      }
      return;
    }
    goTo(step - 1);
  };

  const finish = () => {
    if (!gender || !goal || !activity) return;
    const heightCm =
      heightUnit === 'ft'
        ? round(
            feetInchesToCm(Number(heightFeet) || 0, Number(heightInches) || 0),
            1
          )
        : round(Number(height) || 0, 1);
    const weightKg =
      weightUnit === 'lb'
        ? round(lbToKg(Number(weight) || 0), 1)
        : round(Number(weight) || 0, 1);
    const profile: Profile = {
      name: name.trim(),
      age: Number(age),
      gender,
      heightCm,
      weightKg,
      goal,
      activity,
      injuries,
      allergies,
      diet,
      onboardedAt: existing?.onboardedAt ?? new Date().toISOString(),
    };
    setGenerating(true);
    haptic('success');
    timer.current = setTimeout(() => {
      saveProfile(profile);
      if (editing) router.back();
      else router.replace('/(tabs)');
    }, 1500);
  };

  if (generating) {
    return <GeneratingView name={name} />;
  }

  const progress = (step + 1) / TOTAL_STEPS;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable
            onPress={back}
            accessibilityRole="button"
            accessibilityLabel={step === 0 ? 'Close' : 'Back'}
            style={styles.backButton}
            hitSlop={8}
          >
            <ArrowLeft color={colors.text} size={20} />
          </Pressable>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <AppText variant="caption" tone="faint" style={styles.stepCount}>
            {step + 1}/{TOTAL_STEPS}
          </AppText>
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.inner}>
            <StepBody step={step}>
              {step === 0 ? (
                <View style={styles.stepWrap}>
                  <StepHeading
                    eyebrow={editing ? 'Edit profile' : 'Welcome'}
                    title="Let's start with you"
                    subtitle="These basics shape your calorie target and macro split."
                  />
                  <View style={styles.form}>
                    <Input
                      label="Name"
                      value={name}
                      onChangeText={setName}
                      placeholder="Alex Carter"
                      autoCapitalize="words"
                      autoComplete="name"
                    />
                    <Input
                      label="Age"
                      value={age}
                      onChangeText={setAge}
                      placeholder="28"
                      keyboardType="number-pad"
                      inputMode="numeric"
                      maxLength={3}
                    />
                    <View style={styles.group}>
                      <AppText variant="label" tone="muted">
                        Gender
                      </AppText>
                      <View style={styles.chipRow}>
                        {GENDERS.map((g) => (
                          <Chip
                            key={g.value}
                            label={g.label}
                            selected={gender === g.value}
                            onPress={() => setGender(g.value)}
                          />
                        ))}
                      </View>
                    </View>
                  </View>
                </View>
              ) : null}

              {step === 1 ? (
                <View style={styles.stepWrap}>
                  <StepHeading
                    eyebrow="Body metrics"
                    title="Your height and weight"
                    subtitle="We use these to calculate BMI, BMR, and macro targets."
                  />
                  <View style={styles.form}>
                    <View style={styles.group}>
                      <AppText variant="label" tone="muted">
                        Height unit
                      </AppText>
                      <Segmented<HeightUnit>
                        options={[
                          { label: 'cm', value: 'cm' },
                          { label: 'ft / in', value: 'ft' },
                        ]}
                        value={heightUnit}
                        onChange={setHeightUnit}
                      />
                    </View>

                    {heightUnit === 'cm' ? (
                      <Input
                        label="Height (cm)"
                        value={height}
                        onChangeText={setHeight}
                        placeholder="178"
                        keyboardType="decimal-pad"
                        inputMode="decimal"
                        maxLength={5}
                      />
                    ) : (
                      <View style={styles.form}>
                        <View style={styles.rowSplit}>
                          <View style={styles.rowSplitItem}>
                            <Input
                              label="Height (ft)"
                              value={heightFeet}
                              onChangeText={setHeightFeet}
                              placeholder="5"
                              keyboardType="number-pad"
                              inputMode="numeric"
                              maxLength={2}
                            />
                          </View>
                          <View style={styles.rowSplitItem}>
                            <Input
                              label="Height (in)"
                              value={heightInches}
                              onChangeText={setHeightInches}
                              placeholder="10"
                              keyboardType="number-pad"
                              inputMode="numeric"
                              maxLength={2}
                            />
                          </View>
                        </View>
                        <AppText variant="caption" tone="faint">
                          Inches must be between 0 and 11.
                        </AppText>
                      </View>
                    )}

                    <View style={styles.group}>
                      <AppText variant="label" tone="muted">
                        Weight unit
                      </AppText>
                      <Segmented<Unit>
                        options={[
                          { label: 'kg', value: 'kg' },
                          { label: 'lbs', value: 'lb' },
                        ]}
                        value={weightUnit}
                        onChange={setWeightUnit}
                      />
                    </View>

                    <Input
                      label={weightUnit === 'kg' ? 'Weight (kg)' : 'Weight (lbs)'}
                      value={weight}
                      onChangeText={setWeight}
                      placeholder={weightUnit === 'kg' ? '76' : '167'}
                      keyboardType="decimal-pad"
                      inputMode="decimal"
                      maxLength={6}
                    />
                    <View style={styles.tipRow}>
                      <HeartPulse color={colors.accent} size={16} />
                      <AppText variant="caption" tone="faint" style={styles.tipText}>
                        You can update these anytime. Your plan recalculates instantly.
                      </AppText>
                    </View>
                  </View>
                </View>
              ) : null}

              {step === 2 ? (
                <View style={styles.stepWrap}>
                  <StepHeading
                    eyebrow="Goal"
                    title="What are you training for?"
                    subtitle="This sets your calorie surplus or deficit and rep ranges."
                  />
                  <View style={styles.optionList}>
                    {GOALS.map(({ value, title, description, Icon }) => (
                      <OptionCard
                        key={value}
                        title={title}
                        description={description}
                        selected={goal === value}
                        onPress={() => setGoal(value)}
                        icon={<Icon color={goal === value ? colors.accent : colors.textMuted} size={21} />}
                      />
                    ))}
                  </View>
                </View>
              ) : null}

              {step === 3 ? (
                <View style={styles.stepWrap}>
                  <StepHeading
                    eyebrow="Activity"
                    title="How active is a normal week?"
                    subtitle="Be honest — this drives your daily energy needs and training days."
                  />
                  <View style={styles.optionList}>
                    {ACTIVITIES.map((value) => (
                      <OptionCard
                        key={value}
                        title={ACTIVITY_LABELS[value].split(' — ')[0]}
                        description={ACTIVITY_LABELS[value].split(' — ')[1]}
                        selected={activity === value}
                        onPress={() => setActivity(value)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}

              {step === 4 ? (
                <View style={styles.stepWrap}>
                  <StepHeading
                    eyebrow="Injuries"
                    title="Anything we should work around?"
                    subtitle="We remove exercises that commonly aggravate these areas."
                  />
                  <View style={styles.chipWrap}>
                    {INJURIES.map((injury) => (
                      <Chip
                        key={injury.value}
                        label={injury.label}
                        selected={injuries.includes(injury.value)}
                        onPress={() => setInjuries((prev) => toggle(prev, injury.value))}
                      />
                    ))}
                  </View>
                  <Pressable
                    onPress={() => setInjuries([])}
                    style={[styles.noneRow, injuries.length === 0 && styles.noneRowActive]}
                  >
                    <Check
                      size={16}
                      color={injuries.length === 0 ? colors.accent : colors.textFaint}
                    />
                    <AppText
                      variant="small"
                      tone={injuries.length === 0 ? 'accent' : 'muted'}
                    >
                      No injuries or pain
                    </AppText>
                  </Pressable>
                  <View style={styles.tipRow}>
                    <Sparkles color={colors.accent} size={16} />
                    <AppText variant="caption" tone="faint" style={styles.tipText}>
                      Safety first: every workout you save skips movements that load
                      the areas you select.
                    </AppText>
                  </View>
                </View>
              ) : null}

              {step === 5 ? (
                <View style={styles.stepWrap}>
                  <StepHeading
                    eyebrow="Nutrition"
                    title="Diet and allergies"
                    subtitle="Every meal in your plan will respect these choices."
                  />
                  <View style={styles.group}>
                    <AppText variant="label" tone="muted">
                      Dietary preference
                    </AppText>
                    <View style={styles.optionList}>
                      {DIETS.map((option) => (
                        <OptionCard
                          key={option.value}
                          title={option.label}
                          description={option.description}
                          selected={diet === option.value}
                          onPress={() => setDiet(option.value)}
                        />
                      ))}
                    </View>
                  </View>
                  <View style={styles.group}>
                    <AppText variant="label" tone="muted">
                      Allergies — we remove these entirely
                    </AppText>
                    <View style={styles.chipWrap}>
                      {ALLERGIES.map((allergy) => (
                        <Chip
                          key={allergy.value}
                          label={allergy.label}
                          selected={allergies.includes(allergy.value)}
                          onPress={() => setAllergies((prev) => toggle(prev, allergy.value))}
                        />
                      ))}
                    </View>
                    <Pressable
                      onPress={() => setAllergies([])}
                      style={[styles.noneRow, allergies.length === 0 && styles.noneRowActive]}
                    >
                      <Check
                        size={16}
                        color={allergies.length === 0 ? colors.accent : colors.textFaint}
                      />
                      <AppText
                        variant="small"
                        tone={allergies.length === 0 ? 'accent' : 'muted'}
                      >
                        No allergies
                      </AppText>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </StepBody>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {error ? (
            <AppText variant="small" tone="danger" style={styles.error}>
              {error}
            </AppText>
          ) : null}
          <Button
            label={step === TOTAL_STEPS - 1 ? 'Save my plan' : 'Continue'}
            onPress={next}
            size="lg"
            iconRight={<ArrowRight color={colors.onAccent} size={18} />}
          />
          {step === 0 && !editing ? (
            <AppText variant="caption" tone="faint" style={styles.footerNote}>
              Signed in as {session?.email ?? 'your account'}
            </AppText>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StepBody({ step, children }: { step: number; children: React.ReactNode }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translate = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    opacity.setValue(0);
    translate.setValue(14);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.timing(translate, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [step, opacity, translate]);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY: translate }] }}>
      {children}
    </Animated.View>
  );
}

function StepHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.heading}>
      <AppText variant="label" tone="accent">
        {eyebrow}
      </AppText>
      <AppText variant="h1">{title}</AppText>
      <AppText variant="small" tone="muted" style={styles.subtitle}>
        {subtitle}
      </AppText>
    </View>
  );
}

function OptionCard({
  title,
  description,
  selected,
  onPress,
  icon,
}: {
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={() => {
        haptic('light');
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={title}
      style={[styles.option, selected && styles.optionSelected]}
    >
      {icon ? <View style={styles.optionIcon}>{icon}</View> : null}
      <View style={styles.optionText}>
        <AppText variant="h3" style={styles.optionTitle}>
          {title}
        </AppText>
        <AppText variant="caption" tone="muted">
          {description}
        </AppText>
      </View>
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
    </Pressable>
  );
}

function GeneratingView({ name }: { name: string }) {
  const steps = [
    'Calculating BMI and energy needs',
    'Balancing protein, carbs, and fat',
    'Setting up your hydration target',
    'Leaving your weekly plan blank for you',
  ];
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActive((prev) => Math.min(prev + 1, steps.length));
    }, 320);
    return () => clearInterval(id);
  }, [steps.length]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.generating}>
        <ProgressRing size={148} strokeWidth={9} progress={Math.min(active / steps.length, 1)}>
          <Utensils color={colors.accent} size={28} />
          <AppText variant="h3" style={styles.genPercent}>
            {Math.round(Math.min(active / steps.length, 1) * 100)}%
          </AppText>
        </ProgressRing>
        <AppText variant="h1" style={styles.genTitle}>
          Setting up your plan
        </AppText>
        <AppText variant="small" tone="muted" style={styles.genSub}>
          {name.trim() ? `A few seconds, ${name.trim().split(' ')[0]}.` : 'A few seconds.'} We are
          calculating your targets — your weekly plan stays blank for you to build.
        </AppText>
        <View style={styles.checklist}>
          {steps.map((label, index) => {
            const done = index < active;
            return (
              <View key={label} style={styles.checkRow}>
                <View style={[styles.checkDot, done && styles.checkDotDone]}>
                  {done ? <Check color={colors.onAccent} size={12} strokeWidth={3} /> : null}
                </View>
                <AppText variant="small" tone={done ? 'default' : 'faint'}>
                  {label}
                </AppText>
              </View>
            );
          })}
        </View>
      </View>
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.cardHigh,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  stepCount: { fontVariant: ['tabular-nums'], minWidth: 30, textAlign: 'right' },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xl,
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  stepWrap: { gap: spacing.xxl },
  heading: { gap: spacing.xs },
  subtitle: { lineHeight: 21, marginTop: spacing.xxs },
  form: { gap: spacing.lg },
  rowSplit: { flexDirection: 'row', gap: spacing.md },
  rowSplitItem: { flex: 1 },
  group: { gap: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  optionList: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    minHeight: 64,
  },
  optionSelected: {
    borderColor: 'rgba(255,107,0,0.5)',
    backgroundColor: colors.accentSoft,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, gap: 2 },
  optionTitle: { fontSize: font.body + 1 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: colors.accent },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
  },
  noneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    minHeight: 48,
  },
  noneRowActive: {
    borderColor: 'rgba(255,107,0,0.4)',
    backgroundColor: colors.accentSoft,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  tipText: { flex: 1, lineHeight: 17 },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  error: { textAlign: 'center' },
  footerNote: { textAlign: 'center' },
  generating: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  genPercent: { marginTop: 6, fontVariant: ['tabular-nums'] },
  genTitle: { marginTop: spacing.lg },
  genSub: { textAlign: 'center', maxWidth: 320, lineHeight: 21 },
  checklist: { gap: spacing.md, marginTop: spacing.xl, width: '100%', maxWidth: 320 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  checkDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDotDone: { backgroundColor: colors.accent, borderColor: colors.accent },
});
