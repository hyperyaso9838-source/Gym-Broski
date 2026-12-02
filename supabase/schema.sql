-- ---------------------------------------------------------------------------
-- FORGE — shared crowd-sourced database (Supabase / PostgREST)
--
-- Run this once in the Supabase SQL Editor
--   Dashboard → your project → SQL Editor → New query → paste → Run
--
-- The app talks to these tables over PostgREST with the publishable (anon)
-- key only, so the policies below grant read + upsert to anonymous callers.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- shared_dishes
-- ---------------------------------------------------------------------------
create table if not exists public.shared_dishes (
  id              bigint generated always as identity primary key,
  name            text        not null,
  normalized_name text        not null,
  serving_size    text        not null default '1 serving',
  calories        numeric     not null default 0,
  protein         numeric     not null default 0,
  carbs           numeric     not null default 0,
  fat             numeric     not null default 0,
  description     text        not null default '',
  created_at      timestamptz not null default now()
);

create unique index if not exists shared_dishes_normalized_name_key
  on public.shared_dishes (normalized_name);

create index if not exists shared_dishes_created_at_idx
  on public.shared_dishes (created_at desc);

-- ---------------------------------------------------------------------------
-- shared_exercises
-- ---------------------------------------------------------------------------
create table if not exists public.shared_exercises (
  id              bigint generated always as identity primary key,
  name            text        not null,
  normalized_name text        not null,
  muscle_group    text        not null default 'Core',
  equipment       text        not null default 'Bodyweight',
  description     text        not null default '',
  created_at      timestamptz not null default now()
);

create unique index if not exists shared_exercises_normalized_name_key
  on public.shared_exercises (normalized_name);

create index if not exists shared_exercises_created_at_idx
  on public.shared_exercises (created_at desc);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.shared_dishes     enable row level security;
alter table public.shared_exercises enable row level security;

drop policy if exists "shared_dishes_select" on public.shared_dishes;
drop policy if exists "shared_dishes_insert" on public.shared_dishes;
drop policy if exists "shared_dishes_update" on public.shared_dishes;

drop policy if exists "shared_exercises_select" on public.shared_exercises;
drop policy if exists "shared_exercises_insert" on public.shared_exercises;
drop policy if exists "shared_exercises_update" on public.shared_exercises;

create policy "shared_dishes_select"
  on public.shared_dishes for select
  to anon, authenticated
  using (true);

create policy "shared_dishes_insert"
  on public.shared_dishes for insert
  to anon, authenticated
  with check (true);

create policy "shared_dishes_update"
  on public.shared_dishes for update
  to anon, authenticated
  using (true)
  with check (true);

create policy "shared_exercises_select"
  on public.shared_exercises for select
  to anon, authenticated
  using (true);

create policy "shared_exercises_insert"
  on public.shared_exercises for insert
  to anon, authenticated
  with check (true);

create policy "shared_exercises_update"
  on public.shared_exercises for update
  to anon, authenticated
  using (true)
  with check (true);
