import { Muscle } from './types';
import { loadJSON, saveJSON } from './storage';

/**
 * Live internet lookups for foods and exercises.
 *
 * Every endpoint used here is free and requires no API key:
 *  - Pollinations AI text endpoint (JSON mode)
 *  - Wikipedia opensearch + REST summary
 *  - DuckDuckGo Instant Answer API
 *
 * Nothing here ever throws: on timeout, offline or rate limit we simply return
 * an empty list and the UI falls back to the bundled local databases.
 */

const TIMEOUT_MS = 6000;
/** The generative lookup needs a little longer than the plain API lookups. */
const AI_TIMEOUT_MS = 10_000;
const MAX_RESULTS = 5;

export type LiveSource = 'ai' | 'wikipedia' | 'duckduckgo' | 'mealdb' | 'local';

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

/* -------------------------------------------------------------------------- */
/* HTTP helpers                                                               */
/* -------------------------------------------------------------------------- */

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url: string, init: RequestInit, timeoutMs = TIMEOUT_MS) {
  try {
    const response = await fetchWithTimeout(url, init, timeoutMs);
    if (!response.ok) return '';
    return await response.text();
  } catch {
    return '';
  }
}

async function fetchJson<T>(
  url: string,
  init: RequestInit,
  timeoutMs = TIMEOUT_MS
): Promise<T | null> {
  const text = await fetchText(url, init, timeoutMs);
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Robust JSON extraction (models like to wrap payloads in fences or prose)    */
/* -------------------------------------------------------------------------- */

function stripFences(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  return text.trim();
}

function extractJson(text: string): unknown {
  const cleaned = stripFences(text);
  if (!cleaned) return null;
  const attempts: string[] = [cleaned];

  const firstObject = cleaned.indexOf('{');
  const lastObject = cleaned.lastIndexOf('}');
  if (firstObject >= 0 && lastObject > firstObject) {
    attempts.push(cleaned.slice(firstObject, lastObject + 1));
  }
  const firstArray = cleaned.indexOf('[');
  const lastArray = cleaned.lastIndexOf(']');
  if (firstArray >= 0 && lastArray > firstArray) {
    attempts.push(cleaned.slice(firstArray, lastArray + 1));
  }

  for (const attempt of attempts) {
    try {
      return JSON.parse(attempt);
    } catch {
      // keep trying
    }
  }
  return null;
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
  // Some models nest one level deeper.
  for (const value of Object.values(record)) {
    const nested = asRecord(value);
    if (!nested) continue;
    for (const key of keys) {
      const inner = nested[key];
      if (Array.isArray(inner)) return inner;
    }
  }
  return [];
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = parseFloat(value.replace(/[^\d.-]/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function str(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  return '';
}

/* -------------------------------------------------------------------------- */
/* Pollinations AI                                                             */
/* -------------------------------------------------------------------------- */

const POLLINATIONS_URL = 'https://text.pollinations.ai';

/**
 * The free Pollinations tier allows roughly one reply per 45 seconds per IP.
 * When we hit that ceiling we stop calling it for a short while and rely on
 * the Wikipedia / DuckDuckGo fallbacks instead of burning mobile data.
 */
let aiCooldownUntil = 0;
const AI_COOLDOWN_MS = 50_000;

function aiIsCoolingDown(): boolean {
  return Date.now() < aiCooldownUntil;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parses the model reply. The endpoint either returns the raw JSON payload or
 * a chat-completion envelope whose `choices[0].message.content` holds it.
 */
function parseModelReply(text: string): unknown | null {
  const payload = extractJson(text);
  if (!payload) return null;

  const envelope = asRecord(payload);
  if (envelope) {
    const choices = envelope.choices;
    if (Array.isArray(choices)) {
      const message = asRecord(asRecord(choices[0])?.message);
      const content = str(message?.content);
      if (content) return extractJson(content);
    }
  }
  return payload;
}

/**
 * Asks the free Pollinations text endpoint for a strict JSON object.
 *
 * The endpoint honours `json=true`, but the model only complies when the
 * prompt includes a concrete example shape — so every prompt here does.
 * Never throws: returns null on timeout, offline or rate limit.
 */
async function pollinationsJson(prompt: string): Promise<unknown | null> {
  if (aiIsCoolingDown()) return null;

  // The chat-completions endpoint is used first: the GET variant answers 404
  // once the encoded prompt grows past roughly 500 characters.
  const payload = await pollinationsPost(prompt);
  if (payload) return payload;
  if (aiIsCoolingDown()) return null;

  const encoded = encodeURIComponent(prompt);
  const url = `${POLLINATIONS_URL}/${encoded}?model=openai&json=true&temperature=0.2&seed=${Math.floor(
    Math.random() * 90000
  ) + 1000}`;

  // NOTE: no `Accept: application/json` header here — the endpoint answers
  // 404 when that header is sent, even though it still returns plain JSON.
  const response = await fetchWithTimeout(url, {}, TIMEOUT_MS).catch(() => null);

  if (response && response.status === 402) {
    // Free tier quota reached for this IP.
    aiCooldownUntil = Date.now() + AI_COOLDOWN_MS;
    return null;
  }

  if (response && response.status === 503) {
    // Transient upstream hiccup — one short retry is worth the data.
    await sleep(1200);
    const retry = await fetchWithTimeout(url, {}, TIMEOUT_MS).catch(() => null);
    if (retry && retry.ok) {
      const retryText = await retry.text().catch(() => '');
      const retryPayload = retryText ? parseModelReply(retryText) : null;
      if (retryPayload) return retryPayload;
    }
    return null;
  }

  if (!response || !response.ok) return null;

  const text = await response.text().catch(() => '');
  if (!text) return null;

  return parseModelReply(text);
}

/** Chat-completions POST variant — no URL length limit. */
async function pollinationsPost(prompt: string): Promise<unknown | null> {
  const response = await fetchWithTimeout(
    `${POLLINATIONS_URL}/openai`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: [{ role: 'user', content: prompt }],
      }),
    },
    AI_TIMEOUT_MS
  ).catch(() => null);

  if (response && response.status === 402) {
    aiCooldownUntil = Date.now() + AI_COOLDOWN_MS;
    return null;
  }
  if (!response || !response.ok) return null;

  const text = await response.text().catch(() => '');
  if (!text) return null;
  return parseModelReply(text);
}

/* -------------------------------------------------------------------------- */
/* Wikipedia + DuckDuckGo                                                      */
/* -------------------------------------------------------------------------- */

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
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

/** Normalizes a dish or exercise title for comparison. */
export function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * How closely a candidate title matches the user's (possibly misspelled)
 * query. 0 = unrelated, 100 = exact.
 */
export function titleMatchScore(query: string, candidate: string): number {
  const q = normalizeTitle(query);
  const c = normalizeTitle(candidate);
  if (!q || !c) return 0;
  if (q === c) return 100;
  if (c.startsWith(q) || q.startsWith(c)) return 80;

  const qTokens = q.split(' ');
  const cTokens = c.split(' ');
  let tokenHits = 0;
  for (const token of qTokens) {
    if (cTokens.includes(token)) {
      tokenHits += 1;
      continue;
    }
    for (const other of cTokens) {
      const tolerance = token.length <= 4 ? 1 : 2;
      if (Math.abs(token.length - other.length) <= tolerance && editDistance(token, other) <= tolerance) {
        tokenHits += 1;
        break;
      }
    }
  }
  if (tokenHits === qTokens.length) return 70;

  const distance = editDistance(q, c);
  const threshold = Math.max(2, Math.floor(q.length / 3));
  if (distance <= threshold) return 60 - distance * 5;

  if (tokenHits > 0) return 35 + tokenHits * 5;
  return 0;
}

const FOOD_KEYWORDS = [
  'tikka', 'curry', 'dal', 'rice', 'roti', 'chapati', 'naan', 'dosa', 'idli', 'paneer',
  'chaat', 'biryani', 'kebab', 'shawarma', 'salad', 'soup', 'pizza', 'burger', 'pasta',
  'noodle', 'ramen', 'sushi', 'taco', 'bread', 'cake', 'pie', 'porridge', 'casserole',
  'stew', 'meal', 'dish', 'food', 'cuisine', 'dessert', 'pudding', 'halwa', 'laddoo',
  'samosa', 'pakora', 'paratha', 'puri', 'bhaji', 'chutney', 'yogurt', 'yoghurt', 'milk',
  'meat', 'chicken', 'mutton', 'fish', 'prawn', 'lentil', 'chickpea', 'potato', 'egg',
  'cheese', 'butter', 'oil', 'ghee', 'hummus', 'falafel', 'gyro', 'paella', 'risotto',
  'lasagna', 'omelette', 'oatmeal', 'smoothie', 'juice', 'coffee', 'latte', 'momo',
  'litti', 'chokha', 'kadhi', 'tikka', 'chana', 'rajma', 'bhatura', 'samosa', 'thali',
  'breakfast', 'lunch', 'dinner', 'snack', 'recipe', 'staple', 'appetizer', 'main course',
];

function looksLikeFood(title: string, description: string): boolean {
  const haystack = `${title} ${description}`.toLowerCase();
  return FOOD_KEYWORDS.some((keyword) => haystack.includes(keyword));
}

/**
 * Wikipedia opensearch — typo tolerant and returns relevance-ordered titles.
 */
async function wikipediaTitles(query: string): Promise<string[]> {
  const url =
    'https://en.wikipedia.org/w/api.php?action=opensearch&format=json&limit=6&search=' +
    encodeURIComponent(query);
  const payload = await fetchJson<unknown>(url, { headers: { Accept: 'application/json' } });
  if (!Array.isArray(payload)) return [];
  const titles = payload[1];
  if (!Array.isArray(titles)) return [];
  return titles.filter((title): title is string => typeof title === 'string' && title.length > 1);
}

/**
 * Wikipedia does not match multi-word food names reliably ("kadhi chawal"
 * returns nothing while "daal chawal" resolves). We retry with the
 * significant words individually and keep the best scoring titles.
 */
async function wikipediaFoodTitles(query: string): Promise<string[]> {
  const primary = await wikipediaTitles(query);
  if (primary.length) return primary;

  const words = query
    .split(/\s+/)
    .map((word) => word.replace(/[^a-z0-9]/gi, ''))
    .filter((word) => word.length > 2);
  if (!words.length) return [];

  const batches = await Promise.all(
    words.slice(0, 3).map((word) => wikipediaTitles(word).catch(() => []))
  );
  const merged: string[] = [];
  for (const batch of batches) {
    for (const title of batch) {
      if (!merged.includes(title)) merged.push(title);
    }
  }
  return merged;
}

interface WikiSummary {
  title?: string;
  description?: string;
  extract?: string;
  type?: string;
}

async function wikipediaSummary(title: string): Promise<WikiSummary | null> {
  const payload = await fetchJson<WikiSummary>(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    { headers: { Accept: 'application/json' } },
    TIMEOUT_MS
  );
  return payload && payload.type !== 'disambiguation' ? payload : null;
}

/**
 * Wikipedia descriptions that clearly identify the article as food. This
 * filters out restaurants, films, albums and other namesake pages.
 */
const WIKI_FOOD_DESCRIPTORS = [
  'dish',
  'cuisine',
  'food',
  'meal',
  'dessert',
  'drink',
  'beverage',
  'snack',
  'bread',
  'curry',
  'rice',
  'stew',
  'soup',
  'noodle',
  'pasta',
  'salad',
  'sausage',
  'chicken',
  'paneer',
  'vegetable',
  'fruit',
  'breakfast',
  'lunch',
  'dinner',
  'recipe',
  'appetizer',
  'street food',
  'pastry',
  'cake',
  'pie',
  'tart',
  'porridge',
  'kebab',
  'tikka',
  'chutney',
  'sauce',
  'chocolate',
  'cheese',
  'coffee',
  'tea',
  'juice',
  'wine',
  'beer',
];

const WIKI_NON_FOOD_DESCRIPTORS = [
  'franchise',
  'bombing',
  'film',
  'movie',
  'album',
  'song',
  'video game',
  'band',
  'novel',
  'company',
  'building',
  'village',
  'town',
  'municipality',
  'river',
  'mountain',
  'sports',
  'footballer',
  'actor',
  'singer',
  'politician',
  'bus route',
  'restaurant chain',
];

function wikiDescriptionLooksLikeFood(description: string): boolean {
  const lower = description.toLowerCase();
  if (!lower.trim()) return true;
  if (WIKI_NON_FOOD_DESCRIPTORS.some((word) => lower.includes(word))) return false;
  return WIKI_FOOD_DESCRIPTORS.some((word) => lower.includes(word));
}

interface DdgResponse {
  Abstract?: string;
  AbstractText?: string;
  Heading?: string;
  Definition?: string;
  DefinitionText?: string;
  RelatedTopics?: { Text?: string; FirstURL?: string }[];
}

async function duckduckgoInstant(query: string): Promise<DdgResponse | null> {
  const url =
    'https://api.duckduckgo.com/?format=json&no_html=1&no_redirect=1&q=' +
    encodeURIComponent(query);
  return fetchJson<DdgResponse>(url, { headers: { Accept: 'application/json' } });
}

interface MealDbResponse {
  meals?: {
    strMeal?: string;
    strArea?: string;
    strCategory?: string;
    strInstructions?: string;
  }[];
}

/**
 * TheMealDB — free, keyless recipe database. Good for Indian dishes and for
 * a short description of what the dish actually is.
 */
async function mealdbFoods(query: string): Promise<LiveFood[]> {
  const term = query.trim();
  if (term.length < 3) return [];
  const payload = await fetchJson<MealDbResponse>(
    `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(term)}`,
    { headers: { Accept: 'application/json' } }
  );
  const meals = payload?.meals ?? [];
  return meals.slice(0, 3).map((meal, index) => {
    const name = (meal.strMeal ?? '').trim();
    const instructions = (meal.strInstructions ?? '').replace(/\s+/g, ' ').trim();
    const origin = meal.strArea ? `${meal.strArea} dish` : 'dish';
    return {
      id: `mealdb-food-${normalizeTitle(name).replace(/\s+/g, '-')}-${index}`,
      name,
      servingSize: '1 serving',
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      description: instructions
        ? `${origin}. ${instructions.slice(0, 160)}`
        : `A ${origin}.`,
      source: 'mealdb',
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Muscle mapping                                                              */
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
 * muscle groups shown in live web results.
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
  `Reply with ONLY a json object, no other text. Use exactly this shape:
{"dishes":[{"name":"Paneer Tikka","servingSize":"1 plate (200 g)","calories":330,"protein":20,"carbs":12,"fat":22,"description":"Marinated paneer and vegetables grilled in a tandoor."}]}
Now fill it in with the top 5 real dishes matching the search "${query}". Correct any spelling mistake in the search (for example "panner tika" means "Paneer Tikka"). Mix Indian and global cuisines. For each dish give a realistic per-serving servingSize, calories, and protein, carbs and fat in grams, plus one short sentence describing the dish.`;

async function aiFoods(query: string): Promise<LiveFood[]> {
  const payload = await pollinationsJson(FOOD_PROMPT(query));
  const rows = pickArray(payload, ['dishes', 'foods', 'results', 'items', 'data']);
  return rows
    .map((row, index): LiveFood | null => {
      const record = asRecord(row);
      if (!record) return null;
      const name = str(record.name ?? record.title ?? record.dish);
      if (!name) return null;
      const calories = num(record.calories ?? record.kcal ?? record.energy);
      const protein = num(record.protein ?? record.proteinGrams);
      const carbs = num(record.carbs ?? record.carbohydrates ?? record.carbsGrams);
      const fat = num(record.fat ?? record.fatGrams);
      return {
        id: `live-food-${normalizeTitle(name).replace(/\s+/g, '-')}-${index}`,
        name,
        servingSize:
          str(record.servingSize ?? record.serving ?? record.servingSizeDescription) ||
          '1 serving',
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

async function wikiFoods(query: string): Promise<LiveFood[]> {
  const titles = await wikipediaFoodTitles(query);
  if (!titles.length) return [];
  const output: LiveFood[] = [];
  for (const title of titles.slice(0, 5)) {
    const summary = await wikipediaSummary(title);
    if (!summary) continue;
    if (titleMatchScore(query, title) < 55) continue;
    const description = stripHtml(summary.extract ?? '');
    if (!wikiDescriptionLooksLikeFood(summary.description ?? '')) continue;
    if (!looksLikeFood(title, description)) continue;
    output.push({
      id: `wiki-food-${normalizeTitle(title).replace(/\s+/g, '-')}`,
      name: summary.title || title,
      servingSize: '1 serving',
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      description: description.split('. ').slice(0, 2).join('. '),
      source: 'wikipedia',
    });
  }
  return output;
}

async function ddgFoods(query: string): Promise<LiveFood[]> {
  const payload = await duckduckgoInstant(query);
  if (!payload) return [];
  const abstract = stripHtml(payload.AbstractText ?? payload.Abstract ?? '');
  const heading = (payload.Heading ?? '').trim();
  const definition = stripHtml(payload.DefinitionText ?? payload.Definition ?? '');
  const name = heading || query;
  const description = abstract || definition;
  if (!description) return [];
  if (!looksLikeFood(name, description)) return [];
  return [
    {
      id: `ddg-food-${normalizeTitle(name).replace(/\s+/g, '-')}`,
      name,
      servingSize: '1 serving',
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      description: abstract || definition,
      source: 'duckduckgo',
    },
  ];
}

/**
 * Looks a dish up on the live internet. Runs the AI lookup together with the
 * Wikipedia and DuckDuckGo fallbacks in parallel and merges the results.
 * Resolves to an empty array when offline — it never rejects.
 */
export async function lookupFoods(query: string): Promise<LiveFood[]> {
  const term = query.trim();
  if (term.length < 2) return [];

  const [ai, wiki, ddg, mealdb] = await Promise.all([
    aiFoods(term).catch(() => []),
    wikiFoods(term).catch(() => []),
    ddgFoods(term).catch(() => []),
    mealdbFoods(term).catch(() => []),
  ]);

  return dedupeFoods([...ai, ...wiki, ...ddg, ...mealdb]);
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
 * Looks a dish up on the live internet, with a local cache in front of the
 * network so repeated searches are instant and survive a dropped connection.
 */
export async function lookupFoodsCached(query: string): Promise<LiveFood[]> {
  const term = query.trim().toLowerCase();
  if (term.length < 2) return [];

  const cached = await readCache<LiveFood[]>(FOOD_CACHE_KEY);
  const hit = cached.find((entry) => entry.key === term);
  if (hit) return hit.value;

  const found = await lookupFoods(term);
  if (found.length) {
    await writeCache(FOOD_CACHE_KEY, term, found);
    return found;
  }

  // The live lookup came back empty — fall back to a stale cache entry.
  const stale = cached.find((entry) => entry.key === term);
  return stale?.value ?? [];
}

/**
 * Looks an exercise up on the live internet, with a local cache in front of
 * the network.
 */
export async function lookupExercisesCached(query: string): Promise<LiveExercise[]> {
  const term = query.trim().toLowerCase();
  if (term.length < 3) return [];

  const cached = await readCache<LiveExercise[]>(EXERCISE_CACHE_KEY);
  const hit = cached.find((entry) => entry.key === term);
  if (hit) return hit.value;

  const found = await lookupExercises(term);
  if (found.length) {
    await writeCache(EXERCISE_CACHE_KEY, term, found);
    return found;
  }

  const stale = cached.find((entry) => entry.key === term);
  return stale?.value ?? [];
}

/* -------------------------------------------------------------------------- */
/* Exercise lookup                                                             */
/* -------------------------------------------------------------------------- */

const EXERCISE_PROMPT = (query: string) =>
  `Reply with ONLY a json object, no other text. Use exactly this shape:
{"exercises":[{"name":"Incline Dumbbell Press","primaryGroup":"Chest","equipment":"Dumbbell","form":"Set the bench at 30 degrees, lower the dumbbells to chest height, then press up and slightly together."}]}
Now fill it in with the top 5 real gym exercises matching the search "${query}". Correct any spelling mistake (for example "incline dumbell press" means "Incline Dumbbell Press", "pec deck" means "Pec Deck Fly"). For each exercise set primaryGroup to exactly one of Chest, Back, Shoulders, Biceps, Triceps, Legs, Core. Set equipment to one of Barbell, Dumbbell, Cable, Machine, Kettlebell, Band, Bodyweight. Write form as one short sentence describing setup, key cue and range of motion.`;

async function aiExercises(query: string): Promise<LiveExercise[]> {
  const payload = await pollinationsJson(EXERCISE_PROMPT(query));
  const rows = pickArray(payload, ['exercises', 'results', 'items', 'data']);
  return rows
    .map((row, index): LiveExercise | null => {
      const record = asRecord(row);
      if (!record) return null;
      const name = str(record.name ?? record.title ?? record.exercise);
      if (!name) return null;
      const group = normalizePrimaryGroup(
        str(record.primaryGroup ?? record.muscle ?? record.muscleGroup ?? record.group)
      );
      const form = str(record.form ?? record.formSummary ?? record.description ?? '');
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

const EXERCISE_KEYWORDS = [
  'press', 'fly', 'row', 'curl', 'extension', 'squat', 'lunge', 'raise', 'deadlift',
  'pull', 'dip', 'exercise', 'workout', 'thrust', 'bridge', 'plank', 'stretch', 'shrug',
  'punch', 'kick', 'swing', 'twist', 'crunch', 'sit-up', 'burpee', 'mountain climber',
  'bench', 'gym', 'strength training', 'resistance training',
];

async function wikiExercises(query: string): Promise<LiveExercise[]> {
  const titles = await wikipediaTitles(query);
  if (!titles.length) return [];
  const output: LiveExercise[] = [];
  for (const title of titles.slice(0, 4)) {
    const summary = await wikipediaSummary(title);
    if (!summary) continue;
    const description = stripHtml(summary.extract ?? '');
    const haystack = `${title} ${description}`.toLowerCase();
    if (!EXERCISE_KEYWORDS.some((keyword) => haystack.includes(keyword))) continue;
    const group = normalizePrimaryGroup(haystack);
    output.push({
      id: `wiki-ex-${normalizeTitle(title).replace(/\s+/g, '-')}`,
      name: summary.title || title,
      primaryGroup: group,
      muscle: muscleFromPrimaryGroup(group),
      equipment: equipmentFromText(title, description),
      form: description.split('. ')[0] ?? description,
      source: 'wikipedia',
    });
  }
  return output;
}

/**
 * Looks an exercise up on the live internet. Never rejects — an empty array
 * means the app should fall back to the local library.
 */
export async function lookupExercises(query: string): Promise<LiveExercise[]> {
  const term = query.trim();
  if (term.length < 3) return [];

  const [ai, wiki] = await Promise.all([
    aiExercises(term).catch(() => []),
    wikiExercises(term).catch(() => []),
  ]);

  const seen = new Set<string>();
  const output: LiveExercise[] = [];
  for (const item of [...ai, ...wiki]) {
    const key = normalizeTitle(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    output.push(item);
    if (output.length >= MAX_RESULTS) break;
  }
  return output;
}
