/**
 * Shared cloud database (tier 2 of the search stack).
 *
 * Talks to Supabase over its PostgREST API with plain `fetch` — no
 * `@supabase/supabase-js` dependency, so there is nothing extra to bundle for
 * native builds.
 *
 * Two tables back the crowd-sourced catalogue:
 *   shared_dishes    (id, name, normalized_name, serving_size, calories,
 *                     protein, carbs, fat, description, created_at)
 *   shared_exercises (id, name, normalized_name, muscle_group, equipment,
 *                     description, created_at)
 *
 * Everything here never throws and never surfaces an error: when the network
 * is gone, the tables have not been provisioned yet, or the request is rate
 * limited we simply return an empty list so the UI keeps working from the
 * local database and the live lookup.
 */

const DEFAULT_SUPABASE_URL = 'https://vvvebelwkxkyvrdzooxc.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_1JFOm0IC8Ly8pBnAqayXOw_lwEb2EF_';

/** Cloud lookups get their own budget — they run in parallel with the rest. */
const CLOUD_TIMEOUT_MS = 6000;

/**
 * The URL and key are read lazily so a test (or a hot reload) can point the
 * client at a different endpoint without re-importing the module.
 */
export function supabaseUrl(): string {
  return (
    process.env.EXPO_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL
  ).replace(/\/+$/, '');
}

export function supabaseAnonKey(): string {
  return process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
}

export const SUPABASE_URL = supabaseUrl();
export const SUPABASE_ANON_KEY = supabaseAnonKey();

export interface SharedDish {
  id: number | string;
  name: string;
  normalized_name: string;
  serving_size: string | null;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  description: string | null;
  created_at: string;
}

export interface SharedExercise {
  id: number | string;
  name: string;
  normalized_name: string;
  muscle_group: string | null;
  equipment: string | null;
  description: string | null;
  created_at: string;
}

export interface SharedDishInput {
  name: string;
  normalizedName?: string;
  servingSize?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  description?: string;
}

export interface SharedExerciseInput {
  name: string;
  normalizedName?: string;
  muscleGroup?: string;
  equipment?: string;
  description?: string;
}

/**
 * Normalises a dish or exercise name the same way the database does, so a
 * name typed on one device matches the copy typed on another.
 */
export function normalizeSharedName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Set once the cloud reports that the shared tables are missing. After that
 * we stop calling it so an unprovisioned project never burns mobile data.
 */
let cloudUnavailable = false;

export function isCloudAvailable(): boolean {
  return !cloudUnavailable;
}

/** Test hook — lets the search layer reset the breaker. */
export function resetCloudAvailability(): void {
  cloudUnavailable = false;
}

function headers(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: supabaseAnonKey(),
    Authorization: `Bearer ${supabaseAnonKey()}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function cloudFetch(
  path: string,
  init: RequestInit,
  timeoutMs = CLOUD_TIMEOUT_MS
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${supabaseUrl()}${path}`, {
      ...init,
      headers: headers(init.headers as Record<string, string> | undefined),
      signal: controller.signal,
    });
    // PGRST205 / 42P01 means the shared tables have not been created yet.
    if (response.status === 404) {
      const text = await response.text().catch(() => '');
      if (text.includes('PGRST205') || text.includes('42P01')) {
        cloudUnavailable = true;
        return null;
      }
    }
    if (response.status === 401 || response.status === 403) {
      cloudUnavailable = true;
      return null;
    }
    return response;
  } catch {
    // Offline or timed out — keep working locally.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Significant words of a query, used to widen the cloud search. */
function searchWords(query: string): string[] {
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2);
  return words.slice(0, 3);
}

function buildSearchFilter(query: string): string {
  const words = searchWords(query);
  if (!words.length) return '';
  const parts = words.map(
    (word) =>
      `name.ilike.*${encodeURIComponent(word)}*,normalized_name.ilike.*${encodeURIComponent(
        word
      )}*`
  );
  return `&or=(${parts.join(',')})`;
}

async function searchTable<T>(
  table: 'shared_dishes' | 'shared_exercises',
  select: string,
  query: string,
  limit: number
): Promise<T[]> {
  if (cloudUnavailable) return [];
  const term = query.trim();
  if (term.length < 2) return [];

  const url =
    `/rest/v1/${table}?select=${encodeURIComponent(select)}` +
    `&order=created_at.desc&limit=${limit}` +
    buildSearchFilter(term);

  const response = await cloudFetch(url, { method: 'GET' });
  if (!response || !response.ok) return [];
  const payload = await response.json().catch(() => null);
  return Array.isArray(payload) ? (payload as T[]) : [];
}

/**
 * Looks a dish up in the shared cloud catalogue.
 */
export async function searchSharedDishes(
  query: string,
  limit = 20
): Promise<SharedDish[]> {
  return searchTable<SharedDish>(
    'shared_dishes',
    'id,name,normalized_name,serving_size,calories,protein,carbs,fat,description,created_at',
    query,
    limit
  );
}

/**
 * Looks an exercise up in the shared cloud catalogue.
 */
export async function searchSharedExercises(
  query: string,
  limit = 20
): Promise<SharedExercise[]> {
  return searchTable<SharedExercise>(
    'shared_exercises',
    'id,name,normalized_name,muscle_group,equipment,description,created_at',
    query,
    limit
  );
}

async function upsert(
  table: 'shared_dishes' | 'shared_exercises',
  row: Record<string, unknown>
): Promise<boolean> {
  if (cloudUnavailable) return false;
  const response = await cloudFetch(
    `/rest/v1/${table}?on_conflict=normalized_name`,
    {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(row),
    }
  );
  if (!response) return false;
  return response.ok;
}

/**
 * Shares a dish with the community. The `normalized_name` unique index makes
 * this an idempotent upsert, so repeated discoveries never pile up.
 */
export async function upsertSharedDish(
  dish: SharedDishInput
): Promise<boolean> {
  const name = dish.name.trim();
  if (!name) return false;
  const normalized = dish.normalizedName || normalizeSharedName(name);
  if (!normalized) return false;

  return upsert('shared_dishes', {
    name,
    normalized_name: normalized,
    serving_size: dish.servingSize || '1 serving',
    calories: Math.round(dish.calories ?? 0),
    protein: Math.round((dish.protein ?? 0) * 10) / 10,
    carbs: Math.round((dish.carbs ?? 0) * 10) / 10,
    fat: Math.round((dish.fat ?? 0) * 10) / 10,
    description: dish.description || '',
  });
}

/**
 * Shares an exercise with the community.
 */
export async function upsertSharedExercise(
  exercise: SharedExerciseInput
): Promise<boolean> {
  const name = exercise.name.trim();
  if (!name) return false;
  const normalized = exercise.normalizedName || normalizeSharedName(name);
  if (!normalized) return false;

  return upsert('shared_exercises', {
    name,
    normalized_name: normalized,
    muscle_group: exercise.muscleGroup || 'Core',
    equipment: exercise.equipment || 'Bodyweight',
    description: exercise.description || '',
  });
}
