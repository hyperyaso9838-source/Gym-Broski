import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, spacing } from './theme';
import {
  emptyUserData,
  loadSession,
  loadUserData,
  saveSession,
  saveUserData,
  clearUserData,
} from './storage';
import {
  DEMO_EMAIL,
  DEMO_NAME,
  ensureDemoUser,
  toSessionUser,
} from './auth';
import { createDemoData } from './demo';
import {
  sessionName,
  supabaseRefresh,
  supabaseSignIn,
  supabaseSignUp,
} from './supabaseAuth';
import { fetchUserState, saveUserState } from './userCloud';
import { getSession, notifyAuthState } from './authGate';
import { buildPlan } from './nutrition';
import {
  DailyTargets,
  ExerciseLog,
  FoodEntry,
  FoodItem,
  HeightUnit,
  MealType,
  PlannedMeal,
  Plan,
  Profile,
  SessionUser,
  Unit,
  UserData,
  WorkoutDay,
  WorkoutSession,
} from './types';
import { dateKey, uid } from './utils';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastState {
  id: string;
  message: string;
  tone: ToastTone;
}

interface NewFoodInput {
  name: string;
  meal: MealType;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source: FoodEntry['source'];
  dateKey?: string;
}

interface AppContextValue {
  ready: boolean;
  session: SessionUser | null;
  data: UserData;
  toast: ToastState | null;
  showToast: (message: string, tone?: ToastTone) => void;
  signIn: (email: string, password: string) => Promise<{
    ok: boolean;
    error?: string;
    hasProfile?: boolean;
    needsConfirmation?: boolean;
  }>;
  signUp: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; hasProfile?: boolean; needsConfirmation?: boolean }>;
  enterDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  saveProfile: (profile: Profile) => void;
  setDailyTargets: (targets: DailyTargets) => void;
  addFood: (input: NewFoodInput) => FoodEntry;
  removeFood: (id: string) => void;
  addWater: (delta: number) => void;
  setUnit: (unit: Unit) => void;
  setHeightUnit: (unit: HeightUnit) => void;
  updatePlanDay: (dayIndex: number, updater: (day: WorkoutDay) => WorkoutDay) => void;
  replaceWorkoutDays: (days: WorkoutDay[]) => void;
  toggleFavorite: (item: FoodItem) => void;
  addRecentSearch: (term: string) => void;
  logPlannedMeal: (meal: PlannedMeal) => FoodEntry;
  updateWeight: (weightKg: number) => void;
  startWorkout: (name: string, exercises: ExerciseLog[]) => WorkoutSession;
  updateActiveSession: (updater: (session: WorkoutSession) => WorkoutSession) => void;
  finishWorkout: (durationSec: number) => WorkoutSession | null;
  discardWorkout: () => void;
  deleteSession: (id: string) => void;
  resetDemo: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<SessionUser | null>(null);
  const [data, setData] = useState<UserData>(emptyUserData);
  const [toast, setToast] = useState<ToastState | null>(null);
  const sessionRef = useRef<SessionUser | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSync = useRef<UserData | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      // Validate the persisted token before trusting it, renewing it if needed.
      // Returns null only when Supabase definitively rejects the session.
      let stored = await getSession();
      if (stored) {
        let userData = await loadUserData(stored.userId);
        if (stored.isDemo && !userData.profile) {
          userData = createDemoData();
          await saveUserData(stored.userId, userData);
        }

        // A real account with no local profile means this is a fresh install
        // or a cleared cache — restore the full state from the cloud.
        if (!stored.isDemo && !userData.profile && stored.accessToken) {
          let remote = await fetchUserState(stored.userId, stored.accessToken);
          if (remote.unauthorized && stored.refreshToken) {
            const refreshed = await supabaseRefresh(stored.refreshToken);
            if (refreshed) {
              stored = {
                ...stored,
                accessToken: refreshed.access_token,
                refreshToken: refreshed.refresh_token ?? stored.refreshToken,
              };
              await saveSession(stored);
              remote = await fetchUserState(stored.userId, stored.accessToken);
            }
          }
          if (remote.data?.profile) {
            userData = { ...emptyUserData, ...remote.data };
            await saveUserData(stored.userId, userData);
          }
        }

        sessionRef.current = stored;
        if (mounted) {
          setSession(stored);
          setData(userData);
        }
      }
      if (mounted) setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (syncTimer.current) clearTimeout(syncTimer.current);
    },
    []
  );

  /** Pushes the pending snapshot to Supabase, refreshing the token if needed. */
  const flushCloudSync = useCallback(async () => {
    const current = sessionRef.current;
    const snapshot = pendingSync.current;
    pendingSync.current = null;
    if (!current || current.isDemo || !current.accessToken || !snapshot) return;

    let status = await saveUserState(
      current.userId,
      current.email,
      snapshot,
      current.accessToken
    );

    if (status === 'unauthorized' && current.refreshToken) {
      const refreshed = await supabaseRefresh(current.refreshToken);
      if (refreshed) {
        const nextSession: SessionUser = {
          ...current,
          accessToken: refreshed.access_token,
          refreshToken: refreshed.refresh_token ?? current.refreshToken,
        };
        sessionRef.current = nextSession;
        setSession(nextSession);
        await saveSession(nextSession);
        await saveUserState(
          nextSession.userId,
          nextSession.email,
          snapshot,
          nextSession.accessToken
        );
      }
    }
  }, []);

  /** Debounced cloud save — batches bursts of updates into one request. */
  const scheduleCloudSync = useCallback(
    (next: UserData) => {
      const current = sessionRef.current;
      if (!current || current.isDemo || !current.accessToken) return;
      pendingSync.current = next;
      if (syncTimer.current) clearTimeout(syncTimer.current);
      syncTimer.current = setTimeout(() => {
        void flushCloudSync();
      }, 1000);
    },
    [flushCloudSync]
  );

  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: uid('toast'), message, tone });
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const applySession = useCallback(async (next: SessionUser | null) => {
    sessionRef.current = next;
    setSession(next);
    await saveSession(next);
    notifyAuthState(next);
  }, []);

  const updateData = useCallback((updater: (prev: UserData) => UserData) => {
    setData((prev) => {
      const next = updater(prev);
      const current = sessionRef.current;
      if (current) void saveUserData(current.userId, next);
      scheduleCloudSync(next);
      return next;
    });
  }, [scheduleCloudSync]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await supabaseSignIn(email, password);
      if (!result.ok || !result.session) {
        return { ok: false, error: result.error ?? 'Sign in failed.' };
      }
      const su = result.session;
      const nextSession: SessionUser = {
        userId: su.user.id,
        name: sessionName(su.user),
        email: su.user.email,
        isDemo: false,
        accessToken: su.access_token,
        refreshToken: su.refresh_token,
      };

      let userData = await loadUserData(nextSession.userId);

      // After login, the cloud is the source of truth for profile + plan.
      // Always fetch; only hydrate when a row actually exists so brand-new
      // accounts (no `user_profiles` row) still reach onboarding.
      if (!nextSession.isDemo) {
        let fetched = await fetchUserState(nextSession.userId, nextSession.accessToken);
        if (fetched.unauthorized && nextSession.refreshToken) {
          const refreshed = await supabaseRefresh(nextSession.refreshToken);
          if (refreshed) {
            nextSession.accessToken = refreshed.access_token;
            nextSession.refreshToken = refreshed.refresh_token ?? nextSession.refreshToken;
            fetched = await fetchUserState(nextSession.userId, nextSession.accessToken);
          }
        }
        if (fetched.data?.profile) {
          userData = { ...emptyUserData, ...fetched.data };
          await saveUserData(nextSession.userId, userData);
        }
      }

      sessionRef.current = nextSession;
      setSession(nextSession);
      setData(userData);
      await saveSession(nextSession);
      notifyAuthState(nextSession);
      return { ok: true, hasProfile: Boolean(userData.profile) };
    },
    []
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await supabaseSignUp(name, email, password);
      if (!result.ok) return { ok: false, error: result.error };
      if (!result.session) {
        // Supabase requires email confirmation before the first sign in.
        return { ok: true, hasProfile: false, needsConfirmation: true };
      }
      const su = result.session;
      const nextSession: SessionUser = {
        userId: su.user.id,
        name: sessionName(su.user) || name.trim(),
        email: su.user.email,
        isDemo: false,
        accessToken: su.access_token,
        refreshToken: su.refresh_token,
      };
      const fresh: UserData = { ...emptyUserData };
      sessionRef.current = nextSession;
      setSession(nextSession);
      setData(fresh);
      await saveSession(nextSession);
      await saveUserData(nextSession.userId, fresh);
      notifyAuthState(nextSession);
      return { ok: true, hasProfile: false };
    },
    []
  );

  const enterDemo = useCallback(async () => {
    const demo = await ensureDemoUser();
    const nextSession = toSessionUser(demo);
    let userData = await loadUserData(demo.id);
    if (!userData.profile) {
      userData = createDemoData();
      await saveUserData(demo.id, userData);
    }
    sessionRef.current = nextSession;
    setSession(nextSession);
    setData(userData);
    await saveSession(nextSession);
    notifyAuthState(nextSession);
  }, []);

  const signOut = useCallback(async () => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    pendingSync.current = null;
    await applySession(null);
    setData(emptyUserData);
    showToast('Signed out. See you soon.', 'info');
  }, [applySession, showToast]);

  const saveProfile = useCallback(
    (profile: Profile) => {
      updateData((prev) => {
        const base = buildPlan(profile);
        // Keep the week the user built themselves; only targets are recalculated.
        const previousDays = prev.plan?.workoutDays ?? [];
        const workoutDays = base.workoutDays.map((day) => {
          const existing = previousDays.find((item) => item.dayIndex === day.dayIndex);
          if (!existing || existing.exercises.length === 0) return day;
          return {
            ...day,
            label: existing.label,
            focus: existing.focus,
            exercises: existing.exercises,
          };
        });
        const plan: Plan = { ...base, workoutDays };
        return { ...prev, profile, plan };
      });
      showToast('Your plan is ready.', 'success');
    },
    [showToast, updateData]
  );

  /**
   * Applies user-edited daily calorie/macro goals. Only the targets change —
   * the rest of the plan (workouts, meals) is untouched. Persisted through
   * `updateData`, which writes to AsyncStorage and schedules the cloud sync.
   */
  const setDailyTargets = useCallback(
    (targets: DailyTargets) => {
      const safe: DailyTargets = {
        calorieTarget: Math.round(targets.calorieTarget),
        protein: Math.round(targets.protein),
        carbs: Math.round(targets.carbs),
        fat: Math.round(targets.fat),
      };
      updateData((prev) => {
        if (!prev.plan) return prev;
        return {
          ...prev,
          plan: {
            ...prev.plan,
            calorieTarget: safe.calorieTarget,
            macros: {
              protein: safe.protein,
              carbs: safe.carbs,
              fat: safe.fat,
            },
          },
        };
      });
      showToast('Daily targets updated.', 'success');
    },
    [showToast, updateData]
  );

  const addFood = useCallback(
    (input: NewFoodInput): FoodEntry => {
      const entry: FoodEntry = {
        id: uid('food'),
        name: input.name,
        meal: input.meal,
        serving: input.serving,
        calories: Math.round(input.calories),
        protein: Math.round(input.protein),
        carbs: Math.round(input.carbs),
        fat: Math.round(input.fat),
        dateKey: input.dateKey ?? dateKey(),
        createdAt: new Date().toISOString(),
        source: input.source,
      };
      updateData((prev) => ({
        ...prev,
        foodLogs: [entry, ...prev.foodLogs].slice(0, 400),
      }));
      return entry;
    },
    [updateData]
  );

  const removeFood = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        foodLogs: prev.foodLogs.filter((entry) => entry.id !== id),
      }));
    },
    [updateData]
  );

  const addWater = useCallback(
    (delta: number) => {
      updateData((prev) => ({ ...prev, water: Math.max(0, prev.water + delta) }));
    },
    [updateData]
  );

  const setUnit = useCallback(
    (unit: Unit) => {
      updateData((prev) => ({ ...prev, unit }));
    },
    [updateData]
  );

  const setHeightUnit = useCallback(
    (unit: HeightUnit) => {
      updateData((prev) => ({ ...prev, heightUnit: unit }));
    },
    [updateData]
  );

  const updatePlanDay = useCallback(
    (dayIndex: number, updater: (day: WorkoutDay) => WorkoutDay) => {
      updateData((prev) => {
        if (!prev.plan) return prev;
        const days = prev.plan.workoutDays.map((day) =>
          day.dayIndex === dayIndex ? updater(day) : day
        );
        return { ...prev, plan: { ...prev.plan, workoutDays: days } };
      });
    },
    [updateData]
  );

  const replaceWorkoutDays = useCallback(
    (days: WorkoutDay[]) => {
      updateData((prev) => {
        if (!prev.plan) return prev;
        return { ...prev, plan: { ...prev.plan, workoutDays: days } };
      });
    },
    [updateData]
  );

  const toggleFavorite = useCallback(
    (item: FoodItem) => {
      updateData((prev) => {
        const exists = prev.favoriteItems.some((f) => f.id === item.id);
        const favoriteItems = exists
          ? prev.favoriteItems.filter((f) => f.id !== item.id)
          : [item, ...prev.favoriteItems].slice(0, 60);
        return {
          ...prev,
          favoriteItems,
          favoriteFoods: favoriteItems.map((f) => f.id),
        };
      });
    },
    [updateData]
  );

  const addRecentSearch = useCallback(
    (term: string) => {
      const clean = term.trim();
      if (clean.length < 2) return;
      updateData((prev) => ({
        ...prev,
        recentSearches: [
          clean,
          ...prev.recentSearches.filter(
            (entry) => entry.toLowerCase() !== clean.toLowerCase()
          ),
        ].slice(0, 8),
      }));
    },
    [updateData]
  );

  const logPlannedMeal = useCallback(
    (meal: PlannedMeal): FoodEntry =>
      addFood({
        name: meal.name,
        meal: meal.type,
        serving: meal.serving,
        calories: meal.calories,
        protein: meal.protein,
        carbs: meal.carbs,
        fat: meal.fat,
        source: 'local',
      }),
    [addFood]
  );

  const updateWeight = useCallback(
    (weightKg: number) => {
      const safe = Math.round(weightKg * 10) / 10;
      if (!Number.isFinite(safe) || safe < 35 || safe > 250) {
        showToast('Enter a weight between 35 and 250 kg.', 'error');
        return;
      }
      updateData((prev) => {
        if (!prev.profile) return prev;
        const profile: Profile = { ...prev.profile, weightKg: safe };
        const base = buildPlan(profile);
        const plan: Plan = {
          ...base,
          workoutDays: prev.plan?.workoutDays ?? base.workoutDays,
          diet: prev.plan?.diet ?? base.diet,
        };
        return { ...prev, profile, plan };
      });
      showToast('Plan updated for your new weight.', 'success');
    },
    [showToast, updateData]
  );

  const startWorkout = useCallback(
    (name: string, exercises: ExerciseLog[]): WorkoutSession => {
      const newSession: WorkoutSession = {
        id: uid('session'),
        name,
        startedAt: new Date().toISOString(),
        endedAt: null,
        durationSec: 0,
        exercises,
        volume: 0,
        caloriesBurned: 0,
        muscles: [],
        unit: data.unit,
      };
      updateData((prev) => ({ ...prev, activeSession: newSession }));
      return newSession;
    },
    [data.unit, updateData]
  );

  const updateActiveSession = useCallback(
    (updater: (session: WorkoutSession) => WorkoutSession) => {
      updateData((prev) => {
        if (!prev.activeSession) return prev;
        return { ...prev, activeSession: updater(prev.activeSession) };
      });
    },
    [updateData]
  );

  const finishWorkout = useCallback(
    (durationSec: number): WorkoutSession | null => {
      const active = data.activeSession;
      if (!active) return null;
      const volume = active.exercises.reduce(
        (total, ex) =>
          total + ex.sets.reduce((sum, s) => sum + s.reps * s.weight, 0),
        0
      );
      const muscles = Array.from(new Set(active.exercises.map((e) => e.muscle)));
      const weightKg = data.profile?.weightKg ?? 70;
      const minutes = Math.max(1, durationSec / 60);
      const calories = Math.round(
        ((5.5 * 3.5 * weightKg) / 200) * minutes + volume * 0.03
      );
      const completed: WorkoutSession = {
        ...active,
        endedAt: new Date().toISOString(),
        durationSec,
        volume,
        caloriesBurned: calories,
        muscles,
        unit: data.unit,
      };
      updateData((prev) => ({
        ...prev,
        sessions: [completed, ...prev.sessions].slice(0, 100),
        activeSession: null,
      }));
      return completed;
    },
    [data.activeSession, data.profile, data.unit, updateData]
  );

  const discardWorkout = useCallback(() => {
    updateData((prev) => ({ ...prev, activeSession: null }));
  }, [updateData]);

  const deleteSession = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== id),
      }));
      showToast('Workout removed.', 'info');
    },
    [showToast, updateData]
  );

  const resetDemo = useCallback(async () => {
    const demo = await ensureDemoUser();
    const fresh = createDemoData();
    await clearUserData(demo.id);
    await saveUserData(demo.id, fresh);
    const nextSession = toSessionUser(demo);
    sessionRef.current = nextSession;
    setSession(nextSession);
    setData(fresh);
    await saveSession(nextSession);
    showToast('Demo data reset.', 'success');
  }, [showToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      session,
      data,
      toast,
      showToast,
      signIn,
      signUp,
      enterDemo,
      signOut,
      saveProfile,
      setDailyTargets,
      addFood,
      removeFood,
      addWater,
      setUnit,
      setHeightUnit,
      updatePlanDay,
      replaceWorkoutDays,
      toggleFavorite,
      addRecentSearch,
      logPlannedMeal,
      updateWeight,
      startWorkout,
      updateActiveSession,
      finishWorkout,
      discardWorkout,
      deleteSession,
      resetDemo,
    }),
    [
      ready,
      session,
      data,
      toast,
      showToast,
      signIn,
      signUp,
      enterDemo,
      signOut,
      saveProfile,
      setDailyTargets,
      addFood,
      removeFood,
      addWater,
      setUnit,
      setHeightUnit,
      updatePlanDay,
      replaceWorkoutDays,
      toggleFavorite,
      addRecentSearch,
      logPlannedMeal,
      updateWeight,
      startWorkout,
      updateActiveSession,
      finishWorkout,
      discardWorkout,
      deleteSession,
      resetDemo,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <ToastHost toast={toast} />
    </AppContext.Provider>
  );
}

export const DEMO_CREDENTIALS = { email: DEMO_EMAIL, name: DEMO_NAME };

function ToastHost({ toast }: { toast: ToastState | null }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translate = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    if (toast) {
      opacity.setValue(0);
      translate.setValue(12);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(translate, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start();
    }
  }, [toast, opacity, translate]);

  if (!toast) return null;
  const toneColor =
    toast.tone === 'error'
      ? colors.danger
      : toast.tone === 'success'
        ? colors.success
        : colors.accent;

  return (
    <View pointerEvents="none" style={styles.toastWrap}>
      <Animated.View
        style={[
          styles.toast,
          { opacity, transform: [{ translateY: translate }], borderColor: toneColor + '55' },
        ]}
      >
        <View style={[styles.toastDot, { backgroundColor: toneColor }]} />
        <Text style={styles.toastText}>{toast.message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  toastWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 96,
    alignItems: 'center',
    zIndex: 1000,
    paddingHorizontal: spacing.lg,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardHigh,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 11,
    paddingHorizontal: 16,
    maxWidth: 440,
  },
  toastDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  toastText: {
    color: colors.text,
    fontSize: font.small,
    fontWeight: '600',
    flexShrink: 1,
  },
});
