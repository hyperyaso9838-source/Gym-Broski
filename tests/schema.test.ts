import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeSharedName } from '@/lib/cloudDb';

/**
 * The client and the SQL schema have to agree on every column, otherwise a
 * share silently fails. This keeps them honest without needing a database.
 */
const schema = readFileSync(join(import.meta.dir, '..', 'supabase', 'schema.sql'), 'utf8');

function columnsOf(table: string): string[] {
  const block = schema.match(
    new RegExp(`create table if not exists public\\.${table}\\s*\\(([\\s\\S]*?)\\n\\);`)
  );
  if (!block) return [];
  return [...block[1].matchAll(/^\s{2}(\w+)\s+/gm)].map((m) => m[1]);
}

test('the dish table has every column the client writes', () => {
  expect(columnsOf('shared_dishes')).toEqual([
    'id',
    'name',
    'normalized_name',
    'serving_size',
    'calories',
    'protein',
    'carbs',
    'fat',
    'description',
    'created_at',
  ]);
});

test('the exercise table has every column the client writes', () => {
  expect(columnsOf('shared_exercises')).toEqual([
    'id',
    'name',
    'normalized_name',
    'muscle_group',
    'equipment',
    'description',
    'created_at',
  ]);
});

test('normalized_name is unique in both tables', () => {
  expect(schema).toContain(
    'create unique index if not exists shared_dishes_normalized_name_key'
  );
  expect(schema).toContain(
    'create unique index if not exists shared_exercises_normalized_name_key'
  );
});

test('row level security is on with anon read and write policies', () => {
  expect(schema).toContain('enable row level security');
  for (const table of ['shared_dishes', 'shared_exercises']) {
    expect(schema).toContain(`"${table}_select"`);
    expect(schema).toContain(`"${table}_insert"`);
    expect(schema).toContain(`"${table}_update"`);
  }
  expect(schema).toContain('to anon, authenticated');
});

test('the user_profiles table stores the full state blob per user', () => {
  expect(columnsOf('user_profiles')).toEqual([
    'user_id',
    'email',
    'profile_data',
    'updated_at',
  ]);
});

test('user_profiles grants and owner-scoped policies are provisioned', () => {
  expect(schema).toContain('grant usage on schema public to authenticated');
  expect(schema).toContain(
    'grant select, insert, update on public.user_profiles to authenticated'
  );
  for (const policy of ['select', 'insert', 'update']) {
    expect(schema).toContain(`"user_profiles_${policy}"`);
  }
  expect(schema).toContain('auth.uid() = user_id');
});

test('normalisation matches what the database expects', () => {
  expect(normalizeSharedName('Paneer  Tikka!')).toBe('paneer tikka');
  expect(normalizeSharedName('Litti Chokha')).toBe('litti chokha');
  expect(normalizeSharedName('  ')).toBe('');
});
