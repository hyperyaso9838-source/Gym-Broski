import { afterAll, expect, mock, test } from 'bun:test';
import { startMockPostgrest } from './helpers/mockPostgrest';

const store = new Map<string, string>();
mock.module('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: async (k: string) => {
      store.delete(k);
    },
  },
}));

mock.module('expo-constants', () => ({
  default: { expoConfig: { extra: {} } },
  expoConfig: { extra: {} },
}));

const mockServer = startMockPostgrest();
process.env.EXPO_PUBLIC_SUPABASE_URL = mockServer.url;

const { searchFoodsTiered, shareDish, searchExercisesTiered, shareExercise } = await import(
  '@/lib/tieredSearch'
);
const { searchSharedDishes, searchSharedExercises } = await import(
  '@/lib/cloudDb'
);
const { loadLocalDishes, loadLocalExercises, searchLocalSharedDishes } = await import(
  '@/lib/localShared'
);

test('shareDish writes to the cloud and the local device store', async () => {
  await shareDish({
    name: 'Paneer Tikka',
    servingSize: '2 skewers',
    calories: 320,
    protein: 18,
    carbs: 12,
    fat: 22,
    description: 'Charred cottage cheese skewers',
  });
  const cloud = await searchSharedDishes('paneer');
  expect(cloud.map((r) => r.name)).toEqual(['Paneer Tikka']);
  const local = await loadLocalDishes();
  expect(local.map((r) => r.name)).toEqual(['Paneer Tikka']);
  expect(local[0].origin).toBe('local');
});

test('re-sharing the same dish is an idempotent upsert', async () => {
  await shareDish({ name: 'Paneer Tikka', calories: 330, protein: 19 });
  const cloud = await searchSharedDishes('paneer');
  expect(cloud.length).toBe(1);
  expect(cloud[0].calories).toBe(330);
  const local = await loadLocalDishes();
  expect(local.length).toBe(1);
});

test('the local device tier matches with fuzzy tolerance', async () => {
  const hits = await searchLocalSharedDishes('panner tikka');
  expect(hits.map((h) => h.name)).toEqual(['Paneer Tikka']);
});

test('tiered dish search merges shared + live tiers', async () => {
  const res = await searchFoodsTiered('paneer tikka');
  expect(res.usedCloud).toBe(true);
  // The bundled Indian catalogue answers instantly and takes precedence, so the
  // same dish from the shared tier is de-duplicated behind it.
  expect(res.counts.local).toBeGreaterThan(0);
  expect(res.results.some((r) => r.name === 'Paneer Tikka')).toBe(true);
  // The live tier only runs when the crowd tiers come up short, and it needs
  // the internet — so it is asserted only when the lookup actually answered.
  if (res.counts.live > 0) {
    expect(res.results.some((r) => r.tier === 'live')).toBe(true);
  }
  // No duplicate names across tiers.
  const names = res.results.map((r) => r.name.toLowerCase());
  expect(new Set(names).size).toBe(names.length);
}, 30000);

test('shareExercise writes to both tiers', async () => {
  await shareExercise({
    name: 'Landmine Press',
    primaryGroup: 'Chest',
    equipment: 'Barbell',
    description: 'Hips down, drive up',
  });
  const cloud = await searchSharedExercises('landmine');
  expect(cloud.map((r) => r.name)).toEqual(['Landmine Press']);
  const local = await loadLocalExercises();
  expect(local.map((r) => r.name)).toEqual(['Landmine Press']);
  const res = await searchExercisesTiered('landmine press');
  expect(res.results.some((r) => r.tier === 'shared')).toBe(true);
}, 30000);

afterAll(() => {
  mockServer.stop();
});
