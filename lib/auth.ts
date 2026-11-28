import * as Crypto from 'expo-crypto';
import { AuthUser, SessionUser } from './types';
import { loadUsers, saveUsers } from './storage';

export const DEMO_USER_ID = 'demo-user';
export const DEMO_EMAIL = 'demo@fitapp.local';
export const DEMO_NAME = 'Alex Carter';

async function hashPassword(email: string, password: string): Promise<string> {
  try {
    return await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `${email.trim().toLowerCase()}::${password}`
    );
  } catch {
    let hash = 5381;
    const input = `${email}::${password}`;
    for (let i = 0; i < input.length; i += 1) {
      hash = (hash * 33) ^ input.charCodeAt(i);
    }
    return `fallback_${(hash >>> 0).toString(16)}`;
  }
}

export interface AuthResult {
  ok: boolean;
  error?: string;
  user?: AuthUser;
}

export function toSessionUser(user: AuthUser): SessionUser {
  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    isDemo: Boolean(user.isDemo),
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function signUp(
  name: string,
  email: string,
  password: string
): Promise<AuthResult> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 2) return { ok: false, error: 'Enter your name.' };
  if (!isValidEmail(cleanEmail))
    return { ok: false, error: 'Enter a valid email address.' };
  if (password.length < 6)
    return { ok: false, error: 'Use at least 6 characters for your password.' };

  const users = await loadUsers();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail))
    return { ok: false, error: 'An account with that email already exists.' };

  const user: AuthUser = {
    id: `user_${Date.now().toString(36)}`,
    name: cleanName,
    email: cleanEmail,
    passwordHash: await hashPassword(cleanEmail, password),
    createdAt: new Date().toISOString(),
  };
  await saveUsers([...users, user]);
  return { ok: true, user };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password)
    return { ok: false, error: 'Enter your email and password.' };
  const users = await loadUsers();
  const user = users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) return { ok: false, error: 'No account found with that email.' };
  const hash = await hashPassword(cleanEmail, password);
  if (hash !== user.passwordHash)
    return { ok: false, error: 'Incorrect password. Try again.' };
  return { ok: true, user };
}

export async function ensureDemoUser(): Promise<AuthUser> {
  const users = await loadUsers();
  const existing = users.find((u) => u.id === DEMO_USER_ID);
  if (existing) return existing;
  const demo: AuthUser = {
    id: DEMO_USER_ID,
    name: DEMO_NAME,
    email: DEMO_EMAIL,
    passwordHash: await hashPassword(DEMO_EMAIL, 'demo1234'),
    createdAt: new Date().toISOString(),
    isDemo: true,
  };
  await saveUsers([...users, demo]);
  return demo;
}
