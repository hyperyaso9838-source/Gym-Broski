import {
  ActivityLevel,
  DietDay,
  DietPref,
  MealType,
  Muscle,
  Plan,
  PlannedExercise,
  PlannedMeal,
  Profile,
  WorkoutDay,
} from './types';
import { FOOD_DB, isFoodCompatible } from './foodDb';
import { EXERCISE_LIBRARY as EXERCISE_POOL } from './exercises';

export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary — desk job, little movement',
  light: 'Light — 1–2 workouts a week',
  moderate: 'Moderate — 3–4 workouts a week',
  active: 'Active — 5–6 workouts a week',
  very_active: 'Very active — daily training or physical job',
};

export function calcBmi(weightKg: number, heightCm: number): number {
  if (heightCm <= 0) return 0;
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export function bmiCategory(bmi: number): string {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Healthy';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

export function calcBmr(profile: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'gender'>): number {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age;
  if (profile.gender === 'male') return base + 5;
  if (profile.gender === 'female') return base - 161;
  return base - 78;
}

export function calcTdee(profile: Profile): number {
  return calcBmr(profile) * ACTIVITY_MULTIPLIER[profile.activity];
}

export function calorieTargetFor(profile: Profile, tdee: number): number {
  if (profile.goal === 'fat_loss') return Math.max(1200, tdee - 500);
  if (profile.goal === 'muscle_gain') return tdee + 350;
  return tdee;
}

const MEAL_SPLIT: Record<MealType, number> = {
  Breakfast: 0.25,
  Lunch: 0.35,
  Dinner: 0.3,
  Snacks: 0.1,
};

function pickMeal(
  type: MealType,
  dayIndex: number,
  targetCalories: number,
  allergies: Profile['allergies'],
  diet: DietPref
): PlannedMeal {
  const pool = FOOD_DB.filter(
    (item) =>
      item.mealFit.includes(type) &&
      isFoodCompatible(item, allergies, diet) &&
      item.calories > 0
  );
  const fallbackPool = FOOD_DB.filter(
    (item) => item.mealFit.includes(type) && item.calories > 0
  );
  const usable = pool.length > 0 ? pool : fallbackPool;
  const offset = { Breakfast: 0, Lunch: 3, Dinner: 5, Snacks: 7 }[type];
  const item = usable[(dayIndex + offset) % usable.length];
  const rawFactor = targetCalories / item.calories;
  const factor = Math.max(0.5, Math.min(2.5, Math.round(rawFactor * 4) / 4));
  const serving =
    factor === 1
      ? item.serving
      : `${factor % 1 === 0 ? factor.toFixed(0) : factor}× ${item.serving}`;
  return {
    type,
    name: item.name,
    serving,
    calories: Math.round(item.calories * factor),
    protein: Math.round(item.protein * factor),
    carbs: Math.round(item.carbs * factor),
    fat: Math.round(item.fat * factor),
  };
}

function buildDiet(profile: Profile, calorieTarget: number): DietDay[] {
  return Array.from({ length: 7 }, (_, dayIndex) => {
    const meals = (Object.keys(MEAL_SPLIT) as MealType[]).map((type) =>
      pickMeal(
        type,
        dayIndex,
        calorieTarget * MEAL_SPLIT[type],
        profile.allergies,
        profile.diet
      )
    );
    return {
      dayIndex,
      day: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][dayIndex],
      meals,
      calories: meals.reduce((sum, m) => sum + m.calories, 0),
      protein: meals.reduce((sum, m) => sum + m.protein, 0),
      carbs: meals.reduce((sum, m) => sum + m.carbs, 0),
      fat: meals.reduce((sum, m) => sum + m.fat, 0),
    };
  });
}

interface SplitDay {
  label: string;
  groups: Muscle[];
}

function splitForDays(days: number): SplitDay[] {
  if (days <= 2) {
    return [
      { label: 'Full Body A', groups: ['Quads', 'Chest', 'Back', 'Core'] },
      { label: 'Full Body B', groups: ['Hamstrings', 'Shoulders', 'Back', 'Glutes'] },
    ];
  }
  if (days === 3) {
    return [
      { label: 'Full Body A', groups: ['Quads', 'Chest', 'Back', 'Core'] },
      { label: 'Full Body B', groups: ['Hamstrings', 'Shoulders', 'Back', 'Core'] },
      { label: 'Full Body C', groups: ['Glutes', 'Chest', 'Arms', 'Core'] },
    ];
  }
  if (days === 4) {
    return [
      { label: 'Upper A', groups: ['Chest', 'Back', 'Shoulders', 'Arms'] },
      { label: 'Lower A', groups: ['Quads', 'Hamstrings', 'Glutes', 'Calves'] },
      { label: 'Upper B', groups: ['Back', 'Chest', 'Arms', 'Shoulders'] },
      { label: 'Lower B', groups: ['Hamstrings', 'Glutes', 'Quads', 'Core'] },
    ];
  }
  if (days === 5) {
    return [
      { label: 'Push', groups: ['Chest', 'Shoulders', 'Arms'] },
      { label: 'Pull', groups: ['Back', 'Arms', 'Core'] },
      { label: 'Legs', groups: ['Quads', 'Hamstrings', 'Glutes', 'Calves'] },
      { label: 'Upper', groups: ['Chest', 'Back', 'Shoulders'] },
      { label: 'Lower', groups: ['Quads', 'Hamstrings', 'Glutes', 'Core'] },
    ];
  }
  return [
    { label: 'Push', groups: ['Chest', 'Shoulders', 'Arms'] },
    { label: 'Pull', groups: ['Back', 'Arms', 'Core'] },
    { label: 'Legs', groups: ['Quads', 'Hamstrings', 'Glutes', 'Calves'] },
    { label: 'Push', groups: ['Chest', 'Shoulders', 'Arms'] },
    { label: 'Pull', groups: ['Back', 'Arms', 'Core'] },
    { label: 'Legs', groups: ['Hamstrings', 'Quads', 'Glutes', 'Calves'] },
  ];
}

const WEEK_LAYOUT: Record<number, number[]> = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function trainingDayCount(profile: Profile): number {
  const base: Record<ActivityLevel, number> = {
    sedentary: 2,
    light: 3,
    moderate: 4,
    active: 5,
    very_active: 6,
  };
  let days = base[profile.activity];
  if (profile.goal === 'muscle_gain') days += 1;
  if (profile.goal === 'fat_loss' && days < 4) days += 1;
  return Math.max(2, Math.min(6, days));
}

function buildWorkoutWeek(profile: Profile): WorkoutDay[] {
  const days = trainingDayCount(profile);
  const split = splitForDays(days);
  const layout = WEEK_LAYOUT[days] ?? WEEK_LAYOUT[4];
  const repScheme =
    profile.goal === 'muscle_gain'
      ? { sets: 4, reps: 8, rest: 90 }
      : profile.goal === 'fat_loss'
        ? { sets: 3, reps: 14, rest: 45 }
        : { sets: 3, reps: 10, rest: 60 };

  return Array.from({ length: 7 }, (_, dayIndex) => {
    const trainingPos = layout.indexOf(dayIndex);
    const dayName = DAY_NAMES[dayIndex];
    if (trainingPos === -1) {
      return {
        dayIndex,
        day: dayName,
        label: 'Rest & Recover',
        focus: 'Easy walk, mobility, and 8 hours of sleep',
        isRest: true,
        exercises: [],
      };
    }

    const splitDay = split[trainingPos % split.length];
    const chosen: PlannedExercise[] = [];
    const seen = new Set<string>();

    for (const group of splitDay.groups) {
      const safe = EXERCISE_POOL.filter(
        (ex) => ex.muscle === group && !ex.avoidFor.some((i) => profile.injuries.includes(i))
      );
      if (safe.length === 0) continue;
      const count = chosen.length < 3 ? 2 : 1;
      for (let k = 0; k < count && chosen.length < 6; k += 1) {
        const ex = safe[(dayIndex + k + splitDay.groups.indexOf(group)) % safe.length];
        if (seen.has(ex.name)) continue;
        seen.add(ex.name);
        chosen.push({
          id: `pe_${dayIndex}_${chosen.length}`,
          name: ex.name,
          muscle: ex.muscle,
          sets: repScheme.sets,
          reps: repScheme.reps,
          restSec: repScheme.rest,
        });
      }
    }

    if (chosen.length < 3) {
      const safe = EXERCISE_POOL.filter(
        (ex) => !ex.avoidFor.some((i) => profile.injuries.includes(i))
      );
      for (const ex of safe) {
        if (chosen.length >= 5) break;
        if (seen.has(ex.name) || ex.muscle === 'Cardio') continue;
        seen.add(ex.name);
        chosen.push({
          id: `pe_${dayIndex}_${chosen.length}`,
          name: ex.name,
          muscle: ex.muscle,
          sets: repScheme.sets,
          reps: repScheme.reps,
          restSec: repScheme.rest,
        });
      }
    }

    const focus = Array.from(new Set(chosen.map((e) => e.muscle))).join(' · ');
    return {
      dayIndex,
      day: dayName,
      label: splitDay.label,
      focus: focus || 'Full body strength',
      isRest: false,
      exercises: chosen,
    };
  });
}

const DAY_LABELS = DAY_NAMES;

export function buildEmptyWorkoutWeek(): WorkoutDay[] {
  return DAY_LABELS.map((day, dayIndex) => ({
    dayIndex,
    day,
    label: 'Unplanned day',
    focus: 'Add exercises to build this session',
    isRest: false,
    exercises: [],
  }));
}

export function buildEmptyDiet(): DietDay[] {
  return DAY_LABELS.map((day, dayIndex) => ({
    dayIndex,
    day,
    meals: [],
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  }));
}

export interface BuildPlanOptions {
  /**
   * When false (the default) the plan ships with an empty week and no sample
   * meals so users build their own routine.
   */
  includeSamples?: boolean;
}

export function buildPlan(profile: Profile, options: BuildPlanOptions = {}): Plan {
  const includeSamples = options.includeSamples ?? false;
  const bmi = calcBmi(profile.weightKg, profile.heightCm);
  const bmr = calcBmr(profile);
  const tdee = calcTdee(profile);
  const calorieTarget = Math.round(calorieTargetFor(profile, tdee) / 10) * 10;

  // Realistic intermediate range (1.4–1.8 g/kg) so protein stays achievable.
  const proteinPerKg =
    profile.goal === 'fat_loss' ? 1.8 : profile.goal === 'muscle_gain' ? 1.8 : 1.4;
  const protein = Math.round(profile.weightKg * proteinPerKg);
  const fat = Math.round((calorieTarget * 0.27) / 9);
  const carbs = Math.max(
    0,
    Math.round((calorieTarget - protein * 4 - fat * 9) / 4)
  );

  return {
    bmi: Math.round(bmi * 10) / 10,
    bmiCategory: bmiCategory(bmi),
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calorieTarget,
    macros: { protein, carbs, fat },
    hydrationTarget: Math.round(profile.weightKg * 0.14),
    workoutDays: includeSamples ? buildWorkoutWeek(profile) : buildEmptyWorkoutWeek(),
    diet: includeSamples ? buildDiet(profile, calorieTarget) : buildEmptyDiet(),
    generatedAt: new Date().toISOString(),
  };
}

export function todaysWorkout(plan: Plan): WorkoutDay {
  const index = (new Date().getDay() + 6) % 7;
  return plan.workoutDays[index] ?? plan.workoutDays[0];
}
