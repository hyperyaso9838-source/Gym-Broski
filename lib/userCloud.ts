/**
 * Cloud sync of a user's full app state to the `user_profiles` table.
 *
 * The whole `UserData` object (profile, plan, food logs, workout history,
 * favourites…) is stored as one JSON blob keyed by the Supabase user id, so a
 * fresh install can restore everything in a single fetch.
 *
 * Table shape (see supabase/schema.sql):
 *   user_profiles (user_id uuid primary key, email text, profile_data jsonb,
 *                  updated_at timestamptz)
 *
 * Writes are authenticated with the user's Supabase access token, and the RLS
 * policies restrict every row to its owner (`auth.uid() = user_id`).
 */

import { supabaseAnonKey, supabaseUrl } from './cloudDb';
import { UserData } from './types';

const SYNC_TIMEOUT_MS = 10_000;

export type SyncStatus = 'ok' | 'unauthorized' | 'error';

function headers(accessToken?: string, prefer?: string): Record<string, string> {
  const base: Record<string, string> = {
    apikey: supabaseAnonKey(),
    Authorization: `Bearer ${accessToken || supabaseAnonKey()}`,
    'Content-Type': 'application/json',
  };
  if (prefer) base.Prefer = prefer;
  return base;
}

async function request(
  path: string,
  init: RequestInit,
  accessToken?: string
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);
  try {
    return await fetch(`${supabaseUrl()}${path}`, {
      ...init,
      headers: headers(accessToken, (init.headers as Record<string, string> | undefined)?.Prefer),
      signal: controller.signal,
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Upserts the full state JSON for a user. Returns `unauthorized` when the
 * access token has expired so the caller can refresh and retry.
 */
export async function saveUserState(
  userId: string,
  email: string,
  data: UserData,
  accessToken?: string
): Promise<SyncStatus> {
  if (!userId || !accessToken) return 'unauthorized';

  const response = await request(
    '/rest/v1/user_profiles?on_conflict=user_id',
    {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        user_id: userId,
        email,
        profile_data: data,
        updated_at: new Date().toISOString(),
      }),
    },
    accessToken
  );

  if (!response) return 'error';
  if (response.status === 401 || response.status === 403) return 'unauthorized';
  return response.ok ? 'ok' : 'error';
}

/**
 * Fetches the saved state JSON for a user. Returns null when there is no row
 * (a brand-new account) or the request failed.
 */
export async function fetchUserState(
  userId: string,
  accessToken?: string
): Promise<{ data: UserData | null; unauthorized: boolean }> {
  if (!userId || !accessToken) return { data: null, unauthorized: true };

  const response = await request(
    `/rest/v1/user_profiles?user_id=eq.${encodeURIComponent(
      userId
    )}&select=profile_data&limit=1`,
    { method: 'GET' },
    accessToken
  );

  if (!response) return { data: null, unauthorized: false };
  if (response.status === 401 || response.status === 403)
    return { data: null, unauthorized: true };
  if (!response.ok) return { data: null, unauthorized: false };

  const payload = await response.json().catch(() => null);
  if (!Array.isArray(payload) || payload.length === 0)
    return { data: null, unauthorized: false };

  const row = payload[0] as { profile_data?: UserData };
  return { data: row.profile_data ?? null, unauthorized: false };
}
