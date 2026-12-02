import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUser, SessionUser, UserData } from './types';

const USERS_KEY = '@fit/users/v1';
const SESSION_KEY = '@fit/session/v1';
const DATA_PREFIX = '@fit/data/v1/';

export const emptyUserData: UserData = {
  profile: null,
  plan: null,
  foodLogs: [],
  sessions: [],
  water: 0,
  unit: 'kg',
  heightUnit: 'cm',
  activeSession: null,
  favoriteFoods: [],
  favoriteItems: [],
  recentSearches: [],
};

export async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function saveJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Local persistence is best-effort; the in-memory state stays authoritative.
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Ignore storage failures.
  }
}

export async function loadUsers(): Promise<AuthUser[]> {
  return loadJSON<AuthUser[]>(USERS_KEY, []);
}

export async function saveUsers(users: AuthUser[]): Promise<void> {
  await saveJSON(USERS_KEY, users);
}

export async function loadSession(): Promise<SessionUser | null> {
  return loadJSON<SessionUser | null>(SESSION_KEY, null);
}

export async function saveSession(session: SessionUser | null): Promise<void> {
  if (!session) {
    await removeKey(SESSION_KEY);
    return;
  }
  await saveJSON(SESSION_KEY, session);
}

export async function loadUserData(userId: string): Promise<UserData> {
  const data = await loadJSON<UserData>(DATA_PREFIX + userId, emptyUserData);
  return { ...emptyUserData, ...data };
}

export async function saveUserData(userId: string, data: UserData): Promise<void> {
  await saveJSON(DATA_PREFIX + userId, data);
}

export async function clearUserData(userId: string): Promise<void> {
  await removeKey(DATA_PREFIX + userId);
}
