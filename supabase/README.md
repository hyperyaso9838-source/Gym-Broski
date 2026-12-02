# Shared crowd-sourced database

The app keeps every dish and exercise it discovers in two places:

1. **On the device** (`lib/localShared.ts`) — an AsyncStorage store, so search is
   instant and works fully offline.
2. **In the shared cloud** (`lib/cloudDb.ts`) — the Supabase `shared_dishes` and
   `shared_exercises` tables, so a discovery made by one user shows up for
   everybody else immediately.

A third tier — the live internet lookup (Pollinations AI, Wikipedia,
TheMealDB) — only runs when the first two tiers together return fewer than
three matches.

## One-time setup

The tables have to be created once in your Supabase project:

1. Open the [Supabase dashboard](https://supabase.com/dashboard) and pick the
   project `vvvebelwkxkyvrdzooxc`.
2. Go to **SQL Editor → New query**.
3. Paste the whole contents of [`schema.sql`](./schema.sql).
4. Press **Run**.

The script is idempotent — running it twice is safe.

## What the schema creates

| Table             | Columns                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------- |
| `shared_dishes`   | `id`, `name`, `normalized_name`, `serving_size`, `calories`, `protein`, `carbs`, `fat`, `description`, `created_at` |
| `shared_exercises`| `id`, `name`, `normalized_name`, `muscle_group`, `equipment`, `description`, `created_at`       |

- `normalized_name` is the lower-cased, punctuation-free form of the name and
  carries a unique index, which makes every share an idempotent upsert — the
  same dish is never stored twice.
- Row level security is enabled with permissive `select` / `insert` / `update`
  policies for the `anon` and `authenticated` roles, so the publishable key
  shipped in the app can read and write the catalogue.

## Configuration

The client reads its configuration from the environment, falling back to the
project defaults baked into `lib/cloudDb.ts`:

```
EXPO_PUBLIC_SUPABASE_URL=https://vvvebelwkxkyvrdzooxc.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_1JFOm0IC8Ly8pBnAqayXOw_lwEb2EF_
```

Both are already set in the local `.env`. The publishable key is safe to ship
in the client bundle — it can only read and write the two tables above.

## Until the tables exist

The client never surfaces an error. If the tables are missing (PostgREST
answers `PGRST205`), the cloud tier returns nothing and a circuit breaker
stops further calls, so the app falls back to the on-device store and the live
lookup with no visible breakage.

## Trying it locally

`tests/tieredSearch.test.ts` and `tests/cloudDb.test.ts` run the whole tiered
stack against a small in-process PostgREST mock:

```
bun test tests/
```
