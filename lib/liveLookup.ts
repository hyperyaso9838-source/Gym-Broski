import Constants from 'expo-constants';
import { Muscle } from './types';
import { loadJSON, saveJSON } from './storage';

/**
 * Live food and exercise lookup backed by Google's Gemini API.
 *
 * There are no offline/alternative data sources here on purpose: a search goes
 * straight to Gemini and the UI shows a clear "Searching with Google AI…"
 * state while it waits. If the request fails the real error message is thrown
 * so the screen can show it, rather than a vague "working offline" notice.
 */

/**
 * Resolves the Gemini key at runtime.
 *
 *  1. `process.env.EXPO_PUBLIC_GEMINI_API_KEY` — inlined at build time by Expo
 *     for dev, `expo export` and EAS builds alike, so EAS Environment Variables
 *     work automatically in cloud builds.
 *  2. `Constants.expoConfig?.extra?.geminiApiKey` — a secondary fallback for
 *     values injected through `app.json` / EAS config.
 *
 * The key is always `.trim()`-ed so stray whitespace or a trailing newline
 * (e.g. from `echo` on Windows) can never break the API request.
 */
function resolveGeminiApiKey(): string {
  const fromEnv = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (typeof fromEnv === 'string' && fromEnv.trim()) return fromEnv.trim();

  const extra = Constants.expoConfig?.extra as
    | { geminiApiKey?: unknown }
    | undefined;
  const fromConfig = extra?.geminiApiKey;
  if (typeof fromConfig === 'string' && fromConfig.trim()) return fromConfig.trim();

  return '';
}

/** Optional Groq key, used as a final fallback when Gemini is unavailable. */
function resolveGroqApiKey(): string {
  const fromEnv = process.env.EXPO_PUBLIC_GROQ_API_KEY;
  if (typeof fromEnv === 'string' && fromEnv.trim()) return fromEnv.trim();
  const extra = Constants.expoConfig?.extra as
    | { groqApiKey?: unknown }
    | undefined;
  const fromConfig = extra?.groqApiKey;
  return typeof fromConfig === 'string' ? fromConfig.trim() : '';
}

/**
 * Ordered model fallbacks. The first is the default; if it is retired (404) or
 * rate-limited (429) the lookup transparently retries the next one. Thinking is
 * disabled via `thinkingBudget: 0` so responses come back fast instead of
 * timing out while the model "thinks".
 */
const GEMINI_MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite'] as const;

function geminiUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

const GROQ_MODEL = 'llama-3.3-70b-versatile';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

/** Per-attempt timeout — kept short so a stuck request falls through fast. */
const AI_TIMEOUT_MS = 12_000;
const MAX_RESULTS = 5;

export type LiveSource = 'ai' | 'local';

export interface LiveFood {
  id: string;
  name: string;
  servingSize: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  description: string;
  source: LiveSource;
  /** True when the numbers came from an estimate rather than a live source. */
  estimated?: boolean;
}

export interface LiveExercise {
  id: string;
  name: string;
  /** Primary muscle group exactly as reported by the live source. */
  primaryGroup: string;
  /** App-native muscle bucket used when the exercise is added to a session. */
  muscle: Muscle;
  equipment: string;
  form: string;
  source: LiveSource;
}

/** A lookup failure with a human-readable message for the UI. */
export class LiveLookupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LiveLookupError';
  }
}

/* -------------------------------------------------------------------------- */
/* HTTP helpers                                                               */
/* -------------------------------------------------------------------------- */

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = AI_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/* -------------------------------------------------------------------------- */
/* JSON helpers                                                               */
/* -------------------------------------------------------------------------- */

function stripFences(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith('```')) return trimmed;
  return trimmed
    .replace(/^```[a-zA-Z]*\s*/, '')
    .replace(/```\s*$/, '')
    .trim();
}

