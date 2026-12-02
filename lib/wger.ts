import { Muscle } from './types';
import { loadJSON, saveJSON } from './storage';

/**
 * Free, keyless client for the wger.de exercise database.
 *
 * The public `search` query parameter is silently ignored by the API, so we
 * download the (cached) translation index once and filter it locally. The
 * compact payload is only ~40 KB and is stored in AsyncStorage for two weeks,
 * so the network cost is a one-off.
 */

export interface RemoteExercise {
  id: string;
  name: string;
  muscle: Muscle;
  category: string;
  equipment: string;
  form: string;
}

const INDEX_KEY = '@fit/wger/index/v1';
const INDEX_TTL_MS = 1000 * 60 * 60 * 24 * 14;

interface WgerIndexEntry {
  /** wger exercise id */
  e: number;
  /** English exercise name */
  n: string;
  /** Trimmed plain-text description used as the form summary. */
  d: string;
}

interface WgerIndex {
  at: number;
  entries: WgerIndexEntry[];
}

interface WgerDetail {
  muscles?: { name_en?: string; name?: string }[];
  muscles_secondary?: { name_en?: string; name?: string }[];
  equipment?: { name?: string }[];
  category?: { name?: string };
}

const MUSCLE_KEYWORDS: { muscle: Muscle; keywords: string[] }[] = [
  {
    muscle: 'Chest',
    keywords: ['chest', 'pectoral', 'pec', 'bench press', 'push-up', 'pushup', 'fly', 'dip'],
  },
  {
    muscle: 'Back',
    keywords: ['back', 'latissimus', 'lats', 'lat pulldown', 'row', 'pull-up', 'pullup', 'trapezius', 'trap', 'deadlift'],
  },
  {
    muscle: 'Shoulders',
    keywords: ['shoulder', 'deltoid', 'lateral raise', 'upright row'],
  },
  { muscle: 'Arms', keywords: ['biceps', 'triceps', 'forearm', 'arm', 'curl', 'extension', 'dip', 'press'] },
  { muscle: 'Core', keywords: ['abs', 'abdominis', 'abdominal', 'oblique', 'obliquus', 'core', 'plank', 'crunch'] },
  { muscle: 'Quads', keywords: ['quadriceps', 'quad', 'legs', 'squat', 'leg press', 'lunge', 'leg extension'] },
  { muscle: 'Hamstrings', keywords: ['hamstring', 'leg curl', 'rdl', 'good morning', 'stiff leg'] },
  { muscle: 'Glutes', keywords: ['glute', 'hip thrust', 'hip', 'bridge', 'kickback'] },
  { muscle: 'Calves', keywords: ['calf', 'calves', 'tiptoe'] },
  { muscle: 'Cardio', keywords: ['cardio', 'run', 'treadmill', 'bike', 'row', 'elliptical', 'rope', 'walk', 'jump'] },
];

/**
 * Maps free-form muscle names (e.g. from the wger API) onto Forge's groups.
 */
