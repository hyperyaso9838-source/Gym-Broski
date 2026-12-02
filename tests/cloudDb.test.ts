import { expect, mock, test } from 'bun:test';

const store = new Map<string, string>();
mock.module('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: async (k: string) => {
      store.delete(k);
    },
  },
}));

// A server that answers every request with PostgREST's "missing table" error.
const server = Bun.serve({
  port: 0,
  fetch() {
    return new Response(
      JSON.stringify({ code: 'PGRST205', message: 'Could not find the table' }),
      { status: 404, headers: { 'Content-Type': 'application/json' } }
    );
  },
});
process.env.EXPO_PUBLIC_SUPABASE_URL = server.url.toString();

const { searchSharedDishes, upsertSharedDish, isCloudAvailable } = await import(
  '@/lib/cloudDb'
);

test('a missing shared table degrades silently', async () => {
  expect(await searchSharedDishes('paneer')).toEqual([]);
  expect(await upsertSharedDish({ name: 'Paneer Tikka', calories: 320 })).toBe(false);
  // The circuit breaker trips so the app stops hammering an unprovisioned API.
  expect(isCloudAvailable()).toBe(false);
  server.stop(true);
});
