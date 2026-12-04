export type Gender = 'male' | 'female' | 'other';
export type Goal = 'fat_loss' | 'muscle_gain' | 'maintenance';
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';
export type Injury =
  | 'knee'
  | 'lower_back'
  | 'shoulder'
  | 'wrist'
  | 'ankle'
  | 'neck';
export type Allergy =
  | 'dairy'
  | 'gluten'
  | 'nuts'
  | 'shellfish'
  | 'eggs'
  | 'soy'
  | 'fish'
  | 'pork'
  | 'beef';
export type DietPref =
  | 'none'
  | 'vegetarian'
  | 'vegan'
  | 'pescatarian'
  | 'halal';
export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';
export type Unit = 'kg' | 'lb';
export type HeightUnit = 'cm' | 'ft';
export type Muscle =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Cardio';

export const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

export interface Profile {
  name: string;
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  activity: ActivityLevel;
  injuries: Injury[];
  allergies: Allergy[];
  diet: DietPref;
  onboardedAt: string;
}

export interface Macros {
  protein: number;
  carbs: number;
  fat: number;
}

/** User-edited daily calorie + macro goals that override the calculated plan. */
export interface DailyTargets {
  calorieTarget: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface PlannedExercise {
  id: string;
  name: string;
  muscle: Muscle;
  sets: number;
  reps: number;
  restSec: number;
}

export interface WorkoutDay {
  dayIndex: number;
  day: string;
  label: string;
  focus: string;
  isRest: boolean;
  exercises: PlannedExercise[];
}

export interface PlannedMeal {
  type: MealType;
  name: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface DietDay {
  dayIndex: number;
  day: string;
  meals: PlannedMeal[];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Plan {
  bmi: number;
  bmiCategory: string;
  bmr: number;
  tdee: number;
  calorieTarget: number;
  macros: Macros;
  hydrationTarget: number;
  workoutDays: WorkoutDay[];
  diet: DietDay[];
  generatedAt: string;
}

export interface FoodEntry {
  id: string;
  name: string;
  meal: MealType;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  dateKey: string;
  createdAt: string;
  source: 'local' | 'global' | 'live' | 'manual' | 'shared';
}

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: string;
  source: 'local' | 'global' | 'live' | 'shared';
  description?: string;
  /** Which tier the row came from — device, shared cloud or live web. */
  tier?: 'local' | 'shared' | 'live';
  /** Short origin tag shown next to the name, e.g. AI, WIKI, COMMUNITY. */
  origin?: string;
  allergens: Allergy[];
  dietFlags: DietPref[];
  mealFit: MealType[];
}

export interface SetEntry {
  id: string;
  reps: number;
  weight: number;
  completed?: boolean;
}

export interface ExerciseLog {
  id: string;
  name: string;
  muscle: Muscle;
  sets: SetEntry[];
}

export interface WorkoutSession {
  id: string;
  name: string;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  exercises: ExerciseLog[];
  volume: number;
  caloriesBurned: number;
  muscles: Muscle[];
  unit: Unit;
}

export interface ExerciseLibraryItem {
  name: string;
  muscle: Muscle;
  equipment: string;
  avoidFor: Injury[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface SessionUser {
  userId: string;
  name: string;
  email: string;
  isDemo: boolean;
  /** Supabase access token — absent for demo/local sessions. */
  accessToken?: string;
  /** Supabase refresh token, used to renew an expired access token. */
  refreshToken?: string;
}

export interface UserData {
  profile: Profile | null;
  plan: Plan | null;
  foodLogs: FoodEntry[];
  sessions: WorkoutSession[];
  water: number;
  unit: Unit;
  heightUnit: HeightUnit;
  activeSession: WorkoutSession | null;
  favoriteFoods: string[];
  favoriteItems: FoodItem[];
  recentSearches: string[];
}