function extractJson(text: string): unknown {
  const clean = stripFences(text);
  try {
    return JSON.parse(clean);
  } catch {
    // Fall back to the first balanced JSON array/object inside the reply.
    const start = clean.search(/[[{]/);
    if (start < 0) return null;
    const opener = clean[start];
    const closer = opener === '[' ? ']' : '}';
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < clean.length; i += 1) {
      const ch = clean[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === opener) depth += 1;
      else if (ch === closer) {
        depth -= 1;
        if (depth === 0) {
          try {
            return JSON.parse(clean.slice(start, i + 1));
          } catch {
            return null;
          }
        }
      }
    }
    return null;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pickArray(payload: unknown, keys: string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  const record = asRecord(payload);
  if (!record) return [];
  for (const key of keys) {
    const value = record[key];
    if (Array.isArray(value)) return value;
  }
  return [];
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[^0-9.-]/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Lower-cases and trims a title so duplicates collapse onto one key. */
export function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* -------------------------------------------------------------------------- */
/* Google Gemini                                                               */
/* -------------------------------------------------------------------------- */

/** Pulls the model's text out of a Gemini `generateContent` response. */
function extractGeminiText(payload: unknown): string {
  const record = asRecord(payload);
  const candidates = record?.candidates;
  if (!Array.isArray(candidates)) return '';

  const parts = asRecord(asRecord(candidates[0])?.content)?.parts;
  if (!Array.isArray(parts)) return '';

  return parts
    .map((part) => str(asRecord(part)?.text))
    .filter(Boolean)
    .join('\n');
}

/** Turns a non-OK Gemini response into a readable message. */
async function geminiErrorMessage(response: Response): Promise<string> {
  const body = await response.text().catch(() => '');
  let detail = body;
  const parsed = (() => {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  })();
  const message = str(asRecord(asRecord(parsed)?.error)?.message);
  if (message) detail = message;

  if (response.status === 401 || response.status === 403) {
    return `Google AI rejected the API key (${response.status}). ${detail}`.trim();
  }
  if (response.status === 429) {
    return `Google AI rate limit reached (429). ${detail}`.trim();
  }
  if (response.status === 503) {
    return `Google AI is overloaded (503). ${detail}`.trim();
  }
  return `Google AI request failed (${response.status}). ${detail}`.trim();
}

/** Builds the Gemini request body with thinking disabled for fast replies. */
function geminiBody(prompt: string): string {
  return JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.3,
      maxOutputTokens: 2048,
      // Disable "thinking" so the model answers immediately instead of
      // spending 30+ seconds reasoning and timing out.
      thinkingConfig: { thinkingBudget: 0 },
    },
  });
}

/**
 * Sends one request to a single Gemini model. Returns the Response, or throws a
 * {@link LiveLookupError} on a network timeout.
 */
async function geminiRequest(
  model: string,
  prompt: string,
  apiKey: string
): Promise<Response> {
  try {
    return await fetchWithTimeout(geminiUrl(model), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: geminiBody(prompt),
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new LiveLookupError(
      aborted
        ? 'Google AI timed out. Check your connection and try again.'
        : `Could not reach Google AI. ${
            error instanceof Error ? error.message : 'Network error'
          }`
    );
  }
}

/** Pulls the reply text out of a Groq (OpenAI-compatible) response. */
function extractGroqText(payload: unknown): string {
  const choices = asRecord(payload)?.choices;
  if (!Array.isArray(choices)) return '';
  return str(asRecord(asRecord(choices[0])?.message)?.content);
}

/** Final fallback: Groq's llama-3.3-70b-versatile, when a key is configured. */
async function groqJson(prompt: string): Promise<unknown | null> {
  const apiKey = resolveGroqApiKey();
  if (!apiKey) return null;

  let response: Response;
  try {
    response = await fetchWithTimeout(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.3,
        max_tokens: 2048,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a nutrition database. Reply with ONLY a json object containing the requested array, no extra text.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });
  } catch {
    return null;
  }

  if (!response.ok) return null;
  const payload = await response.json().catch(() => null);
  const text = extractGroqText(payload);
  if (!text) return null;
  return extractJson(text);
}

/**
 * Sends a prompt to the AI in JSON mode and returns the parsed reply.
 *
 * Tries each Gemini model in {@link GEMINI_MODELS} in order with a 12-second
 * timeout, retrying once on HTTP 503 (overload) and moving to the next model on
 * 404 (retired) / 429 (rate limited). If every Gemini model fails and an
 * `EXPO_PUBLIC_GROQ_API_KEY` is configured, it falls back to Groq's
 * llama-3.3-70b-versatile. Throws a {@link LiveLookupError} with the exact
 * failure reason when everything fails.
 */
async function geminiJson(prompt: string): Promise<unknown> {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    throw new LiveLookupError(
      'Google AI is not configured. Add EXPO_PUBLIC_GEMINI_API_KEY to your .env and rebuild.'
    );
  }

  let lastError: LiveLookupError | null = null;

  for (let index = 0; index < GEMINI_MODELS.length; index += 1) {
    const model = GEMINI_MODELS[index];

    // Each model gets up to two attempts so a transient 503 can recover.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await geminiRequest(model, prompt, apiKey);

      if (response.ok) {
        const payload = await response.json().catch(() => null);
        const text = extractGeminiText(payload);
        if (!text) {
          throw new LiveLookupError('Google AI returned an empty response.');
        }
        const parsed = extractJson(text);
        if (parsed == null) {
          throw new LiveLookupError(
            'Google AI returned a response that could not be parsed.'
          );
        }
        return parsed;
      }

      lastError = new LiveLookupError(await geminiErrorMessage(response));

      if (response.status === 503 && attempt === 0) {
        // Overloaded — wait briefly and retry this model once.
        await new Promise((resolve) => setTimeout(resolve, 700));
        continue;
      }

      if (response.status === 404 || response.status === 429 || response.status === 503) {
        // Retired, rate-limited or still overloaded — try the next model.
        break;
      }

      // A hard error (bad key, bad request) will not improve on another model.
      throw lastError;
    }
  }

  // All Gemini models failed — try Groq if configured.
  const groq = await groqJson(prompt);
  if (groq != null) return groq;

  throw lastError ?? new LiveLookupError('Google AI request failed.');
}

