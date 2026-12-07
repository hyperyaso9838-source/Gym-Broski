/**
 * Two-tier crowd-sourced search on top of the live internet lookup.
 *
 * Tier 1 — Local device: the bundled database plus an AsyncStorage store of
 *          everything this device has seen (shared by other users, found by
 *          the live lookup, or created by the user).
 * Tier 2 — Shared cloud: the Supabase `shared_dishes` / `shared_exercises`
 *          tables, so a dish or exercise discovered by one user is instantly
 *          available to everyone else.
 * Tier 3 — Google Gemini AI: a direct, always-on AI search. Each search hits
 *          Gemini so fresh dishes/exercises are found and shared even when the
 *          local and cloud tiers already have matches.
 *
 * Anything the live lookup (or the user) discovers is written back to the
 * local device store and upserted into the shared cloud, so the catalogue
 * grows with every search.
 */

import { estimateMacros, fuzzySearchLocalFoods } from './foodDb';
import {
  lookupFoodsCached,
  lookupExercisesCached,
  muscleFromPrimaryGroup,
  normalizePrimaryGroup,
  LiveFood,
  LiveExercise,
} from './liveLookup';
import {
  LocalDish,
  LocalExercise,
  searchLocalSharedDishes,
  searchLocalSharedExercises,
  upsertLocalDish,
  upsertLocalExercise,
} from './localShared';
import {
  SharedDish,
  SharedExercise,
  normalizeSharedName,
  searchSharedDishes,
  searchSharedExercises,
  upsertSharedDish,
  upsertSharedExercise,
} from './cloudDb';
import { Muscle } from './types';

export type SearchTier = 'local' | 'shared' | 'live';

export interface TieredFood {
  id: string;
  name: string;
  servingSize: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  description: string;
  tier: SearchTier;
  /** Where the underlying data came from — AI, WIKI, RECIPE, CLOUD… */
  detail: string;
}

export interface TieredExercise {
  id: string;
  name: string;
  primaryGroup: string;
  muscle: Muscle;
  equipment: string;
  form: string;
  tier: SearchTier;
  detail: string;
}

function keyOf(name: string): string {
  return normalizeSharedName(name) || name.trim().toLowerCase();
}

/* -------------------------------------------------------------------------- */
/* Foods                                                                       */
/* -------------------------------------------------------------------------- */

function toNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : 0;
}

function dishFromLocal(item: LocalDish): TieredFood {
  return {
    id: `local-dish-${item.normalizedName.replace(/\s+/g, '-')}`,
    name: item.name,
    servingSize: item.servingSize || '1 serving',
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    description: item.description,
    tier: 'local',
    detail: item.origin === 'cloud' ? 'CLOUD' : item.origin === 'live' ? 'LIVE' : 'SAVED',
  };
}

function dishFromShared(row: SharedDish): TieredFood {
  return {
    id: `shared-dish-${row.id}`,
    name: row.name,
    servingSize: row.serving_size || '1 serving',
    calories: toNumber(row.calories),
    protein: toNumber(row.protein),
    carbs: toNumber(row.carbs),
    fat: toNumber(row.fat),
    description: row.description ?? '',
    tier: 'shared',
    detail: 'COMMUNITY',
  };
}

function dishFromLive(entry: LiveFood): TieredFood {
  return {
    id: entry.id,
    name: entry.name,
    servingSize: entry.servingSize || '1 serving',
    calories: entry.calories,
    protein: entry.protein,
    carbs: entry.carbs,
    fat: entry.fat,
    description: entry.description,
    tier: 'live',
    detail: entry.source.toUpperCase(),
  };
}

/**
 * Saves a dish to the local device store and shares it with the community.
 * Never rejects — a failed cloud write is simply a local-only dish.
 */
export async function shareDish(dish: {
  name: string;
  servingSize?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  description?: string;
  /** Where the entry came from — used for the badge on the device tier. */
  origin?: 'local' | 'live' | 'cloud';
}): Promise<void> {
  const name = dish.name.trim();
  if (name.length < 2) return;
  const normalizedName = normalizeSharedName(name);
  if (!normalizedName) return;

  await upsertLocalDish({
    name,
    normalizedName,
    servingSize: dish.servingSize || '1 serving',
    calories: Math.round(dish.calories ?? 0),
    protein: Math.round((dish.protein ?? 0) * 10) / 10,
    carbs: Math.round((dish.carbs ?? 0) * 10) / 10,
    fat: Math.round((dish.fat ?? 0) * 10) / 10,
    description: dish.description ?? '',
    origin: dish.origin ?? 'local',
  });

  try {
    await upsertSharedDish({
      name,
      normalizedName,
      servingSize: dish.servingSize,
      calories: dish.calories,
      protein: dish.protein,
      carbs: dish.carbs,
      fat: dish.fat,
      description: dish.description,
    });
  } catch {
    // Offline — the dish stays on this device only.
  }
}

