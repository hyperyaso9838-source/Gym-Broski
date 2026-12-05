/**
 * Supabase Email & Password authentication.
 *
 * Talks to Supabase's GoTrue auth endpoints directly with `fetch` — the same
 * approach `lib/cloudDb.ts` uses for PostgREST, so no `@supabase/supabase-js`
 * dependency is bundled.
 *
 *   POST /auth/v1/signup                      create an account
 *   POST /auth/v1/token?grant_type=password   log in
 *   POST /auth/v1/token?grant_type=refresh_token  renew an expired token
 *   POST /auth/v1/recover                     send a password-reset email
 *   POST /auth/v1/verify                      exchange a recovery token
 *   PUT  /auth/v1/user                        set a new password
 *
 * Every function resolves with a typed result instead of throwing, so the UI
 * can show the exact message Supabase returns.
 */

import { supabaseAnonKey, supabaseUrl } from './cloudDb';

const AUTH_TIMEOUT_MS = 12_000;

export interface SupabaseUser {
  id: string;
  email: string;
  user_metadata?: { name?: string; full_name?: string };
}

export interface SupabaseSession {
  access_token: string;
  refresh_token?: string;
  user: SupabaseUser;
}

export interface AuthResult {
  ok: boolean;
  /** Present when Supabase returned an active session. */
  session?: SupabaseSession;
  /** Present when the account was created but needs email confirmation. */
  needsConfirmation?: boolean;
  error?: string;
}

function authHeaders(accessToken?: string): Record<string, string> {
  return {
    apikey: supabaseAnonKey(),
    Authorization: `Bearer ${accessToken || supabaseAnonKey()}`,
    'Content-Type': 'application/json',
  };
}

async function authFetch(
  path: string,
  init: RequestInit,
  accessToken?: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);
  try {
    return await fetch(`${supabaseUrl()}${path}`, {
      ...init,
      headers: { ...authHeaders(accessToken), ...(init.headers as Record<string, string>) },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Pulls the most useful human-readable error out of a Supabase reply. */
async function readError(response: Response): Promise<string> {
  const body = await response.text().catch(() => '');
  let message = '';
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    const candidate =
      parsed.msg ?? parsed.message ?? parsed.error_description ?? parsed.error;
    if (typeof candidate === 'string') message = candidate;
  } catch {
    message = body;
  }
  const status = response.status;
  if (status === 400 && /invalid login credentials/i.test(message)) {
    return 'Incorrect email or password. Try again.';
  }
  if (status === 422 && /already registered|already exists/i.test(message)) {
    return 'An account with that email already exists. Try logging in.';
  }
  if (status === 429) return 'Too many attempts. Wait a moment and try again.';
  if (status >= 500) return 'Supabase is having trouble right now. Try again shortly.';
  return message || `Request failed (${status}).`;
}

function toSession(payload: unknown): SupabaseSession | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const access = record.access_token;
  const user = record.user as SupabaseUser | undefined;
  if (typeof access !== 'string' || !user?.id) return null;
  return {
    access_token: access,
    refresh_token:
      typeof record.refresh_token === 'string' ? record.refresh_token : undefined,
    user,
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Creates a Supabase account. May require email confirmation. */
export async function supabaseSignUp(
  name: string,
  email: string,
  password: string
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (name.trim().length < 2) return { ok: false, error: 'Enter your name.' };
  if (!isValidEmail(cleanEmail))
    return { ok: false, error: 'Enter a valid email address.' };
  if (password.length < 6)
    return { ok: false, error: 'Use at least 6 characters for your password.' };

  try {
    const response = await authFetch('/auth/v1/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: cleanEmail,
        password,
        data: { name: name.trim() },
      }),
    });
    if (!response.ok) return { ok: false, error: await readError(response) };

    const payload = await response.json().catch(() => null);
    const session = toSession(payload);
    if (session) return { ok: true, session };
    // Account created but email confirmation is required.
    return { ok: true, needsConfirmation: true };
  } catch {
    return { ok: false, error: 'Could not reach Supabase. Check your connection.' };
  }
}

/** Logs in with email + password. */
export async function supabaseSignIn(
  email: string,
  password: string
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password)
    return { ok: false, error: 'Enter your email and password.' };

  try {
    const response = await authFetch('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({ email: cleanEmail, password }),
    });
    if (!response.ok) return { ok: false, error: await readError(response) };

    const payload = await response.json().catch(() => null);
    const session = toSession(payload);
    if (!session) return { ok: false, error: 'Sign in failed. Try again.' };
    return { ok: true, session };
  } catch {
    return { ok: false, error: 'Could not reach Supabase. Check your connection.' };
  }
}

