import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { UserData } from '@/lib/types';

/**
 * Exercises the per-user cloud sync against a tiny in-memory PostgREST stand-in
 * so the `user_profiles` upsert/fetch contract is verified without a real
 * Supabase project.
 */

interface Row {
  user_id: string;
  email: string;
  profile_data: UserData;
  updated_at: string;
}

const rows = new Map<string, Row>();
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname !== '/rest/v1/user_profiles') {
        return new Response('not found', { status: 404 });
      }
      const auth = req.headers.get('authorization') || '';
      if (auth === 'Bearer expired') {
        return new Response(JSON.stringify({ message: 'JWT expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (req.method === 'POST') {
        const body = (await req.json()) as Row;
        rows.set(body.user_id, { ...body });
        return new Response(null, { status: 201 });
      }

      if (req.method === 'GET') {
        const filter = url.searchParams.get('user_id') || '';
        const id = filter.replace(/^eq\./, '');
        const row = rows.get(id);
        const payload = row ? [{ profile_data: row.profile_data }] : [];
        return new Response(JSON.stringify(payload), {
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('method not allowed', { status: 405 });
    },
  });
  process.env.EXPO_PUBLIC_SUPABASE_URL = server.url.toString();
});

afterAll(() => server.stop(true));

const { saveUserState, fetchUserState } = await import('@/lib/userCloud');

const sample = {
  profile: { name: 'Ravi' },
  foodLogs: [],
  sessions: [],
} as unknown as UserData;

test('a full state round-trips through the cloud', async () => {
  expect(await saveUserState('user-1', 'ravi@example.com', sample, 'token')).toBe('ok');
  const result = await fetchUserState('user-1', 'token');
  expect(result.unauthorized).toBe(false);
  expect(result.data?.profile as unknown).toEqual({ name: 'Ravi' });
});

test('a brand-new account has no saved row', async () => {
  const result = await fetchUserState('missing-user', 'token');
  expect(result).toEqual({ data: null, unauthorized: false });
});

test('an expired token reports unauthorized so the caller can refresh', async () => {
  expect(await saveUserState('user-2', 'x@example.com', sample, 'expired')).toBe(
    'unauthorized'
  );
  expect(await fetchUserState('user-2', 'expired')).toEqual({
    data: null,
    unauthorized: true,
  });
});

test('missing credentials never hit the network', async () => {
  expect(await saveUserState('user-3', 'x@example.com', sample, undefined)).toBe(
    'unauthorized'
  );
  expect(await fetchUserState('user-3', undefined)).toEqual({
    data: null,
    unauthorized: true,
  });
});
