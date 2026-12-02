/**
 * Local device tier of the crowd-sourced database.
 *
 * Holds every dish and exercise this device has seen — the ones shared by
 * other users (cached after a cloud query), the ones the live lookup
 * discovered, and the ones the user created themselves. Everything lives in
 * AsyncStorage so the tier is instant and works fully offline.
 */

import { loadJSON, saveJSON } from './storage';
import { normalizeSharedName } from './cloudDb';

const DISHES_KEY = '@fit/shared/dishes/v1';
const EXERCISES_KEY = '@fit/shared/exercises/v1';

/** Cap the store so it never grows without bound on a long-lived install. */
const MAX_ITEMS = 400;

export interface LocalDish {
  name: string;
  normalizedName: string;
  servingSize: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  description: string;
  /** Where the entry originally came from — kept for the UI badge. */
  origin: 'cloud' | 'live' | 'local';
  updatedAt?: number;
}

export interface LocalExercise {
  name: string;
  normalizedName: string;
  muscleGroup: string;
  equipment: string;
  description: string;
  origin: 'cloud' | 'live' | 'local';
  updatedAt?: number;
}

/** Levenshtein distance, capped for performance. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

/**
 * Scores how well a stored entry matches the search term. Returns 0 when the
 * entry is not related enough to show.
 */
function matchScore(query: string, candidate: string): number {
  const q = query.trim().toLowerCase();
  const c = candidate.trim().toLowerCase();
  if (!q) return 0;
  if (c === q) return 100;
  if (c.startsWith(q)) return 70;
  if (c.includes(q)) return 55;

  const qTokens = q.split(/\s+/).filter(Boolean);
  const cTokens = c.split(/\s+/).filter(Boolean);
  let hits = 0;
  for (const token of qTokens) {
    if (cTokens.includes(token)) {
      hits += 1;
      continue;
    }
    const tolerance = token.length <= 4 ? 1 : 2;
    for (const other of cTokens) {
      if (Math.abs(token.length - other.length) <= tolerance && editDistance(token, other) <= tolerance) {
        hits += 1;
        break;
      }
    }
  }
  if (hits === qTokens.length) return 60;

  const distance = editDistance(q, c);
  const threshold = Math.max(2, Math.floor(q.length / 3));
  if (distance <= threshold) return 50 - distance * 5;

  if (hits > 0) return 25 + hits * 5;
  return 0;
}

/**
 * Scores against the normalised name so that "panner tikka" still matches
 * "Paneer Tikka" even when the raw strings differ.
 */
function normalizedScore(query: string, normalized: string): number {
  const q = normalizeSharedName(query);
  if (!q || !normalized) return 0;
  if (q === normalized) return 100;
  if (normalized.startsWith(q)) return 68;
  if (normalized.includes(q)) return 52;
  const distance = editDistance(q, normalized);
  const threshold = Math.max(2, Math.floor(q.length / 3));
  if (distance <= threshold) return 45 - distance * 4;
  return 0;
}

export function scoreLocalMatch(
  query: string,
  name: string,
  normalized: string
): number {
  return Math.max(matchScore(query, name), normalizedScore(query, normalized));
}

/* -------------------------------------------------------------------------- */
/* Dishes                                                                      */
/* -------------------------------------------------------------------------- */

export async function loadLocalDishes(): Promise<LocalDish[]> {
  const items = await loadJSON<LocalDish[]>(DISHES_KEY, []);
  return Array.isArray(items) ? items : [];
}

export async function saveLocalDishes(items: LocalDish[]): Promise<void> {
  await saveJSON(DISHES_KEY, items.slice(0, MAX_ITEMS));
}

/**
 * Adds or refreshes a dish in the local store. Matching happens on the
 * normalised name so the same dish never gets stored twice.
 */
export async function upsertLocalDish(dish: LocalDish): Promise<void> {
  const items = await loadLocalDishes();
  const key = dish.normalizedName;
  const index = items.findIndex((item) => item.normalizedName === key);
  if (index >= 0) {
    // Keep the richer record: a dish with macros beats one without.
    const existing = items[index];
    items[index] = {
      ...existing,
      ...dish,
      calories: dish.calories || existing.calories,
      protein: dish.protein || existing.protein,
      carbs: dish.carbs || existing.carbs,
      fat: dish.fat || existing.fat,
      description: dish.description || existing.description,
      servingSize: dish.servingSize || existing.servingSize,
      updatedAt: Date.now(),
    };
  } else {
    items.unshift({ ...dish, updatedAt: Date.now() });
  }
  await saveLocalDishes(items);
}

/**
 * Instant, offline-tolerant search across the local device tier.
 */
export async function searchLocalSharedDishes(
  query: string,
  limit = 20
): Promise<LocalDish[]> {
  const items = await loadLocalDishes();
  const term = query.trim();
  if (!term) return items.slice(0, limit);

  return items
    .map((item) => ({
      item,
      score: scoreLocalMatch(term, item.name, item.normalizedName),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (b.item.updatedAt ?? 0) - (a.item.updatedAt ?? 0))
    .slice(0, limit)
    .map((entry) => entry.item);
}

/* -------------------------------------------------------------------------- */
/* Exercises                                                                   */
/* -------------------------------------------------------------------------- */

export async function loadLocalExercises(): Promise<LocalExercise[]> {
  const items = await loadJSON<LocalExercise[]>(EXERCISES_KEY, []);
  return Array.isArray(items) ? items : [];
}

export async function saveLocalExercises(items: LocalExercise[]): Promise<void> {
  await saveJSON(EXERCISES_KEY, items.slice(0, MAX_ITEMS));
}

export async function upsertLocalExercise(
  exercise: LocalExercise
): Promise<void> {
  const items = await loadLocalExercises();
  const key = exercise.normalizedName;
  const index = items.findIndex((item) => item.normalizedName === key);
  if (index >= 0) {
    const existing = items[index];
    items[index] = {
      ...existing,
      ...exercise,
      muscleGroup: exercise.muscleGroup || existing.muscleGroup,
      equipment: exercise.equipment || existing.equipment,
      description: exercise.description || existing.description,
      updatedAt: Date.now(),
    };
  } else {
    items.unshift({ ...exercise, updatedAt: Date.now() });
  }
  await saveLocalExercises(items);
}

export async function searchLocalSharedExercises(
  query: string,
  limit = 20
): Promise<LocalExercise[]> {
  const items = await loadLocalExercises();
  const term = query.trim();
  if (!term) return items.slice(0, limit);

  return items
    .map((item) => ({
      item,
      score: scoreLocalMatch(term, item.name, item.normalizedName),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (b.item.updatedAt ?? 0) - (a.item.updatedAt ?? 0))
    .slice(0, limit)
    .map((entry) => entry.item);
}
