/**
 * Checks the real Supabase project end-to-end.
 *
 *   bun run scripts/checkSupabase.ts
 *
 * Before the shared tables are provisioned this reports "no tables yet" and
 * exits cleanly — the app degrades silently in that state.
 */

import { isCloudAvailable, searchSharedDishes, searchSharedExercises } from '../lib/cloudDb';

const dish = await searchSharedDishes('paneer tikka');
const exercise = await searchSharedExercises('landmine press');

console.log('cloud available :', isCloudAvailable());
console.log('dishes          :', dish.length, dish.map((d) => d.name));
console.log('exercises       :', exercise.length, exercise.map((e) => e.name));

if (!isCloudAvailable()) {
  console.log(
    '\nThe shared tables are not provisioned yet — run supabase/schema.sql in the Supabase SQL editor.'
  );
}
