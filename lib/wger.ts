import { Muscle } from './types';

export interface RemoteExercise {
  id: string;
  name: string;
  muscle: Muscle;
  category: string;
}

const MUSCLE_KEYWORDS: { muscle: Muscle; keywords: string[] }[] = [
  {
    muscle: 'Chest',
    keywords: ['chest', 'pectoral', 'pec', 'bench press', 'push-up', 'pushup', 'fly'],
  },
  {
    muscle: 'Back',
    keywords: ['back', 'latissimus', 'lats', 'lat pulldown', 'row', 'pull-up', 'pullup', 'trapezius', 'trap', 'deadlift'],
  },
  {
    muscle: 'Shoulders',
    keywords: ['shoulder', 'deltoid', 'lateral raise'],
  },
  { muscle: 'Arms', keywords: ['biceps', 'triceps', 'forearm', 'arm', 'curl', 'extension'] },
  { muscle: 'Core', keywords: ['abs', 'abdominis', 'abdominal', 'oblique', 'obliquus', 'core', 'plank', 'crunch'] },
  { muscle: 'Quads', keywords: ['quadriceps', 'quad', 'legs', 'squat', 'leg press', 'lunge', 'leg extension'] },
  { muscle: 'Hamstrings', keywords: ['hamstring', 'leg curl', 'rdl', 'good morning'] },
  { muscle: 'Glutes', keywords: ['glute', 'hip thrust', 'hip', 'bridge', 'kickback'] },
  { muscle: 'Calves', keywords: ['calf', 'calves', 'tiptoe'] },
  { muscle: 'Cardio', keywords: ['cardio', 'run', 'treadmill', 'bike', 'row', 'elliptical', 'rope', 'walk'] },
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

interface WgerMuscle {
  name?: string;
  name_en?: string;
}

interface WgerTranslation {
  name?: string;
}

interface WgerExerciseInfo {
  id?: number;
  name?: string;
  category?: { name?: string };
  muscles?: WgerMuscle[];
  muscles_secondary?: WgerMuscle[];
  translations?: WgerTranslation[];
}

function toRemote(item: WgerExerciseInfo): RemoteExercise | null {
  const translatedName = (item.translations ?? [])
    .map((entry) => entry?.name ?? '')
    .find((name) => name.trim().length > 0);
  const name = (item.name ?? translatedName ?? '').trim();
  if (!name) return null;

  const muscles = [...(item.muscles ?? []), ...(item.muscles_secondary ?? [])]
    .map((muscle) => muscle?.name_en || muscle?.name || '')
    .filter(Boolean);
  const category = (item.category?.name ?? '').trim();
  const muscle =
    muscles.length > 0
      ? muscleFromNames(muscles)
      : muscleFromNames([name, category]);
  return {
    id: `wger_${item.id ?? name.toLowerCase().replace(/\s+/g, '_')}`,
    name,
    muscle,
    category: category || 'General',
  };
}

async function getJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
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

/**
 * Searches the free wger exercise database. Never throws.
 */
export async function searchRemoteExercises(
  query: string,
  limit = 30
): Promise<RemoteExercise[]> {
  const term = query.trim();
  if (term.length < 3) return [];
  try {
    const encoded = encodeURIComponent(term);
    const url = `https://wger.de/api/v2/exerciseinfo/?language=2&limit=${limit}&search=${encoded}`;
    const payload = (await getJson(url)) as
      | { results?: WgerExerciseInfo[] }
      | null;
    const results = (payload?.results ?? [])
      .map(toRemote)
      .filter((item): item is RemoteExercise => Boolean(item));
    return results;
  } catch {
    return [];
  }
}
