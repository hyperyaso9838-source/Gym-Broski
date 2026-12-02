import { buildPlan } from './nutrition';
import { getFoodById } from './foodDb';
import { UserData, Profile, WorkoutSession } from './types';
import { dateKey, uid } from './utils';
import { summarizeSession } from './workout';

export const DEMO_PROFILE: Profile = {
  name: 'Alex Carter',
  age: 28,
  gender: 'male',
  heightCm: 178,
  weightKg: 76,
  goal: 'muscle_gain',
  activity: 'moderate',
  injuries: ['lower_back'],
  allergies: ['dairy'],
  diet: 'none',
  onboardedAt: new Date().toISOString(),
};

function daysAgoIso(days: number, hour = 18): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function makeSession(
  name: string,
  daysBack: number,
  durationMin: number,
  exercises: WorkoutSession['exercises']
): WorkoutSession {
  const startedAt = daysAgoIso(daysBack, 18);
  const ended = new Date(new Date(startedAt).getTime() + durationMin * 60000);
  const base: WorkoutSession = {
    id: uid('session'),
    name,
    startedAt,
    endedAt: ended.toISOString(),
    durationSec: durationMin * 60,
    exercises,
    volume: 0,
    caloriesBurned: 0,
    muscles: [],
    unit: 'kg',
  };
  return summarizeSession(base, DEMO_PROFILE.weightKg);
}

export function createDemoData(): UserData {
  const today = dateKey();
  // The demo mirrors a real account: no auto-generated split or sample meals.
  const plan = buildPlan(DEMO_PROFILE);

  const foodLogs = [
    {
      id: uid('food'),
      name: 'Oatmeal with Berries',
      meal: 'Breakfast' as const,
      serving: '1 bowl (250 g)',
      calories: 320,
      protein: 11,
      carbs: 54,
      fat: 7,
      dateKey: today,
      createdAt: daysAgoIso(0, 8),
      source: 'local' as const,
    },
    {
      id: uid('food'),
      name: 'Grilled Chicken Salad',
      meal: 'Lunch' as const,
      serving: '1 bowl (400 g)',
      calories: 420,
      protein: 38,
      carbs: 22,
      fat: 20,
      dateKey: today,
      createdAt: daysAgoIso(0, 13),
      source: 'local' as const,
    },
    {
      id: uid('food'),
      name: 'Apple with Peanut Butter',
      meal: 'Snacks' as const,
      serving: '1 apple + 1 tbsp',
      calories: 280,
      protein: 8,
      carbs: 30,
      fat: 16,
      dateKey: today,
      createdAt: daysAgoIso(0, 16),
      source: 'local' as const,
    },
    {
      id: uid('food'),
      name: 'Salmon Rice Bowl',
      meal: 'Dinner' as const,
      serving: '1 bowl (450 g)',
      calories: 620,
      protein: 38,
      carbs: 58,
      fat: 24,
      dateKey: today,
      createdAt: daysAgoIso(0, 19),
      source: 'local' as const,
    },
    {
      id: uid('food'),
      name: 'Banana',
      meal: 'Snacks' as const,
      serving: '1 medium',
      calories: 105,
      protein: 1,
      carbs: 27,
      fat: 0,
      dateKey: today,
      createdAt: daysAgoIso(0, 11),
      source: 'local' as const,
    },
  ];

  const pushSession = makeSession('Push Day', 1, 45, [
    {
      id: uid('ex'),
      name: 'Machine Chest Press',
      muscle: 'Chest',
      sets: [
        { id: uid('set'), reps: 10, weight: 50 },
        { id: uid('set'), reps: 10, weight: 50 },
        { id: uid('set'), reps: 9, weight: 52.5 },
        { id: uid('set'), reps: 8, weight: 52.5 },
      ],
    },
    {
      id: uid('ex'),
      name: 'Seated Dumbbell Press',
      muscle: 'Shoulders',
      sets: [
        { id: uid('set'), reps: 10, weight: 20 },
        { id: uid('set'), reps: 10, weight: 20 },
        { id: uid('set'), reps: 8, weight: 22 },
      ],
    },
    {
      id: uid('ex'),
      name: 'Cable Triceps Pushdown',
      muscle: 'Arms',
      sets: [
        { id: uid('set'), reps: 12, weight: 25 },
        { id: uid('set'), reps: 12, weight: 25 },
        { id: uid('set'), reps: 10, weight: 27.5 },
      ],
    },
    {
      id: uid('ex'),
      name: 'Lateral Raise',
      muscle: 'Shoulders',
      sets: [
        { id: uid('set'), reps: 15, weight: 8 },
        { id: uid('set'), reps: 15, weight: 8 },
        { id: uid('set'), reps: 12, weight: 9 },
      ],
    },
  ]);

  const pullSession = makeSession('Pull Day', 3, 50, [
    {
      id: uid('ex'),
      name: 'Lat Pulldown',
      muscle: 'Back',
      sets: [
        { id: uid('set'), reps: 10, weight: 45 },
        { id: uid('set'), reps: 10, weight: 45 },
        { id: uid('set'), reps: 8, weight: 50 },
      ],
    },
    {
      id: uid('ex'),
      name: 'Chest-Supported Row',
      muscle: 'Back',
      sets: [
        { id: uid('set'), reps: 12, weight: 30 },
        { id: uid('set'), reps: 12, weight: 30 },
        { id: uid('set'), reps: 10, weight: 35 },
      ],
    },
    {
      id: uid('ex'),
      name: 'Hammer Curl',
      muscle: 'Arms',
      sets: [
        { id: uid('set'), reps: 12, weight: 12 },
        { id: uid('set'), reps: 12, weight: 12 },
        { id: uid('set'), reps: 10, weight: 14 },
      ],
    },
    {
      id: uid('ex'),
      name: 'Dead Bug',
      muscle: 'Core',
      sets: [
        { id: uid('set'), reps: 12, weight: 0 },
        { id: uid('set'), reps: 12, weight: 0 },
        { id: uid('set'), reps: 12, weight: 0 },
      ],
    },
  ]);

  const favoriteFoods = ['grilled-chicken-breast', 'banana', 'greek-yogurt'];
  const favoriteItems = favoriteFoods
    .map((id) => getFoodById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return {
    profile: DEMO_PROFILE,
    plan,
    foodLogs,
    sessions: [pushSession, pullSession],
    water: 5,
    unit: 'kg',
    heightUnit: 'cm',
    activeSession: null,
    favoriteFoods,
    favoriteItems,
    recentSearches: ['paneer tikka', 'pad thai'],
  };
}