export interface TieredFoodResult {
  results: TieredFood[];
  /** True when the live internet lookup was consulted. */
  usedLive: boolean;
  /** True when the shared cloud answered. */
  usedCloud: boolean;
  counts: { local: number; shared: number; live: number };
  /** Exact Google AI error message, when the live lookup failed. */
  error?: string;
}

/**
 * Searches dishes across the local device tier and the shared cloud in
 * parallel, and only falls through to the live internet lookup when those two
 * come up short.
 */
export async function searchFoodsTiered(query: string): Promise<TieredFoodResult> {
  const term = query.trim();
  if (term.length < 2) {
    return { results: [], usedLive: false, usedCloud: false, counts: { local: 0, shared: 0, live: 0 } };
  }

  const [deviceStore, cloud] = await Promise.all([
    searchLocalSharedDishes(term, 20).catch(() => [] as LocalDish[]),
    searchSharedDishes(term, 20).catch(() => [] as SharedDish[]),
  ]);

  // Tier 0 — the bundled Indian/global catalogue, matched instantly offline and
  // placed first so regional dishes always surface before any network call.
  const bundledResults: TieredFood[] = fuzzySearchLocalFoods(term, 12).map(
    (item) => ({
      id: item.id,
      name: item.name,
      servingSize: item.serving || '1 serving',
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      description: item.description ?? '',
      tier: 'local' as SearchTier,
      detail: 'BUILT-IN',
    })
  );

  // Tier 1 — the device store (the bundled catalogue is matched separately by
  // the screen so it stays instant and needs no storage round-trip).
  const localResults = deviceStore.map(dishFromLocal);
  const sharedResults = cloud.map(dishFromShared);

  const seen = new Set<string>();
  const merged: TieredFood[] = [];
  for (const item of [...bundledResults, ...sharedResults, ...localResults]) {
    const key = keyOf(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  let liveResults: TieredFood[] = [];
  let liveError: string | undefined;
  try {
    const found = await lookupFoodsCached(term);
    liveResults = found.map(dishFromLive);
    for (const item of liveResults) {
      const key = keyOf(item.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }

    // Auto-save and auto-share everything the live lookup uncovered.
    await Promise.all(
      liveResults.map((item) =>
        shareDish({
          name: item.name,
          servingSize: item.servingSize,
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
          description: item.description,
          origin: 'live',
        }).catch(() => undefined)
      )
    );
  } catch (error) {
    liveError =
      error instanceof Error ? error.message : 'Google AI search failed.';
  }

  // Cache what the cloud returned so the next search is instant and offline.
  await Promise.all(
    cloud.map((row) => {
      const normalizedName = row.normalized_name || normalizeSharedName(row.name);
      if (!normalizedName) return Promise.resolve();
      return upsertLocalDish({
        name: row.name,
        normalizedName,
        servingSize: row.serving_size || '1 serving',
        calories: toNumber(row.calories),
        protein: toNumber(row.protein),
        carbs: toNumber(row.carbs),
        fat: toNumber(row.fat),
        description: row.description ?? '',
        origin: 'cloud',
      }).catch(() => undefined);
    })
  );

  return {
    results: merged,
    usedLive: true,
    usedCloud: cloud.length > 0,
    error: liveError,
    counts: {
      local: localResults.length + bundledResults.length,
      shared: sharedResults.length,
      live: liveResults.length,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Exercises                                                                   */
/* -------------------------------------------------------------------------- */

function exerciseFromLocal(item: LocalExercise): TieredExercise {
  const group = normalizePrimaryGroup(item.muscleGroup || 'Core');
  return {
    id: `local-ex-${item.normalizedName.replace(/\s+/g, '-')}`,
    name: item.name,
    primaryGroup: group,
    muscle: muscleFromPrimaryGroup(group),
    equipment: item.equipment || 'Bodyweight',
    form: item.description,
    tier: 'local',
    detail: item.origin === 'cloud' ? 'CLOUD' : item.origin === 'live' ? 'LIVE' : 'SAVED',
  };
}

function exerciseFromShared(row: SharedExercise): TieredExercise {
  const group = normalizePrimaryGroup(row.muscle_group || 'Core');
  return {
    id: `shared-ex-${row.id}`,
    name: row.name,
    primaryGroup: group,
    muscle: muscleFromPrimaryGroup(group),
    equipment: row.equipment || 'Bodyweight',
    form: row.description ?? '',
    tier: 'shared',
    detail: 'COMMUNITY',
  };
}

function exerciseFromLive(entry: LiveExercise): TieredExercise {
  return {
    id: entry.id,
    name: entry.name,
    primaryGroup: entry.primaryGroup,
    muscle: entry.muscle,
    equipment: entry.equipment,
    form: entry.form,
    tier: 'live',
    detail: entry.source.toUpperCase(),
  };
}

/**
 * Saves an exercise to the local device store and shares it with the
 * community.
 */
export async function shareExercise(exercise: {
  name: string;
  primaryGroup?: string;
  equipment?: string;
  description?: string;
  /** Where the entry came from — used for the badge on the device tier. */
  origin?: 'local' | 'live' | 'cloud';
}): Promise<void> {
  const name = exercise.name.trim();
  if (name.length < 2) return;
  const normalizedName = normalizeSharedName(name);
  if (!normalizedName) return;

  await upsertLocalExercise({
    name,
    normalizedName,
    muscleGroup: exercise.primaryGroup || 'Core',
    equipment: exercise.equipment || 'Bodyweight',
    description: exercise.description ?? '',
    origin: exercise.origin ?? 'local',
  });

  try {
    await upsertSharedExercise({
      name,
      normalizedName,
      muscleGroup: exercise.primaryGroup,
      equipment: exercise.equipment,
      description: exercise.description,
    });
  } catch {
    // Offline — the exercise stays on this device only.
  }
}

export interface TieredExerciseResult {
  results: TieredExercise[];
  usedLive: boolean;
  usedCloud: boolean;
  counts: { local: number; shared: number; live: number };
  /** Exact Google AI error message, when the live lookup failed. */
  error?: string;
}

/**
 * Searches exercises across the local device tier and the shared cloud in
 * parallel, falling through to the live internet lookup when they come up
 * short.
 */
export async function searchExercisesTiered(
  query: string
): Promise<TieredExerciseResult> {
  const term = query.trim();
  if (term.length < 3) {
    return { results: [], usedLive: false, usedCloud: false, counts: { local: 0, shared: 0, live: 0 } };
  }

  const [deviceStore, cloud] = await Promise.all([
    searchLocalSharedExercises(term, 20).catch(() => [] as LocalExercise[]),
    searchSharedExercises(term, 20).catch(() => [] as SharedExercise[]),
  ]);

  const localResults = deviceStore.map(exerciseFromLocal);
  const sharedResults = cloud.map(exerciseFromShared);

  const seen = new Set<string>();
  const merged: TieredExercise[] = [];
  for (const item of [...sharedResults, ...localResults]) {
    const key = keyOf(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  let liveResults: TieredExercise[] = [];
  let liveError: string | undefined;
  try {
    const found = await lookupExercisesCached(term);
    liveResults = found.map(exerciseFromLive);
    for (const item of liveResults) {
      const key = keyOf(item.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }

    await Promise.all(
      liveResults.map((item) =>
        shareExercise({
          name: item.name,
          primaryGroup: item.primaryGroup,
          equipment: item.equipment,
          description: item.form,
          origin: 'live',
        }).catch(() => undefined)
      )
    );
  } catch (error) {
    liveError =
      error instanceof Error ? error.message : 'Google AI search failed.';
  }

  await Promise.all(
    cloud.map((row) => {
      const normalizedName = row.normalized_name || normalizeSharedName(row.name);
      if (!normalizedName) return Promise.resolve();
      return upsertLocalExercise({
        name: row.name,
        normalizedName,
        muscleGroup: row.muscle_group || 'Core',
        equipment: row.equipment || 'Bodyweight',
        description: row.description ?? '',
        origin: 'cloud',
      }).catch(() => undefined);
    })
  );

  return {
    results: merged,
    usedLive: true,
    usedCloud: cloud.length > 0,
    error: liveError,
    counts: {
      local: localResults.length,
      shared: sharedResults.length,
      live: liveResults.length,
    },
  };
}

/**
 * Fills in realistic macros for a dish that was logged without any numbers.
 */
export function fillMissingMacros(
  name: string,
  description: string
): { calories: number; protein: number; carbs: number; fat: number; servingSize: string } {
  const estimate = estimateMacros(name, description);
  return {
    calories: estimate.calories,
    protein: estimate.protein,
    carbs: estimate.carbs,
    fat: estimate.fat,
    servingSize: estimate.servingSize,
  };
}