export function muscleFromNames(names: string[]): Muscle {
  const haystack = names.join(' ').toLowerCase();
  if (!haystack.trim()) return 'Core';
  for (const entry of MUSCLE_KEYWORDS) {
    if (entry.keywords.some((keyword) => haystack.includes(keyword))) {
      return entry.muscle;
    }
  }
  return 'Core';
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

const EQUIPMENT_HINTS: { equipment: string; keywords: string[] }[] = [
  { equipment: 'Barbell', keywords: ['barbell', 'olympic bar', 'squat rack'] },
  { equipment: 'Dumbbell', keywords: ['dumbbell', 'db press'] },
  { equipment: 'Cable', keywords: ['cable', 'pulley', 'lat bar'] },
  { equipment: 'Machine', keywords: ['machine', 'lever'] },
  { equipment: 'Kettlebell', keywords: ['kettlebell', 'goblet'] },
  { equipment: 'Band', keywords: ['band', 'elastic'] },
  { equipment: 'Bodyweight', keywords: ['bodyweight', 'body weight', 'push-up', 'pushup', 'plank', 'pull-up', 'pullup'] },
];

function equipmentFromText(text: string): string {
  const haystack = text.toLowerCase();
  for (const hint of EQUIPMENT_HINTS) {
    if (hint.keywords.some((keyword) => haystack.includes(keyword))) {
      return hint.equipment;
    }
  }
  return 'Bodyweight';
}

async function getJson(url: string, timeoutMs = 9000): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let indexPromise: Promise<WgerIndexEntry[]> | null = null;

async function loadIndex(): Promise<WgerIndexEntry[]> {
  const cached = await loadJSON<WgerIndex | null>(INDEX_KEY, null);
  if (cached?.entries?.length && Date.now() - cached.at < INDEX_TTL_MS) {
    return cached.entries;
  }

  const payload = (await getJson(
    'https://wger.de/api/v2/exercise-translation/?language=2&limit=1000'
  )) as { results?: { name?: string; description?: string; exercise?: number }[] } | null;

  const results = payload?.results ?? [];
  const entries: WgerIndexEntry[] = results
    .map((row) => ({
      e: row.exercise ?? 0,
      n: (row.name ?? '').trim(),
      d: stripHtml(row.description ?? '').slice(0, 220),
    }))
    .filter((entry) => entry.n.length > 1);

  if (entries.length) {
    await saveJSON(INDEX_KEY, { at: Date.now(), entries } satisfies WgerIndex);
  }
  return entries;
}

/** Loads the index, de-duplicating concurrent requests. */
async function ensureIndex(): Promise<WgerIndexEntry[]> {
  if (!indexPromise) {
    indexPromise = loadIndex().finally(() => {
      indexPromise = null;
    });
  }
  return indexPromise;
}

/** Levenshtein distance. */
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

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function scoreMatch(query: string, candidate: string): number {
  const q = normalize(query);
  const c = normalize(candidate);
  if (!q || !c) return 0;
  if (c === q) return 100;
  if (c.startsWith(q)) return 80;
  if (c.includes(q)) return 60;

  const qTokens = q.split(' ');
  const cTokens = c.split(' ');
  let hits = 0;
  for (const token of qTokens) {
    if (cTokens.includes(token)) {
      hits += 1;
      continue;
    }
    for (const other of cTokens) {
      const tolerance = token.length <= 4 ? 1 : 2;
      if (
        Math.abs(token.length - other.length) <= tolerance &&
        editDistance(token, other) <= tolerance
      ) {
        hits += 1;
        break;
      }
    }
  }
  if (hits === qTokens.length) return 70;
  const distance = editDistance(q, c);
  if (distance <= Math.max(2, Math.floor(q.length / 3))) return 55 - distance * 4;
  if (hits > 0) return 30 + hits * 5;
  return 0;
}

async function fetchDetail(exerciseId: number): Promise<WgerDetail | null> {
  if (!exerciseId) return null;
  return (await getJson(
    `https://wger.de/api/v2/exerciseinfo/${exerciseId}/?language=2`
  )) as WgerDetail | null;
}

/**
 * Searches the free wger exercise database with typo tolerance.
 * Never throws — an empty array means "no online match".
 */
export async function searchRemoteExercises(
  query: string,
  limit = 8
): Promise<RemoteExercise[]> {
  const term = query.trim();
  if (term.length < 3) return [];

  try {
    const index = await ensureIndex();
    if (!index.length) return [];

    const scored = index
      .map((entry) => ({ entry, score: scoreMatch(term, entry.n) }))
      .filter((row) => row.score >= 45)
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(3, Math.min(limit, 6)));

    const results: RemoteExercise[] = [];
    for (const row of scored) {
      // Detail lookups give the accurate primary muscle and equipment. Only
      // the strongest matches are hydrated so the request count stays low.
      const detail = row.score >= 60 ? await fetchDetail(row.entry.e).catch(() => null) : null;
      const muscles = [
        ...(detail?.muscles ?? []),
        ...(detail?.muscles_secondary ?? []),
      ]
        .map((muscle) => muscle?.name_en || muscle?.name || '')
        .filter(Boolean);
      const category = (detail?.category?.name ?? '').trim();
      const equipment = (detail?.equipment ?? [])
        .map((item) => item?.name ?? '')
        .filter(Boolean)
        .join(', ');
      const muscle = muscleFromNames(
        muscles.length ? muscles : [row.entry.n, category]
      );
      results.push({
        id: `wger_${row.entry.e}`,
        name: row.entry.n,
        muscle,
        category: category || 'General',
        equipment: equipment || equipmentFromText(`${row.entry.n} ${row.entry.d}`),
        form: row.entry.d,
      });
    }
    return results;
  } catch {
    return [];
  }
}