/* -------------------------------------------------------------------------- */
/* Muscle group mapping                                                        */
/* -------------------------------------------------------------------------- */

const PRIMARY_GROUP_ORDER = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Core',
];

export function normalizePrimaryGroup(value: string): string {
  const lower = value.trim().toLowerCase();
  if (!lower) return 'Core';
  for (const group of PRIMARY_GROUP_ORDER) {
    if (lower.includes(group.toLowerCase())) return group;
  }
  const aliases: Record<string, string> = {
    pectoral: 'Chest',
    pecs: 'Chest',
    lat: 'Back',
    lats: 'Back',
    traps: 'Back',
    trapezius: 'Back',
    deltoid: 'Shoulders',
    delts: 'Shoulders',
    shoulder: 'Shoulders',
    quad: 'Legs',
    quadriceps: 'Legs',
    hamstring: 'Legs',
    glute: 'Legs',
    glutes: 'Legs',
    calf: 'Legs',
    calves: 'Legs',
    abs: 'Core',
    abdominal: 'Core',
    obliques: 'Core',
  };
  for (const [needle, group] of Object.entries(aliases)) {
    if (lower.includes(needle)) return group;
  }
  return 'Core';
}

/** Maps a live primary muscle group onto the app's native muscle buckets. */
export function muscleFromPrimaryGroup(group: string): Muscle {
  switch (group) {
    case 'Chest':
      return 'Chest';
    case 'Back':
      return 'Back';
    case 'Shoulders':
      return 'Shoulders';
    case 'Biceps':
    case 'Triceps':
      return 'Arms';
    case 'Legs':
      return 'Quads';
    case 'Core':
    default:
      return 'Core';
  }
}

/**
 * Maps one of the app's native muscle buckets back onto the seven primary
 * muscle groups shown in live results.
 */
