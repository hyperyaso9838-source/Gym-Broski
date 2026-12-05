/**
 * Launch-time authentication gate.
 *
 * Mirrors the `supabase.auth.getSession()` / `supabase.auth.onAuthStateChange()`
 * API without the `@supabase/supabase-js` dependency, reusing the raw GoTrue
 * helpers in `lib/supabaseAuth.ts`.
 *
 * On startup `getSession()` validates the stored access token against Supabase,
 * transparently renews it with the refresh token when expired, and only clears
 * the session when Supabase definitively rejects it. A transient network error
 * keeps the stored session so the app still works offline.
 */

import { loadSession, saveSession } from './storage';
import { supabaseRefresh, supabaseValidateToken } from './supabaseAuth';
import { SessionUser } from './types';

type AuthListener = (session: SessionUser | null) => void;

const listeners = new Set<AuthListener>();

/** Subscribes to session changes. Returns an unsubscribe handle. */
export function onAuthStateChange(listener: AuthListener): {
  unsubscribe: () => void;
} {
  listeners.add(listener);
  return { unsubscribe: () => listeners.delete(listener) };
}

/** Broadcasts a new session to every subscriber. */
export function notifyAuthState(session: SessionUser | null): void {
  for (const listener of listeners) listener(session);
}

/**
 * Reads the persisted session and confirms it is still valid with Supabase.
 *
 *  - demo / local sessions are returned as-is
 *  - a valid token is returned unchanged
 *  - an expired token is renewed and re-persisted
 *  - a rejected token with no usable refresh token clears the session
 *  - network failures keep the stored session (offline tolerance)
 */
export async function getSession(): Promise<SessionUser | null> {
  let stored = await loadSession();
  if (!stored) return null;
  if (stored.isDemo) return stored;
  if (!stored.accessToken) {
    if (!stored.refreshToken) {
      await saveSession(null);
      return null;
    }
  } else {
    const check = await supabaseValidateToken(stored.accessToken);
    if (check.status === 'valid') {
      if (check.user) {
        const next: SessionUser = {
          ...stored,
          userId: check.user.id || stored.userId,
          email: check.user.email || stored.email,
        };
        await saveSession(next);
        return next;
      }
      return stored;
    }
    if (check.status === 'error') {
      // Network hiccup — keep the user signed in with the cached session.
      return stored;
    }
  }

  // Token rejected (or missing): try the refresh token before signing out.
  if (stored.refreshToken) {
    const refreshed = await supabaseRefresh(stored.refreshToken);
    if (refreshed) {
      const next: SessionUser = {
        ...stored,
        userId: refreshed.user.id || stored.userId,
        email: refreshed.user.email || stored.email,
        accessToken: refreshed.access_token,
        refreshToken: refreshed.refresh_token ?? stored.refreshToken,
      };
      await saveSession(next);
      notifyAuthState(next);
      return next;
    }
  }

  await saveSession(null);
  notifyAuthState(null);
  return null;
}
