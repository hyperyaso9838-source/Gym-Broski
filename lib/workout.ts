import { ExerciseLog, Muscle, WorkoutDay, WorkoutSession } from './types';
import { clamp, uid } from './utils';

/** How a dumbbell exercise's per-dumbbell weight maps to total load. */
export type DumbbellLoad = 'none' | 'double' | 'single';

/**
 * Classifies an exercise name as a two-hand dumbbell move (weight counts both
 * hands), a single-arm/unilateral move (weight counts one dumbbell), or not a
 * dumbbell exercise at all.
 */
export function dumbbellLoadKind(name: string): DumbbellLoad {
  const lower = name.toLowerCase();
  // Named dumbbell moves plus a few classics that never spell "dumbbell".
  const isDumbbell =
    /\bdumbbells?\b/.test(lower) ||
    /\bdb\b/.test(lower) ||
    /(concentration|goblet)/.test(lower);
  if (!isDumbbell) return 'none';
  // Unilateral / one-dumbbell moves count a single dumbbell. A goblet move holds
  // one dumbbell in both hands, so its load is also 1×.
  const unilateral =
    /(single[- ]?arm|one[- ]?arm|single[- ]?leg|concentration|unilateral|goblet)/.test(
      lower
    );
  return unilateral ? 'single' : 'double';
}

/**
 * Multiplier applied to a per-dumbbell weight when computing total volume.
 * Two-hand moves count both dumbbells (×2); single-arm moves count one (×1).
 */
export function dumbbellMultiplier(name: string): number {
  return dumbbellLoadKind(name) === 'double' ? 2 : 1;
}

export function computeVolume(exercises: ExerciseLog[]): number {
  return exercises.reduce((total, exercise) => {
    const multiplier = dumbbellMultiplier(exercise.name);
    return (
      total +
      exercise.sets.reduce((sum, set) => sum + set.reps * set.weight * multiplier, 0)
    );
  }, 0);
}

export function computeCalories(
  durationSec: number,
  volume: number,
  weightKg: number
): number {
  const minutes = Math.max(1, durationSec / 60);
  const safeWeight = weightKg > 0 ? weightKg : 70;
  const met = 5.5;
  const base = (met * 3.5 * safeWeight) / 200 * minutes;
  const volumeBonus = volume * 0.03;
  return Math.round(base + volumeBonus);
}

export function sessionMuscles(exercises: ExerciseLog[]): Muscle[] {
  const seen: Muscle[] = [];
  for (const exercise of exercises) {
    if (!seen.includes(exercise.muscle)) seen.push(exercise.muscle);
  }
  return seen;
}

export function summarizeSession(
  session: WorkoutSession,
  weightKg: number
): WorkoutSession {
  const volume = computeVolume(session.exercises);
  return {
    ...session,
    volume,
    muscles: sessionMuscles(session.exercises),
    caloriesBurned: computeCalories(session.durationSec, volume, weightKg),
  };
}

export function estimatedSetVolume(reps: number, weight: number): number {
  return clamp(reps, 0, 100) * clamp(weight, 0, 1000);
}

export function logsFromDay(day: WorkoutDay): ExerciseLog[] {
  return day.exercises.map((exercise) => ({
    id: uid('ex'),
    name: exercise.name,
    muscle: exercise.muscle,
    sets: [{ id: uid('set'), reps: exercise.reps, weight: 0 }],
  }));
}
