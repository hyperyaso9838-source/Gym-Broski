/**
 * Muscle intensity engine.
 *
 * Maps every exercise (bundled, custom or AI-discovered) onto a fine-grained
 * set of anatomical muscle regions, then turns a completed workout's sets and
 * volume into a per-muscle training-intensity score for the heatmap.
 *
 * Everything here is pure (no React Native imports) so it can be unit tested.
 */

import { ExerciseLog, Muscle } from './types';
import { dumbbellMultiplier } from './workout';

/** The 17 anatomical regions drawn on the front/back heatmap. */
export type MuscleRegion =
  | 'Chest'
  | 'Front Delts'
  | 'Side Delts'
  | 'Rear Delts'
  | 'Biceps'
  | 'Triceps'
  | 'Forearms'
  | 'Abs'
  | 'Obliques'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Traps'
  | 'Lats'
  | 'Upper Back'
  | 'Lower Back';

export type IntensityLevel = 'untrained' | 'light' | 'intermediate' | 'high';

export const MUSCLE_REGIONS: MuscleRegion[] = [
  'Chest',
  'Front Delts',
  'Side Delts',
  'Rear Delts',
  'Biceps',
  'Triceps',
  'Forearms',
  'Abs',
  'Obliques',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Traps',
  'Lats',
  'Upper Back',
  'Lower Back',
];

export const INTENSITY_COLORS: Record<IntensityLevel, string> = {
  untrained: '#262C36',
  light: '#FACC15',
  intermediate: '#FF6B00',
  high: '#EF4444',
};

export const INTENSITY_LABELS: Record<IntensityLevel, string> = {
  untrained: 'Untrained',
  light: 'Light',
  intermediate: 'Intermediate',
  high: 'High',
};

/** A muscle region only lights up above this many effective sets. */
const HEAVY_VOLUME = 6000;
const VOLUME_BONUS_CAP = 2;
const VOLUME_BONUS_PER_KG = 4000;

export interface MuscleTargets {
  primary: MuscleRegion[];
  secondary: MuscleRegion[];
}

export interface MuscleIntensity {
  region: MuscleRegion;
  /** Effective working sets, with primary = 1× and secondary = 0.5×. */
  sets: number;
  /** Effective volume in kg, weighted the same way as sets. */
  volume: number;
  /** Sets plus a capped volume bonus — drives the colour thresholds. */
  score: number;
  level: IntensityLevel;
}

export type MuscleIntensityMap = Record<MuscleRegion, MuscleIntensity>;

interface Rule {
  test: RegExp;
  primary: MuscleRegion[];
  secondary?: MuscleRegion[];
}

/**
 * Keyword rules, ordered most-specific first. Each rule is matched against the
 * lower-cased exercise name; the first hit wins.
 */