export function primaryGroupFromMuscle(muscle: Muscle): string {
  switch (muscle) {
    case 'Chest':
      return 'Chest';
    case 'Back':
      return 'Back';
    case 'Shoulders':
      return 'Shoulders';
    case 'Arms':
      return 'Biceps';
    case 'Quads':
    case 'Hamstrings':
    case 'Glutes':
    case 'Calves':
      return 'Legs';
    case 'Core':
    case 'Cardio':
    default:
      return 'Core';
  }
}

const EQUIPMENT_HINTS: { equipment: string; keywords: string[] }[] = [
  { equipment: 'Barbell', keywords: ['barbell', 'squat rack', 'olympic bar'] },
  { equipment: 'Dumbbell', keywords: ['dumbbell', 'db press'] },
  { equipment: 'Cable', keywords: ['cable', 'pulley', 'lat bar', 'rope'] },
  { equipment: 'Machine', keywords: ['machine', 'lever', 'seated machine', 'pec deck'] },
  { equipment: 'Kettlebell', keywords: ['kettlebell', 'goblet', 'swing'] },
  { equipment: 'Band', keywords: ['band', 'resistance band', 'elastic'] },
  {
    equipment: 'Bodyweight',
    keywords: ['bodyweight', 'body weight', 'push-up', 'pushup', 'plank', 'pull-up', 'pullup', 'dip'],
  },
];

export function equipmentFromText(...texts: string[]): string {
  const haystack = texts.join(' ').toLowerCase();
  if (!haystack.trim()) return 'Bodyweight';
  for (const hint of EQUIPMENT_HINTS) {
    if (hint.keywords.some((keyword) => haystack.includes(keyword))) {
      return hint.equipment;
    }
  }
  return 'Bodyweight';
}

/* -------------------------------------------------------------------------- */
/* Food lookup                                                                */
/* -------------------------------------------------------------------------- */

