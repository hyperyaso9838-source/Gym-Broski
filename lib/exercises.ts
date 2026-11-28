import { ExerciseLibraryItem, Muscle } from './types';

export const MUSCLE_GROUPS: Muscle[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Core',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Cardio',
];

export const EXERCISE_LIBRARY: ExerciseLibraryItem[] = [
  { name: 'Barbell Bench Press', muscle: 'Chest', equipment: 'Barbell', avoidFor: ['shoulder', 'wrist'] },
  { name: 'Incline Dumbbell Press', muscle: 'Chest', equipment: 'Dumbbell', avoidFor: ['shoulder'] },
  { name: 'Machine Chest Press', muscle: 'Chest', equipment: 'Machine', avoidFor: [] },
  { name: 'Cable Fly', muscle: 'Chest', equipment: 'Cable', avoidFor: ['shoulder'] },
  { name: 'Push-Up', muscle: 'Chest', equipment: 'Bodyweight', avoidFor: ['wrist', 'shoulder'] },
  { name: 'Dumbbell Fly', muscle: 'Chest', equipment: 'Dumbbell', avoidFor: ['shoulder'] },

  { name: 'Lat Pulldown', muscle: 'Back', equipment: 'Cable', avoidFor: ['shoulder'] },
  { name: 'Seated Cable Row', muscle: 'Back', equipment: 'Cable', avoidFor: ['lower_back'] },
  { name: 'One-Arm Dumbbell Row', muscle: 'Back', equipment: 'Dumbbell', avoidFor: ['lower_back', 'wrist'] },
  { name: 'Chest-Supported Row', muscle: 'Back', equipment: 'Machine', avoidFor: [] },
  { name: 'Assisted Pull-Up', muscle: 'Back', equipment: 'Machine', avoidFor: ['shoulder', 'wrist'] },
  { name: 'Straight-Arm Pulldown', muscle: 'Back', equipment: 'Cable', avoidFor: ['shoulder'] },

  { name: 'Seated Dumbbell Press', muscle: 'Shoulders', equipment: 'Dumbbell', avoidFor: ['shoulder'] },
  { name: 'Lateral Raise', muscle: 'Shoulders', equipment: 'Dumbbell', avoidFor: ['shoulder'] },
  { name: 'Rear Delt Fly', muscle: 'Shoulders', equipment: 'Cable', avoidFor: ['shoulder'] },
  { name: 'Face Pull', muscle: 'Shoulders', equipment: 'Cable', avoidFor: ['shoulder'] },
  { name: 'Machine Shoulder Press', muscle: 'Shoulders', equipment: 'Machine', avoidFor: ['shoulder'] },

  { name: 'Dumbbell Curl', muscle: 'Arms', equipment: 'Dumbbell', avoidFor: ['wrist'] },
  { name: 'Hammer Curl', muscle: 'Arms', equipment: 'Dumbbell', avoidFor: ['wrist'] },
  { name: 'Cable Triceps Pushdown', muscle: 'Arms', equipment: 'Cable', avoidFor: ['wrist'] },
  { name: 'Overhead Triceps Extension', muscle: 'Arms', equipment: 'Cable', avoidFor: ['shoulder', 'wrist'] },
  { name: 'Preacher Curl', muscle: 'Arms', equipment: 'Machine', avoidFor: ['wrist'] },

  { name: 'Plank', muscle: 'Core', equipment: 'Bodyweight', avoidFor: ['wrist', 'lower_back'] },
  { name: 'Dead Bug', muscle: 'Core', equipment: 'Bodyweight', avoidFor: [] },
  { name: 'Cable Crunch', muscle: 'Core', equipment: 'Cable', avoidFor: ['lower_back'] },
  { name: 'Hanging Knee Raise', muscle: 'Core', equipment: 'Bodyweight', avoidFor: ['shoulder'] },
  { name: 'Pallof Press', muscle: 'Core', equipment: 'Cable', avoidFor: [] },

  { name: 'Back Squat', muscle: 'Quads', equipment: 'Barbell', avoidFor: ['knee', 'lower_back'] },
  { name: 'Leg Press', muscle: 'Quads', equipment: 'Machine', avoidFor: ['knee', 'lower_back'] },
  { name: 'Goblet Squat', muscle: 'Quads', equipment: 'Dumbbell', avoidFor: ['knee'] },
  { name: 'Walking Lunge', muscle: 'Quads', equipment: 'Dumbbell', avoidFor: ['knee', 'ankle'] },
  { name: 'Leg Extension', muscle: 'Quads', equipment: 'Machine', avoidFor: ['knee'] },

  { name: 'Romanian Deadlift', muscle: 'Hamstrings', equipment: 'Barbell', avoidFor: ['lower_back'] },
  { name: 'Seated Leg Curl', muscle: 'Hamstrings', equipment: 'Machine', avoidFor: ['knee'] },
  { name: 'Lying Leg Curl', muscle: 'Hamstrings', equipment: 'Machine', avoidFor: ['knee'] },
  { name: 'Good Morning', muscle: 'Hamstrings', equipment: 'Barbell', avoidFor: ['lower_back'] },

  { name: 'Hip Thrust', muscle: 'Glutes', equipment: 'Barbell', avoidFor: ['lower_back'] },
  { name: 'Glute Bridge', muscle: 'Glutes', equipment: 'Bodyweight', avoidFor: [] },
  { name: 'Cable Kickback', muscle: 'Glutes', equipment: 'Cable', avoidFor: ['ankle'] },
  { name: 'Bulgarian Split Squat', muscle: 'Glutes', equipment: 'Dumbbell', avoidFor: ['knee', 'ankle'] },

  { name: 'Standing Calf Raise', muscle: 'Calves', equipment: 'Machine', avoidFor: ['ankle'] },
  { name: 'Seated Calf Raise', muscle: 'Calves', equipment: 'Machine', avoidFor: ['ankle'] },

  { name: 'Incline Treadmill Walk', muscle: 'Cardio', equipment: 'Machine', avoidFor: ['ankle'] },
  { name: 'Rowing Machine', muscle: 'Cardio', equipment: 'Machine', avoidFor: ['lower_back'] },
  { name: 'Stationary Bike', muscle: 'Cardio', equipment: 'Machine', avoidFor: ['knee'] },
  { name: 'Elliptical', muscle: 'Cardio', equipment: 'Machine', avoidFor: ['ankle'] },
  { name: 'Jump Rope', muscle: 'Cardio', equipment: 'Bodyweight', avoidFor: ['knee', 'ankle'] },
];

export function exercisesForMuscle(muscle: Muscle, injuries: string[]): ExerciseLibraryItem[] {
  return EXERCISE_LIBRARY.filter(
    (ex) => ex.muscle === muscle && !ex.avoidFor.some((i) => injuries.includes(i))
  );
}

export function isExerciseSafe(ex: ExerciseLibraryItem, injuries: string[]): boolean {
  return !ex.avoidFor.some((i) => injuries.includes(i));
}