const RULES: Rule[] = [
  { test: /rear delt|reverse fly|reverse pec|face pull/, primary: ['Rear Delts'], secondary: ['Traps', 'Upper Back'] },
  { test: /shrug|upright row/, primary: ['Traps'], secondary: ['Rear Delts', 'Upper Back'] },
  { test: /rowing machine|rower|erg\b/, primary: ['Upper Back', 'Lats'], secondary: ['Quads', 'Biceps', 'Abs'] },
  { test: /lat pulldown|pulldown.*lat|pull[- ]?up|pullup|chin[- ]?up/, primary: ['Lats'], secondary: ['Biceps', 'Upper Back'] },
  { test: /straight[- ]?arm/, primary: ['Lats'], secondary: ['Triceps', 'Abs'] },
  { test: /\brow\b/, primary: ['Upper Back'], secondary: ['Lats', 'Biceps'] },
  { test: /lateral raise|side raise|lateral delt/, primary: ['Side Delts'], secondary: ['Traps'] },
  { test: /front raise|shoulder press|overhead press|military press|arnold press|\bohp\b/, primary: ['Front Delts'], secondary: ['Side Delts', 'Triceps'] },
  { test: /bench press|chest press|pec deck|push[- ]?up|pushup|\bdip\b|chest fly|dumbbell fly|cable fly|flye/, primary: ['Chest'], secondary: ['Front Delts', 'Triceps'] },
  { test: /pullover/, primary: ['Lats'], secondary: ['Chest', 'Triceps'] },
  { test: /pallof|woodchop|wood chop|russian twist|side bend|rotation/, primary: ['Obliques'], secondary: ['Abs'] },
  { test: /crunch|sit[- ]?up|plank|dead bug|knee raise|leg raise|hollow|ab wheel|ab rollout/, primary: ['Abs'], secondary: ['Obliques'] },
  { test: /romanian|\brdl\b/, primary: ['Hamstrings'], secondary: ['Glutes', 'Lower Back'] },
  { test: /good morning/, primary: ['Hamstrings'], secondary: ['Lower Back', 'Glutes'] },
  { test: /back extension|hyperextension/, primary: ['Lower Back'], secondary: ['Glutes', 'Hamstrings'] },
  { test: /deadlift/, primary: ['Hamstrings', 'Glutes'], secondary: ['Lower Back', 'Traps'] },
  { test: /hip thrust|glute bridge|kickback|abduction|glute/, primary: ['Glutes'], secondary: ['Hamstrings'] },
  { test: /calf/, primary: ['Calves'], secondary: ['Hamstrings'] },
  { test: /leg extension/, primary: ['Quads'] },
  { test: /leg curl|hamstring curl|nordic/, primary: ['Hamstrings'], secondary: ['Calves'] },
  { test: /squat|lunge|leg press|step[- ]?up|split squat/, primary: ['Quads'], secondary: ['Glutes', 'Hamstrings', 'Abs'] },
  { test: /triceps|pushdown|skull|overhead extension|close[- ]?grip/, primary: ['Triceps'], secondary: ['Forearms'] },
  { test: /\bcurl\b/, primary: ['Biceps'], secondary: ['Forearms'] },
  { test: /wrist|grip|farmer|forearm/, primary: ['Forearms'], secondary: ['Biceps'] },
  { test: /jump rope|skipping|skip rope/, primary: ['Calves'], secondary: ['Quads', 'Forearms'] },
  { test: /treadmill|\bwalk|\brun|jog|sprint|incline walk/, primary: ['Quads', 'Calves'], secondary: ['Hamstrings', 'Glutes'] },
  { test: /bike|cycle|elliptical|stair/, primary: ['Quads'], secondary: ['Calves', 'Hamstrings'] },
  { test: /\bpress\b/, primary: ['Chest'], secondary: ['Front Delts', 'Triceps'] },
  { test: /\braise\b/, primary: ['Side Delts'], secondary: ['Traps'] },
];

/** Fallback targets when only the coarse app muscle group is known. */
const GROUP_FALLBACK: Record<Muscle, MuscleTargets> = {
  Chest: { primary: ['Chest'], secondary: ['Front Delts', 'Triceps'] },
  Back: { primary: ['Lats', 'Upper Back'], secondary: ['Biceps'] },
  Shoulders: { primary: ['Side Delts'], secondary: ['Front Delts', 'Traps'] },
  Arms: { primary: ['Biceps'], secondary: ['Triceps', 'Forearms'] },
  Core: { primary: ['Abs'], secondary: ['Obliques'] },
  Quads: { primary: ['Quads'], secondary: ['Glutes'] },
  Hamstrings: { primary: ['Hamstrings'], secondary: ['Glutes'] },
  Glutes: { primary: ['Glutes'], secondary: ['Hamstrings'] },
  Calves: { primary: ['Calves'], secondary: [] },
  Cardio: { primary: ['Quads', 'Calves'], secondary: ['Hamstrings'] },
};

/** Resolves free-text muscle names (from AI) onto heatmap regions. */
export function regionFromLabel(value: string): MuscleRegion | null {
  const lower = value.trim().toLowerCase();
  if (!lower) return null;
  const checks: [RegExp, MuscleRegion][] = [
    [/rear delt|posterior delt/, 'Rear Delts'],
    [/front delt|anterior delt/, 'Front Delts'],
    [/side delt|lateral delt|\bdelts?\b|deltoid/, 'Side Delts'],
    [/upper back|mid[- ]?back|rhomboid|midback/, 'Upper Back'],
    [/lower back|erector|lumbar/, 'Lower Back'],
    [/lat\b|lats|latissimus/, 'Lats'],
    [/trap|trapezius/, 'Traps'],
    [/forearm|grip|wrist/, 'Forearms'],
    [/tricep/, 'Triceps'],
    [/bicep/, 'Biceps'],
    [/oblique/, 'Obliques'],
    [/\babs?\b|abdom|core/, 'Abs'],
    [/chest|pec/, 'Chest'],
    [/hamstring/, 'Hamstrings'],
    [/glute/, 'Glutes'],
    [/quad/, 'Quads'],
    [/calf|calves/, 'Calves'],
  ];
  for (const [pattern, region] of checks) {
    if (pattern.test(lower)) return region;
  }
  return null;
}