function dedupeFoods(items: LiveFood[]): LiveFood[] {
  const seen = new Set<string>();
  const output: LiveFood[] = [];
  for (const item of items) {
    const key = normalizeTitle(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    output.push(item);
    if (output.length >= MAX_RESULTS) break;
  }
  return output;
}

const FOOD_PROMPT = (query: string) =>
  `Reply with ONLY a json array, no other text. Use exactly this shape:
[{"name":"Paneer Tikka","servingSize":"1 plate (200 g)","calories":330,"protein":20,"carbs":12,"fat":22,"description":"Marinated paneer and vegetables grilled in a tandoor."}]
Return 3 to 5 DISTINCT real dishes matching the search "${query}". When the search is a single dish, return 3 to 5 realistic variations of it — for example home-style vs restaurant style, or different portion sizes such as "1 katori (150 g)" vs "1 bowl (220 g)" — not duplicates. Correct any spelling mistake in the search (for example "panner tika" means "Paneer Tikka", "urad daal" means "Urad Dal", "masala dosa" stays "Masala Dosa"). Prioritise accurate Indian nutrition. For each variation give a realistic per-serving servingSize, calories, and protein, carbs and fat in grams for that serving, plus one short sentence describing it. Use numbers only for calories, protein, carbs and fat.`;

function parseFoods(payload: unknown): LiveFood[] {
  // Groq returns a JSON object wrapping the array; Gemini returns the array.
  const rows = pickArray(payload, ['dishes', 'foods', 'results', 'items', 'data']);
  return rows
    .map((row, index): LiveFood | null => {
      const record = asRecord(row);
      if (!record) return null;
      const name = str(record.name ?? record.title ?? record.dish);
      if (!name) return null;
      const calories = num(record.calories ?? record.kcal ?? record.energy);
      const protein = num(record.protein ?? record.proteinGrams ?? record.protein_grams);
      const carbs = num(
        record.carbs ?? record.carbohydrates ?? record.carbsGrams ?? record.carbs_grams
      );
      const fat = num(record.fat ?? record.fatGrams ?? record.fat_grams);
      return {
        id: `live-food-${normalizeTitle(name).replace(/\s+/g, '-')}-${index}`,
        name,
        servingSize:
          str(
            record.servingSize ??
              record.serving_size ??
              record.serving ??
              record.servingSizeDescription
          ) || '1 serving',
        calories: Math.round(calories),
        protein: Math.round(protein * 10) / 10,
        carbs: Math.round(carbs * 10) / 10,
        fat: Math.round(fat * 10) / 10,
        description: str(record.description ?? record.desc ?? record.about),
        source: 'ai',
      };
    })
    .filter((item): item is LiveFood => Boolean(item))
    .filter((item) => item.calories > 0);
}

/**
 * Looks a dish up with Google Gemini. Throws a {@link LiveLookupError} with the
 * exact failure reason when the request fails.
 */
export async function lookupFoods(query: string): Promise<LiveFood[]> {
  const term = query.trim();
  if (term.length < 2) return [];
  const payload = await geminiJson(FOOD_PROMPT(term));
  return dedupeFoods(parseFoods(payload));
}

/* -------------------------------------------------------------------------- */
/* Offline cache                                                               */
/* -------------------------------------------------------------------------- */

const FOOD_CACHE_KEY = '@fit/live/foods/v1';
const EXERCISE_CACHE_KEY = '@fit/live/exercises/v1';

interface CacheEntry<T> {
  key: string;
  value: T;
  at: number;
}

const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 14;

async function readCache<T>(storageKey: string): Promise<CacheEntry<T>[]> {
  const entries = await loadJSON<CacheEntry<T>[]>(storageKey, []);
  if (!Array.isArray(entries)) return [];
  const cutoff = Date.now() - CACHE_TTL_MS;
  return entries.filter((entry) => entry?.at && entry.at > cutoff);
}

async function writeCache<T>(
  storageKey: string,
  key: string,
  value: T
): Promise<void> {
  const entries = await readCache<T>(storageKey);
  const next = [{ key, value, at: Date.now() }, ...entries.filter((e) => e.key !== key)].slice(
    0,
    40
  );
  await saveJSON(storageKey, next);
}

/**
 * Looks a dish up with Gemini, with a local cache in front of the network so
 * repeated searches are instant. Errors from Gemini are re-thrown so the UI can
 * show them; only a genuinely cached result short-circuits the request.
 */
export async function lookupFoodsCached(query: string): Promise<LiveFood[]> {
  const term = query.trim().toLowerCase();
  if (term.length < 2) return [];

  const cached = await readCache<LiveFood[]>(FOOD_CACHE_KEY);
  const hit = cached.find((entry) => entry.key === term);
  if (hit) return hit.value;

  const found = await lookupFoods(term);
  if (found.length) await writeCache(FOOD_CACHE_KEY, term, found);
  return found;
}

/* -------------------------------------------------------------------------- */
/* Exercise lookup                                                             */
/* -------------------------------------------------------------------------- */

const EXERCISE_PROMPT = (query: string) =>
  `Reply with ONLY a json array, no other text. Use exactly this shape:
[{"name":"Incline Dumbbell Press","muscleGroup":"Chest","equipment":"Dumbbell","form":"Set the bench at 30 degrees, lower the dumbbells to chest height, then press up and slightly together."}]
Return the top 5 real gym exercises matching the search "${query}". Correct any spelling mistake (for example "incline dumbell press" means "Incline Dumbbell Press", "pec deck" means "Pec Deck Fly"). Set muscleGroup to exactly one of Chest, Back, Shoulders, Biceps, Triceps, Legs, Core. Set equipment to one of Barbell, Dumbbell, Cable, Machine, Kettlebell, Band, Bodyweight. Write form as one short sentence describing setup, key cue and range of motion.`;

function parseExercises(payload: unknown): LiveExercise[] {
  const rows = pickArray(payload, ['exercises', 'results', 'items', 'data']);
  return rows
    .map((row, index): LiveExercise | null => {
      const record = asRecord(row);
      if (!record) return null;
      const name = str(record.name ?? record.title ?? record.exercise);
      if (!name) return null;
      const group = normalizePrimaryGroup(
        str(
          record.muscleGroup ??
            record.muscle_group ??
            record.primaryGroup ??
            record.muscle ??
            record.group
        )
      );
      const form = str(
        record.form ??
          record.formTip ??
          record.form_tip ??
          record.formSummary ??
          record.tip ??
          record.description ??
          ''
      );
      const equipment =
        str(record.equipment ?? record.equipmentUsed) || equipmentFromText(name, form);
      return {
        id: `live-ex-${normalizeTitle(name).replace(/\s+/g, '-')}-${index}`,
        name,
        primaryGroup: group,
        muscle: muscleFromPrimaryGroup(group),
        equipment,
        form,
        source: 'ai',
      };
    })
    .filter((item): item is LiveExercise => Boolean(item));
}

/**
 * Looks an exercise up with Google Gemini. Throws a {@link LiveLookupError}
 * with the exact failure reason when the request fails.
 */
export async function lookupExercises(query: string): Promise<LiveExercise[]> {
  const term = query.trim();
  if (term.length < 3) return [];
  const payload = await geminiJson(EXERCISE_PROMPT(term));

  const seen = new Set<string>();
  const output: LiveExercise[] = [];
  for (const item of parseExercises(payload)) {
    const key = normalizeTitle(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    output.push(item);
    if (output.length >= MAX_RESULTS) break;
  }
  return output;
}

/**
 * Looks an exercise up with Gemini, with a local cache in front of the network.
 */
export async function lookupExercisesCached(query: string): Promise<LiveExercise[]> {
  const term = query.trim().toLowerCase();
  if (term.length < 3) return [];

  const cached = await readCache<LiveExercise[]>(EXERCISE_CACHE_KEY);
  const hit = cached.find((entry) => entry.key === term);
  if (hit) return hit.value;

  const found = await lookupExercises(term);
  if (found.length) await writeCache(EXERCISE_CACHE_KEY, term, found);
  return found;
}

/* -------------------------------------------------------------------------- */
/* Exercise tutorials                                                          */
/* -------------------------------------------------------------------------- */

export interface GeneratedTutorial {
  steps: string[];
  breathing: string;
  mistakes: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  /** A direct YouTube video id, when the model is confident one exists. */
  youtubeVideoId?: string;
}

const TUTORIAL_PROMPT = (input: {
  name: string;
  muscle: string;
  equipment?: string;
}) =>
  `Reply with ONLY a json object, no other text. Use exactly this shape:
{"steps":["Set up…","Lower…","Press…"],"breathing":"Inhale on the way down, exhale as you press.","mistakes":["Bouncing the weight.","Flaring the elbows.","Cutting the range short."],"primaryMuscles":["Chest"],"secondaryMuscles":["Front Delts","Triceps"],"youtubeVideoId":""}
Write a concise gym form tutorial for the exercise "${input.name}" (primary group: ${input.muscle}${
    input.equipment ? `, equipment: ${input.equipment}` : ''
  }). Provide 3 to 4 short setup-and-execution steps, one breathing cue, and 2 to 4 common mistakes to avoid. Use these exact muscle names where relevant: Chest, Front Delts, Side Delts, Rear Delts, Biceps, Triceps, Forearms, Abs, Obliques, Quads, Hamstrings, Glutes, Calves, Traps, Lats, Upper Back, Lower Back. Put a real, public YouTube video id for a form tutorial in youtubeVideoId only if you are certain it exists; otherwise leave it as an empty string.`;

/**
 * Asks Gemini for a structured form tutorial for an exercise that has no
 * hand-written entry. Throws a {@link LiveLookupError} when the AI is
 * unavailable or returns something unusable.
 */
export async function generateExerciseTutorial(input: {
  name: string;
  muscle: string;
  equipment?: string;
}): Promise<GeneratedTutorial> {
  const payload = await geminiJson(TUTORIAL_PROMPT(input));
  const record = asRecord(payload);
  if (!record) {
    throw new LiveLookupError('Google AI returned an unusable tutorial.');
  }

  const steps = (Array.isArray(record.steps) ? record.steps : [])
    .map((step) => str(step))
    .filter(Boolean)
    .slice(0, 4);
  const mistakes = (Array.isArray(record.mistakes) ? record.mistakes : [])
    .map((mistake) => str(mistake))
    .filter(Boolean)
    .slice(0, 4);
  const breathing = str(record.breathing);

  if (steps.length < 2) {
    throw new LiveLookupError('Google AI returned an incomplete tutorial.');
  }

  const muscleList = (value: unknown): string[] =>
    (Array.isArray(value) ? value : [])
      .map((item) => str(item))
      .filter(Boolean)
      .slice(0, 6);

  return {
    steps,
    breathing:
      breathing || 'Exhale through the hardest part of the rep, inhale on the way back.',
    mistakes:
      mistakes.length > 0
        ? mistakes
        : ['Using momentum.', 'Cutting the range short.'],
    primaryMuscles: muscleList(record.primaryMuscles),
    secondaryMuscles: muscleList(record.secondaryMuscles),
    youtubeVideoId: str(record.youtubeVideoId) || undefined,
  };
}

/* -------------------------------------------------------------------------- */
/* Recipe-assisted dish estimator                                              */
/* -------------------------------------------------------------------------- */

const RECIPE_PROMPT = (name: string, recipe: string) =>
  `Reply with ONLY a json object, no other text. Use exactly this shape:
{"name":"Nimona","servingSize":"1 bowl (180 g)","calories":310,"protein":9,"carbs":28,"fat":18,"description":"Green pea paste curry cooked with potatoes, mustard oil and spices."}
The user is logging a regional Indian dish the app could not find. Dish name: "${name}". Recipe / ingredients / preparation the user described: "${recipe}".
Estimate realistic per-serving nutrition for ONE typical Indian serving (a katori/bowl, roughly 150-200 g unless the dish is clearly a bread, sweet or drink). Return the corrected dish name, a short servingSize description, and calories, protein, carbs and fat in grams as numbers only. Keep the description to one short sentence covering the key ingredients.`;

/**
 * Asks Gemini to estimate the macros of a regional dish from the user's own
 * recipe/ingredient description. Throws a {@link LiveLookupError} when the AI
 * is unavailable or the reply is unusable.
 */
export async function estimateDishFromRecipe(input: {
  name: string;
  recipe: string;
}): Promise<LiveFood> {
  const name = input.name.trim();
  const recipe = input.recipe.trim();
  if (!name) {
    throw new LiveLookupError('Add the dish name before asking AI to estimate it.');
  }

  const payload = await geminiJson(RECIPE_PROMPT(name, recipe || name));
  const record = asRecord(payload);
  if (!record) {
    throw new LiveLookupError('Google AI returned an unusable estimate.');
  }

  const calories = num(record.calories ?? record.kcal ?? record.energy);
  if (calories <= 0) {
    throw new LiveLookupError(
      'Google AI could not estimate calories for that dish. Add the main ingredients and try again.'
    );
  }

  const resolvedName = str(record.name ?? record.dish) || name;
  return {
    id: `ai-recipe-${normalizeTitle(resolvedName).replace(/\s+/g, '-')}`,
    name: resolvedName,
    servingSize: str(record.servingSize ?? record.serving_size ?? record.serving) || '1 bowl (180 g)',
    calories: Math.round(calories),
    protein: Math.round(num(record.protein) * 10) / 10,
    carbs: Math.round(num(record.carbs) * 10) / 10,
    fat: Math.round(num(record.fat) * 10) / 10,
    description:
      str(record.description ?? record.desc) ||
      (recipe ? `Estimated from your recipe: ${recipe}` : ''),
    source: 'ai',
  };
}
