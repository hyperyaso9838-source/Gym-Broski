import { expect, test } from 'bun:test';
import {
  MUSCLE_REGIONS,
  computeMuscleIntensity,
  muscleTargetsFor,
  regionFromLabel,
  trainedRegions,
} from '@/lib/muscleIntensity';
import { ExerciseLog } from '@/lib/types';

function log(
  name: string,
  muscle: ExerciseLog['muscle'],
  sets: { reps: number; weight: number; completed?: boolean }[]
): ExerciseLog {
  return {
    id: name,
    name,
    muscle,
    sets: sets.map((set, index) => ({ id: `${name}-${index}`, ...set })),
  };
}

test('keyword matching maps a bench press to chest with triceps and front delts', () => {
  const targets = muscleTargetsFor('Barbell Bench Press', 'Chest');
  expect(targets.primary).toEqual(['Chest']);
  expect(targets.secondary).toContain('Triceps');
  expect(targets.secondary).toContain('Front Delts');
});

test('keyword matching distinguishes lats, upper back and rear delts', () => {
  expect(muscleTargetsFor('Lat Pulldown', 'Back').primary).toContain('Lats');
  expect(muscleTargetsFor('Seated Cable Row', 'Back').primary).toContain('Upper Back');
  expect(muscleTargetsFor('Face Pull', 'Shoulders').primary).toEqual(['Rear Delts']);
  expect(muscleTargetsFor('Romanian Deadlift', 'Hamstrings').primary).toEqual([
    'Hamstrings',
  ]);
});

test('custom exercises fall back to their muscle group', () => {
  const targets = muscleTargetsFor('Zercher Carry', 'Core');
  expect(targets.primary).toEqual(['Abs']);
  expect(targets.secondary).toContain('Obliques');
});

test('region labels from AI text resolve to heatmap regions', () => {
  expect(regionFromLabel('Anterior Deltoid')).toBe('Front Delts');
  expect(regionFromLabel('latissimus dorsi')).toBe('Lats');
  expect(regionFromLabel('lower back')).toBe('Lower Back');
  expect(regionFromLabel('quadriceps')).toBe('Quads');
  expect(regionFromLabel('not a muscle')).toBeNull();
});

test('every region is present and untrained for an empty workout', () => {
  const map = computeMuscleIntensity([]);
  expect(Object.keys(map).sort()).toEqual([...MUSCLE_REGIONS].sort());
  expect(trainedRegions(map)).toHaveLength(0);
  for (const region of MUSCLE_REGIONS) {
    expect(map[region].level).toBe('untrained');
  }
});

test('intensity thresholds scale from light to intermediate to high', () => {
  const oneSet = computeMuscleIntensity([
    log('Barbell Bench Press', 'Chest', [{ reps: 10, weight: 50 }]),
  ]);
  expect(oneSet.Chest.sets).toBe(1);
  expect(oneSet.Chest.level).toBe('light');

  const fourSets = computeMuscleIntensity([
    log('Barbell Bench Press', 'Chest', [
      { reps: 10, weight: 50 },
      { reps: 10, weight: 50 },
      { reps: 10, weight: 50 },
      { reps: 10, weight: 50 },
    ]),
  ]);
  expect(fourSets.Chest.sets).toBe(4);
  expect(fourSets.Chest.level).toBe('intermediate');

  const sixSets = computeMuscleIntensity([
    log('Barbell Bench Press', 'Chest', [
      { reps: 10, weight: 50 },
      { reps: 10, weight: 50 },
      { reps: 10, weight: 50 },
      { reps: 10, weight: 50 },
      { reps: 10, weight: 50 },
      { reps: 10, weight: 50 },
    ]),
  ]);
  expect(sixSets.Chest.sets).toBe(6);
  expect(sixSets.Chest.level).toBe('high');
});

test('secondary muscles count at half the effective sets', () => {
  const map = computeMuscleIntensity([
    log('Barbell Bench Press', 'Chest', [
      { reps: 10, weight: 60 },
      { reps: 10, weight: 60 },
      { reps: 10, weight: 60 },
      { reps: 10, weight: 60 },
    ]),
  ]);
  expect(map.Chest.sets).toBe(4);
  expect(map.Triceps.sets).toBe(2);
  expect(map.Triceps.level).toBe('light');
  expect(map['Front Delts'].sets).toBe(2);
});

test('completed sets win over entered-but-unchecked sets', () => {
  const map = computeMuscleIntensity([
    log('Back Squat', 'Quads', [
      { reps: 5, weight: 100, completed: true },
      { reps: 5, weight: 100, completed: false },
      { reps: 5, weight: 100, completed: false },
    ]),
  ]);
  expect(map.Quads.sets).toBe(1);
});

test('dumbbell volume counts both hands in the intensity score', () => {
  const map = computeMuscleIntensity([
    log('Incline Dumbbell Press', 'Chest', [{ reps: 10, weight: 20 }]),
  ]);
  // 10 reps × 20 kg × 2 dumbbells = 400 kg of volume.
  expect(map.Chest.volume).toBe(400);
});