export type TokenStatus = 'valid' | 'invalid' | 'error';

export interface TokenValidation {
  status: TokenStatus;
  user?: SupabaseUser;
}

/**
 * Validates an access token against GoTrue (`GET /auth/v1/user`).
 *
 * Distinguishes a genuinely rejected token (`invalid`, e.g. expired) from a
 * transient network failure (`error`) so callers can keep an offline user
 * signed in instead of dumping them back to the auth screen.
 */
export async function supabaseValidateToken(
  accessToken: string
): Promise<TokenValidation> {
  if (!accessToken) return { status: 'invalid' };
  try {
    const response = await authFetch(
      '/auth/v1/user',
      { method: 'GET' },
      accessToken
    );
    if (response.status === 401 || response.status === 403) {
      return { status: 'invalid' };
    }
    if (!response.ok) return { status: 'error' };
    const user = (await response.json().catch(() => null)) as SupabaseUser | null;
    if (!user?.id) return { status: 'invalid' };
    return { status: 'valid', user };
  } catch {
    return { status: 'error' };
  }
}

/** Renews an expired access token using the stored refresh token. */
export async function supabaseRefresh(
  refreshToken: string
): Promise<SupabaseSession | null> {
  if (!refreshToken) return null;
  try {
    const response = await authFetch('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!response.ok) return null;
    const payload = await response.json().catch(() => null);
    return toSession(payload);
  } catch {
    return null;
  }
}

/** Sends a password-reset email. */
export async function supabaseSendReset(
  email: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail))
    return { ok: false, error: 'Enter a valid email address.' };
  try {
    const response = await authFetch('/auth/v1/recover', {
      method: 'POST',
      body: JSON.stringify({ email: cleanEmail }),
    });
    if (!response.ok) return { ok: false, error: await readError(response) };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not reach Supabase. Check your connection.' };
  }
}

/** Reads a value out of either a URL fragment or a query string. */
function readParam(source: string, key: string): string {
  const match = source.match(new RegExp(`[#?&]${key}=([^&]+)`));
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/**
 * Exchanges a recovery code — or a whole reset link pasted from the email —
 * for a short-lived session that can set a new password.
 *
 * Supports the three shapes Supabase sends depending on the project's flow:
 *  - a plain OTP code              -> POST /auth/v1/verify { token }
 *  - a link with `token_hash=`     -> POST /auth/v1/verify { token_hash }
 *  - a link with `#access_token=`  -> used directly, no verify call
 */
export async function supabaseVerifyRecovery(
  email: string,
  codeOrLink: string
): Promise<{ ok: boolean; session?: SupabaseSession; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const raw = codeOrLink.trim();
  if (!isValidEmail(cleanEmail))
    return { ok: false, error: 'Enter the email you signed up with.' };
  if (!raw) return { ok: false, error: 'Enter the code or link from your reset email.' };

  // A pasted recovery link carrying an access token can be used immediately.
  if (raw.includes('access_token=')) {
    const access = readParam(raw, 'access_token');
    const refresh = readParam(raw, 'refresh_token');
    if (access) {
      return {
        ok: true,
        session: {
          access_token: access,
          refresh_token: refresh || undefined,
          user: { id: '', email: cleanEmail },
        },
      };
    }
  }

  const tokenHash = raw.includes('token_hash=') ? readParam(raw, 'token_hash') : '';
  const body = tokenHash
    ? { type: 'recovery', token_hash: tokenHash }
    : { type: 'recovery', email: cleanEmail, token: raw };

  try {
    const response = await authFetch('/auth/v1/verify', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (!response.ok) return { ok: false, error: await readError(response) };
    const payload = await response.json().catch(() => null);
    const session = toSession(payload);
    if (!session)
      return { ok: false, error: 'That code is invalid or has expired.' };
    return { ok: true, session };
  } catch {
    return { ok: false, error: 'Could not reach Supabase. Check your connection.' };
  }
}

/** Sets a new password for the user behind an access token. */
export async function supabaseUpdatePassword(
  accessToken: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  if (password.length < 6)
    return { ok: false, error: 'Use at least 6 characters for your password.' };
  try {
    const response = await authFetch(
      '/auth/v1/user',
      { method: 'PUT', body: JSON.stringify({ password }) },
      accessToken
    );
    if (!response.ok) return { ok: false, error: await readError(response) };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not reach Supabase. Check your connection.' };
  }
}

/** Display name from a Supabase user, falling back to the email local part. */
export function sessionName(user: SupabaseUser): string {
  const meta = user.user_metadata ?? {};
  const name = (meta.name || meta.full_name || '').trim();
  if (name) return name;
  return user.email.split('@')[0] || 'Athlete';
}