/**
 * Maps an exercise to its primary and secondary muscle regions using keyword
 * matching on the name, falling back to the coarse muscle group.
 */
export function muscleTargetsFor(name: string, muscle: Muscle): MuscleTargets {
  const lower = name.trim().toLowerCase();
  for (const rule of RULES) {
    if (rule.test.test(lower)) {
      const secondary = (rule.secondary ?? []).filter(
        (region) => !rule.primary.includes(region)
      );
      return { primary: rule.primary, secondary };
    }
  }
  return GROUP_FALLBACK[muscle] ?? { primary: ['Abs'], secondary: [] };
}

function levelFor(sets: number, volume: number): IntensityLevel {
  if (sets <= 0 && volume <= 0) return 'untrained';
  if (sets >= 6 || volume >= HEAVY_VOLUME) return 'high';
  if (sets >= 3) return 'intermediate';
  return 'light';
}

function emptyMap(): MuscleIntensityMap {
  const map = {} as MuscleIntensityMap;
  for (const region of MUSCLE_REGIONS) {
    map[region] = { region, sets: 0, volume: 0, score: 0, level: 'untrained' };
  }
  return map;
}

/**
 * Counts the sets that actually count as working sets: completed sets when the
 * user ticked any, otherwise every set with reps or weight entered.
 */
function effectiveSets(exercise: ExerciseLog) {
  const completed = exercise.sets.filter((set) => set.completed);
  if (completed.length > 0) return completed;
  return exercise.sets.filter((set) => set.reps > 0 || set.weight > 0);
}

/**
 * Builds the per-muscle intensity map for a finished workout.
 */
export function computeMuscleIntensity(exercises: ExerciseLog[]): MuscleIntensityMap {
  const map = emptyMap();

  for (const exercise of exercises) {
    const sets = effectiveSets(exercise);
    if (sets.length === 0) continue;
    const targets = muscleTargetsFor(exercise.name, exercise.muscle);
    const multiplier = dumbbellMultiplier(exercise.name);
    const volume = sets.reduce(
      (sum, set) => sum + set.reps * set.weight * multiplier,
      0
    );

    for (const region of targets.primary) {
      map[region].sets += sets.length;
      map[region].volume += volume;
    }
    for (const region of targets.secondary) {
      map[region].sets += sets.length * 0.5;
      map[region].volume += volume * 0.5;
    }
  }

  for (const region of MUSCLE_REGIONS) {
    const entry = map[region];
    entry.sets = Math.round(entry.sets * 10) / 10;
    entry.volume = Math.round(entry.volume);
    entry.score =
      Math.round(
        (entry.sets + Math.min(VOLUME_BONUS_CAP, entry.volume / VOLUME_BONUS_PER_KG)) *
          10
      ) / 10;
    entry.level = levelFor(entry.sets, entry.volume);
  }

  return map;
}

/** Regions that received any training, hottest first. */
export function trainedRegions(map: MuscleIntensityMap): MuscleIntensity[] {
  const order: IntensityLevel[] = ['high', 'intermediate', 'light', 'untrained'];
  return MUSCLE_REGIONS.map((region) => map[region])
    .filter((entry) => entry.sets > 0)
    .sort(
      (a, b) =>
        order.indexOf(a.level) - order.indexOf(b.level) ||
        b.sets - a.sets ||
        b.volume - a.volume
    );
}

/**
 * Builds a preview intensity map from explicit primary/secondary regions, used
 * by the tutorial modal's mini muscle preview.
 */
export function previewIntensity(
  primary: MuscleRegion[],
  secondary: MuscleRegion[]
): MuscleIntensityMap {
  const map = emptyMap();
  for (const region of primary) {
    map[region] = {
      region,
      sets: 4,
      volume: 4000,
      score: 5,
      level: 'intermediate',
    };
  }
  for (const region of secondary) {
    if (primary.includes(region)) continue;
    map[region] = { region, sets: 1.5, volume: 1200, score: 1.8, level: 'light' };
  }
  return map;
}
