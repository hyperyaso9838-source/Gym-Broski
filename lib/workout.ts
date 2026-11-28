import { ExerciseLog, Muscle, WorkoutDay, WorkoutSession } from './types';
import { clamp, uid } from './utils';

export function computeVolume(exercises: ExerciseLog[]): number {
  return exercises.reduce(
    (total, exercise) =>
      total +
      exercise.sets.reduce((sum, set) => sum + set.reps * set.weight, 0),
    0
  );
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
