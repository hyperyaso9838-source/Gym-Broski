import { expect, test } from 'bun:test';
import {
  allLibraryTutorials,
  buildTemplateTutorial,
  getLibraryTutorial,
} from '@/data/exerciseTutorials';
import { EXERCISE_LIBRARY } from '@/lib/exercises';

test('every bundled exercise has a complete hand-written tutorial', () => {
  for (const exercise of EXERCISE_LIBRARY) {
    const tutorial = getLibraryTutorial(exercise.name);
    expect(tutorial).not.toBeNull();
    expect(tutorial?.name).toBe(exercise.name);
    expect(tutorial?.steps.length).toBeGreaterThanOrEqual(3);
    expect(tutorial?.steps.length).toBeLessThanOrEqual(4);
    expect(tutorial?.breathing.length).toBeGreaterThan(10);
    expect(tutorial?.mistakes.length).toBeGreaterThanOrEqual(2);
    expect(tutorial?.primary.length).toBeGreaterThan(0);
    expect(tutorial?.source).toBe('library');
  }
});

test('the library covers every bundled exercise exactly once', () => {
  const names = allLibraryTutorials().map((tutorial) => tutorial.name);
  expect(new Set(names).size).toBe(names.length);
  expect(names.length).toBe(EXERCISE_LIBRARY.length);
});

test('common shorthand resolves to the right library tutorial', () => {
  expect(getLibraryTutorial('RDL')?.name).toBe('Romanian Deadlift');
  expect(getLibraryTutorial('bench press')?.name).toBe('Barbell Bench Press');
  expect(getLibraryTutorial('pull up')?.name).toBe('Assisted Pull-Up');
  expect(getLibraryTutorial('ohp')?.name).toBe('Seated Dumbbell Press');
  expect(getLibraryTutorial('lateral raise')?.name).toBe('Lateral Raise');
});

test('primary and secondary muscles are attached to library tutorials', () => {
  const bench = getLibraryTutorial('Barbell Bench Press');
  expect(bench?.primary).toEqual(['Chest']);
  expect(bench?.secondary).toContain('Triceps');

  const squat = getLibraryTutorial('Back Squat');
  expect(squat?.primary).toEqual(['Quads']);
  expect(squat?.secondary).toContain('Glutes');
});

test('unknown exercises get a tailored equipment template', () => {
  const template = buildTemplateTutorial({
    name: 'Landmine Press',
    muscle: 'Chest',
    equipment: 'Barbell',
  });
  expect(template.source).toBe('template');
  expect(template.steps.length).toBeGreaterThanOrEqual(3);
  expect(template.steps.join(' ')).toContain('bar');
  expect(template.breathing.length).toBeGreaterThan(10);
  expect(template.mistakes.length).toBeGreaterThanOrEqual(2);
  expect(template.primary).toEqual(['Chest']);
});

test('every bundled tutorial ships a curated YouTube video id', async () => {
  const { resolveVideoUrl, youtubeSearchUrl } = await import('@/data/exerciseTutorials');
  for (const exercise of EXERCISE_LIBRARY) {
    const tutorial = getLibraryTutorial(exercise.name);
    expect(tutorial?.youtubeVideoId).toBeTruthy();
    const url = resolveVideoUrl(tutorial!);
    expect(url).toStartWith('https://www.youtube.com/watch?v=');
    expect(url).not.toContain('results?search_query');
  }
  // No id at all falls back to a search URL.
  expect(resolveVideoUrl({ name: 'Landmine Press' })).toBe(
    youtubeSearchUrl('Landmine Press')
  );
});
