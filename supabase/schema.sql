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

-- ---------------------------------------------------------------------------
-- user_profiles — per-user cloud sync of the full app state
--
-- One row per Supabase auth user. `profile_data` holds the entire UserData
-- object (profile, plan, food logs, workout history, favourites…) as JSON so a
-- fresh install can restore everything in a single fetch.
--
-- Rows are protected by RLS: a user can only read and write their own row,
-- matched against the JWT via auth.uid() = user_id.
-- ---------------------------------------------------------------------------
create table if not exists public.user_profiles (
  user_id      uuid        primary key references auth.users (id) on delete cascade,
  email        text        not null default '',
  profile_data jsonb       not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);

-- Grants: RLS controls *which rows*, GRANTs control *table access*.
-- Tables created from the SQL editor are owned by `postgres` and do not
-- automatically grant the API roles, so this is required for the app to sync.
grant usage on schema public to authenticated;
grant select, insert, update on public.user_profiles to authenticated;

alter table public.user_profiles enable row level security;

drop policy if exists "user_profiles_select" on public.user_profiles;
drop policy if exists "user_profiles_insert" on public.user_profiles;
drop policy if exists "user_profiles_update" on public.user_profiles;

create policy "user_profiles_select"
  on public.user_profiles for select
  to authenticated
  using (auth.uid() = user_id);

create policy "user_profiles_insert"
  on public.user_profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user_profiles_update"
  on public.user_profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
