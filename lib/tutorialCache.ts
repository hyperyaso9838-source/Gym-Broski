/**
 * Tutorial resolution with an AsyncStorage cache.
 *
 * Order: hand-written library → previously cached AI tutorial → Gemini
 * (gemini-3.5-flash) → equipment-based template. AI results are cached so the
 * tutorial appears instantly the next time, even offline.
 */

import {
  ExerciseTutorial,
  buildTemplateTutorial,
  getLibraryTutorial,
  normalizeName,
  regionsFromLabels,
} from '@/data/exerciseTutorials';
import { generateExerciseTutorial, equipmentFromText } from './liveLookup';
import { muscleTargetsFor } from './muscleIntensity';
import { loadJSON, saveJSON } from './storage';
import { Muscle } from './types';

const CACHE_KEY = '@fit/tutorials/v1';
const MAX_CACHED = 300;

interface CacheEntry extends ExerciseTutorial {
  cachedAt: number;
}

type Cache = Record<string, CacheEntry>;

async function readCache(): Promise<Cache> {
  const raw = await loadJSON<Cache>(CACHE_KEY, {});
  return raw && typeof raw === 'object' ? raw : {};
}

async function writeCache(cache: Cache): Promise<void> {
  const entries = Object.entries(cache)
    .sort((a, b) => b[1].cachedAt - a[1].cachedAt)
    .slice(0, MAX_CACHED);
  await saveJSON(CACHE_KEY, Object.fromEntries(entries));
}

/** Looks up a previously generated tutorial without touching the network. */
export async function getCachedTutorial(name: string): Promise<ExerciseTutorial | null> {
  const key = normalizeName(name);
  if (!key) return null;
  const cache = await readCache();
  const hit = cache[key];
  return hit ? { ...hit } : null;
}

async function cacheTutorial(tutorial: ExerciseTutorial): Promise<void> {
  const key = normalizeName(tutorial.name);
  if (!key) return;
  const cache = await readCache();
  cache[key] = { ...tutorial, cachedAt: Date.now() };
  await writeCache(cache);
}

export interface ResolveTutorialInput {
  name: string;
  muscle: Muscle;
  equipment?: string;
}

/**
 * Resolves the best available tutorial for an exercise. Never throws: when the
 * AI is unavailable it falls back to a tailored equipment template.
 */
export async function resolveExerciseTutorial(
  input: ResolveTutorialInput
): Promise<ExerciseTutorial> {
  const library = getLibraryTutorial(input.name);
  if (library) return library;

  const cached = await getCachedTutorial(input.name);
  if (cached) return cached;

  const equipment = input.equipment?.trim() || equipmentFromText(input.name);
  const fallback = buildTemplateTutorial({
    name: input.name,
    muscle: input.muscle,
    equipment,
  });

  try {
    const generated = await generateExerciseTutorial({
      name: input.name,
      muscle: input.muscle,
      equipment,
    });
    const targets = muscleTargetsFor(input.name, input.muscle);
    const primary = regionsFromLabels(generated.primaryMuscles, targets.primary);
    const secondary = regionsFromLabels(
      generated.secondaryMuscles,
      targets.secondary
    ).filter((region) => !primary.includes(region));

    const tutorial: ExerciseTutorial = {
      name: input.name,
      equipment,
      primary,
      secondary,
      steps: generated.steps,
      breathing: generated.breathing,
      mistakes: generated.mistakes,
      source: 'ai',
      youtubeVideoId: generated.youtubeVideoId,
    };
    await cacheTutorial(tutorial);
    return tutorial;
  } catch {
    // Offline, no key, or a bad response — the template always works.
    return fallback;
  }
}
