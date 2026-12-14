import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AlertCircle,
  ChefHat,
  Clock,
  Globe2,
  Minus,
  PenLine,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { colors, font, layout, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Segmented } from '@/components/Segmented';
import { Skeleton } from '@/components/Skeleton';
import {
  detectAllergens,
  estimateMacros,
  fuzzySearchLocalFoods,
  preparationAdjustment,
  searchLocalFoods,
} from '@/lib/foodDb';
import { FoodItem, MEAL_TYPES, MealType } from '@/lib/types';
import { haptic } from '@/lib/haptics';
import { estimateDishFromRecipe } from '@/lib/liveLookup';
import {
  TieredFood,
  searchFoodsTiered,
  shareDish,
} from '@/lib/tieredSearch';
import { parseNumber } from '@/lib/utils';

function defaultMeal(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'Breakfast';
  if (hour < 16) return 'Lunch';
  if (hour < 21) return 'Dinner';
  return 'Snacks';
}

const PREP_PRESETS = [
  'Less oil',
  'Extra ghee',
  'Tandoori / air fried',
  'Less rice',
  'Extra cheese',
];

type PortionUnit = 'bowl' | 'grams' | 'pieces' | 'plate' | 'serving';

interface PortionUnitDef {
  key: PortionUnit;
  label: string;
  /** How many grams one unit of this portion contains. */
  grams: number;
  /** Default amount shown when the unit is picked. */
  defaultAmount: number;
  step: number;
  hint: string;
}

const PORTION_UNITS: PortionUnitDef[] = [
  { key: 'bowl', label: 'Bowl (katori)', grams: 150, defaultAmount: 1, step: 0.5, hint: '150 g per bowl' },
  { key: 'grams', label: 'Grams (g)', grams: 1, defaultAmount: 150, step: 25, hint: 'weigh it exactly' },
  { key: 'pieces', label: 'Pieces / Roti', grams: 0, defaultAmount: 1, step: 1, hint: 'count each piece' },
  { key: 'plate', label: 'Plate', grams: 0, defaultAmount: 1, step: 0.5, hint: 'one full plate' },
  { key: 'serving', label: 'Serving', grams: 0, defaultAmount: 1, step: 0.5, hint: 'listed serving' },
];

/** Reads grams out of a serving string like "1 bowl (150 g)" or "100g". */
function servingGrams(serving: string): number | null {
  const match = serving.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|grams?)\b/i);
  if (!match) return null;
  const grams = parseFloat(match[1]);
  return Number.isFinite(grams) && grams > 0 ? grams : null;
}

/**
 * The multiplier applied to the listed per-serving macros for the chosen
 * portion. Grams and bowls are normalised against the item's own serving
 * weight; countable units (pieces, plates, servings) scale directly.
 */
function portionMultiplier(
  unit: PortionUnit,
  amount: number,
  serving: string
): number {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 1;
  const def = PORTION_UNITS.find((entry) => entry.key === unit) ?? PORTION_UNITS[0];
  if (!def.grams) return safeAmount;
  const baseGrams = servingGrams(serving) ?? 100;
  const totalGrams = def.key === 'grams' ? safeAmount : safeAmount * def.grams;
  return totalGrams / baseGrams;
}

function formatAmount(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(1);
}

export default function FoodSearchScreen() {
  const params = useLocalSearchParams<{ meal?: string }>();
  const { data, addFood, showToast, toggleFavorite, addRecentSearch } = useApp();

  const initialMeal = useMemo<MealType>(() => {
    const candidate = params.meal as MealType | undefined;
    return candidate && MEAL_TYPES.includes(candidate) ? candidate : defaultMeal();
  }, [params.meal]);

  const [meal, setMeal] = useState<MealType>(initialMeal);
  const [query, setQuery] = useState('');
  const [prepNote, setPrepNote] = useState('');
  const [tiered, setTiered] = useState<TieredFood[]>([]);
  const [tierCounts, setTierCounts] = useState({
    local: 0,
    shared: 0,
    live: 0,
  });
  const [liveLoading, setLiveLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualError, setManualError] = useState('');
  const [mName, setMName] = useState('');
  const [mServing, setMServing] = useState('1 serving');
  const [mCalories, setMCalories] = useState('');
  const [mProtein, setMProtein] = useState('');
  const [mCarbs, setMCarbs] = useState('');
  const [mFat, setMFat] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [portionUnit, setPortionUnit] = useState<PortionUnit>('bowl');
  const [portionAmount, setPortionAmount] = useState(1);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiName, setAiName] = useState('');
  const [aiRecipe, setAiRecipe] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const requestId = useRef(0);
  const scrollRef = useRef<ScrollView>(null);

  // Local fuzzy matches — always available, even fully offline.
  const localResults = useMemo(
    () => (query.trim() ? fuzzySearchLocalFoods(query, 18) : searchLocalFoods('', 18)),
    [query]
  );

  const favorites = data.favoriteItems;
  const favoriteIds = useMemo(
    () => new Set(favorites.map((item) => item.id)),
    [favorites]
  );
  const recent = data.recentSearches;

  const popularLocal = useMemo(
    () => (query.trim() ? localResults : localResults.filter((item) => !favoriteIds.has(item.id))),
    [localResults, query, favoriteIds]
  );

  const adjustment = useMemo(() => preparationAdjustment(prepNote), [prepNote]);

  /**
   * Searches the local device store and shared Supabase cloud, plus a direct
   * Google Gemini AI search. A Gemini failure is surfaced verbatim.
   */
  const runTieredSearch = useCallback(async (term: string) => {
    const id = requestId.current + 1;
    requestId.current = id;
    setLiveLoading(true);
    setSearchError(null);
    try {
      const found = await searchFoodsTiered(term);
      if (requestId.current !== id) return;
      setTiered(found.results);
      setTierCounts(found.counts);
      setSearchError(found.error ?? null);
    } catch (error) {
      if (requestId.current !== id) return;
      setTiered([]);
      setSearchError(
        error instanceof Error ? error.message : 'Google AI search failed.'
      );
    } finally {
      if (requestId.current === id) setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      requestId.current += 1;
      setTiered([]);
      setLiveLoading(false);
      setSearchError(null);
      return;
    }
    const timer = setTimeout(() => {
      void runTieredSearch(trimmed);
    }, 500);
    return () => clearTimeout(timer);
  }, [query, runTieredSearch]);

  const localNames = useMemo(
    () => new Set(localResults.map((item) => item.name.toLowerCase())),
    [localResults]
  );

  /**
   * The crowd-sourced rows are merged into the same shape as local foods so
   * they can be logged with one tap. Rows that carry no macros (a community
   * entry without numbers) get realistic per-serving values from the shared
   * estimator.
   */
  const tieredItems = useMemo<FoodItem[]>(() => {
    return tiered
      .map((entry) => {
        const hasNumbers = entry.calories > 0;
        const fallback = hasNumbers
          ? null
          : fuzzySearchLocalFoods(entry.name, 1)[0] ?? null;
        const estimate = hasNumbers
          ? null
          : fallback && fallback.calories > 0
            ? {
                calories: fallback.calories,
                protein: fallback.protein,
                carbs: fallback.carbs,
                fat: fallback.fat,
                servingSize: fallback.serving,
              }
            : estimateMacros(entry.name, entry.description);
        return {
          id: entry.id,
          name: entry.name,
          brand: entry.detail,
          serving: entry.servingSize || estimate?.servingSize || '1 serving',
          calories: hasNumbers ? entry.calories : estimate?.calories ?? 0,
          protein: hasNumbers ? entry.protein : estimate?.protein ?? 0,
          carbs: hasNumbers ? entry.carbs : estimate?.carbs ?? 0,
          fat: hasNumbers ? entry.fat : estimate?.fat ?? 0,
          description: entry.description,
          category: entry.tier === 'shared' ? 'Community' : 'Live',
          source:
            entry.tier === 'shared'
              ? ('shared' as const)
              : entry.tier === 'local'
                ? ('local' as const)
                : ('live' as const),
          tier: entry.tier,
          origin: entry.detail,
          allergens: detectAllergens(`${entry.name} ${entry.description}`),
          dietFlags: ['none'] as FoodItem['dietFlags'],
          mealFit: MEAL_TYPES,
        };
      })
      .filter((item) => item.name.length > 1);
  }, [tiered]);

  const deviceItems = useMemo(
    () =>
      tieredItems.filter(
        (item) =>
          item.tier === 'local' && !localNames.has(item.name.toLowerCase())
      ),
    [tieredItems, localNames]
  );

  const sharedItems = useMemo(
    () => tieredItems.filter((item) => item.tier === 'shared'),
    [tieredItems]
  );

  const webItems = useMemo(
    () => tieredItems.filter((item) => item.tier === 'live'),
    [tieredItems]
  );

  const openPortion = (item: FoodItem) => {
    haptic('light');
    setSelectedFood(item);
    setPortionUnit('bowl');
    setPortionAmount(1);
    // Bring the freshly revealed quantity selector into view.
    requestAnimationFrame(() =>
      scrollRef.current?.scrollTo({ y: 0, animated: true })
    );
  };

  const portionDef =
    PORTION_UNITS.find((entry) => entry.key === portionUnit) ?? PORTION_UNITS[0];
  const portionMultiplierValue = selectedFood
    ? portionMultiplier(portionUnit, portionAmount, selectedFood.serving) *
      adjustment.caloriesMultiplier
    : 1;
  const portionFatMultiplierValue = selectedFood
    ? portionMultiplier(portionUnit, portionAmount, selectedFood.serving) *
      adjustment.fatMultiplier
    : 1;
  const portionCalories = selectedFood
    ? Math.round(selectedFood.calories * portionMultiplierValue)
    : 0;
  const portionProtein = selectedFood
    ? Math.round(selectedFood.protein * portionMultiplierValue * 10) / 10
    : 0;
  const portionCarbs = selectedFood
    ? Math.round(selectedFood.carbs * portionMultiplierValue * 10) / 10
    : 0;
  const portionFat = selectedFood
    ? Math.round(selectedFood.fat * portionFatMultiplierValue * 10) / 10
    : 0;

  const portionLabel = selectedFood
    ? `${formatAmount(portionAmount)} ${
        portionUnit === 'grams'
          ? 'g'
          : portionUnit === 'bowl'
            ? portionAmount === 1
              ? 'bowl'
              : 'bowls'
            : portionUnit === 'pieces'
              ? portionAmount === 1
                ? 'piece'
                : 'pieces'
              : portionUnit === 'plate'
                ? portionAmount === 1
                  ? 'plate'
                  : 'plates'
                : portionAmount === 1
                  ? 'serving'
                  : 'servings'
      }`
    : '';

  const logSelectedFood = () => {
    if (!selectedFood) return;
    haptic('success');
    addRecentSearch(query.trim() || selectedFood.name);
    addFood({
      name: selectedFood.name,
      meal,
      serving: selectedFood.serving ? `${portionLabel} · ${selectedFood.serving}` : portionLabel,
      calories: portionCalories,
      protein: portionProtein,
      carbs: portionCarbs,
      fat: portionFat,
      source: selectedFood.source,
    });
    if (selectedFood.tier === 'shared' || selectedFood.tier === 'live') {
      void shareDish({
        name: selectedFood.name,
        servingSize: selectedFood.serving,
        calories: selectedFood.calories,
        protein: selectedFood.protein,
        carbs: selectedFood.carbs,
        fat: selectedFood.fat,
        description: selectedFood.description,
      });
    }
    showToast(`${portionLabel} of ${selectedFood.name} added to ${meal}.`, 'success');
    setSelectedFood(null);
    router.back();
  };

  const stepPortion = (delta: number) => {
    haptic('light');
    setPortionAmount((prev) => {
      const next = Math.round((prev + delta) * 10) / 10;
      return Math.max(portionUnit === 'grams' ? 10 : 0.5, Math.min(2000, next));
    });
  };

  const openAiEstimator = () => {
    haptic('light');
    setAiError(null);
    if (!aiName.trim()) setAiName(query.trim());
    setAiOpen(true);
  };

  /**
   * Sends the dish name plus the user's own recipe/ingredient description to
   * Gemini, shares the estimate with the community and opens the portion
   * selector for the newly estimated dish.
   */
  const runAiEstimate = async () => {
    const name = aiName.trim() || query.trim();
    if (name.length < 2) {
      setAiError('Type the dish name first.');
      return;
    }
    haptic('light');
    setAiLoading(true);
    setAiError(null);
    try {
      const dish = await estimateDishFromRecipe({ name, recipe: aiRecipe.trim() });
      const item: FoodItem = {
        id: dish.id,
        name: dish.name,
        brand: 'AI ESTIMATE',
        serving: dish.servingSize || '1 bowl (180 g)',
        calories: dish.calories,
        protein: dish.protein,
        carbs: dish.carbs,
        fat: dish.fat,
        description: dish.description,
        category: 'Live',
        source: 'live',
        tier: 'live',
        origin: 'AI',
        allergens: detectAllergens(`${dish.name} ${dish.description}`),
        dietFlags: ['none'],
        mealFit: MEAL_TYPES,
      };
      void shareDish({
        name: dish.name,
        servingSize: item.serving,
        calories: dish.calories,
        protein: dish.protein,
        carbs: dish.carbs,
        fat: dish.fat,
        description: dish.description,
        origin: 'live',
      });
      addRecentSearch(dish.name);
      setAiOpen(false);
      setAiRecipe('');
      setAiError(null);
      openPortion(item);
      showToast(`${dish.name} estimated by AI — set your portion.`, 'success');
    } catch (error) {
      setAiError(
        error instanceof Error ? error.message : 'Google AI could not estimate that dish.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const logCustomDish = () => {
    const name = query.trim();
    if (name.length < 2) {
      setManualOpen(true);
      setManualError('Type the dish name first.');
      return;
    }
    haptic('success');
    addRecentSearch(name);
    const localHit = fuzzySearchLocalFoods(name, 1)[0];
    const estimate = localHit
      ? {
          calories: localHit.calories,
          protein: localHit.protein,
          carbs: localHit.carbs,
          fat: localHit.fat,
          servingSize: localHit.serving,
        }
      : estimateMacros(name, '');
    addFood({
      name,
      meal,
      serving: estimate.servingSize || '1 serving',
      calories: Math.round(estimate.calories * adjustment.caloriesMultiplier),
      protein: estimate.protein,
      carbs: estimate.carbs,
      fat: Math.round(estimate.fat * adjustment.fatMultiplier * 10) / 10,
      source: 'manual',
    });
    // A custom dish joins the shared catalogue for everyone else.
    void shareDish({
      name,
      servingSize: estimate.servingSize || '1 serving',
      calories: Math.round(estimate.calories * adjustment.caloriesMultiplier),
      protein: estimate.protein,
      carbs: estimate.carbs,
      fat: Math.round(estimate.fat * adjustment.fatMultiplier * 10) / 10,
      description: '',
    });
    showToast(`${name} added to ${meal}.`, 'success');
    router.back();
  };

  const saveManual = () => {
    const name = mName.trim();
    const calories = parseNumber(mCalories);
    if (name.length < 2) {
      setManualError('Add a name for this food.');
      return;
    }
    if (!calories || calories <= 0) {
      setManualError('Enter the calories for one serving.');
      return;
    }
    haptic('success');
    addFood({
      name,
      meal,
      serving: mServing.trim() || '1 serving',
      calories: Math.round(calories * adjustment.caloriesMultiplier),
      protein: parseNumber(mProtein),
      carbs: parseNumber(mCarbs),
      fat: Math.round(parseNumber(mFat) * adjustment.fatMultiplier * 10) / 10,
      source: 'manual',
    });
    // Share the manual entry too, so the next person can one-tap log it.
    void shareDish({
      name,
      servingSize: mServing.trim() || '1 serving',
      calories: Math.round(calories * adjustment.caloriesMultiplier),
      protein: parseNumber(mProtein),
      carbs: parseNumber(mCarbs),
      fat: Math.round(parseNumber(mFat) * adjustment.fatMultiplier * 10) / 10,
      description: '',
    });
    showToast(`${name} added to ${meal}.`, 'success');
    router.back();
  };

  const showNoResults =
    query.trim().length >= 2 &&
    !liveLoading &&
    tieredItems.length === 0 &&
    localResults.length === 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="h2">Log food</AppText>
            <AppText variant="caption" tone="faint">
              Google AI search for any dish, anywhere
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close search"
            onPress={() => router.back()}
            style={styles.close}
          >
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.topBar}>
          <Segmented
            options={MEAL_TYPES.map((type) => ({ label: type, value: type }))}
            value={meal}
            onChange={setMeal}
          />
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Try paneer tikka, pad thai, croissant…"
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            right={
              query.length > 0 ? (
                <Pressable
                  onPress={() => setQuery('')}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  hitSlop={8}
                >
                  <X size={17} color={colors.textMuted} />
                </Pressable>
              ) : (
                <Search size={17} color={colors.textFaint} />
              )
            }
          />

          <Input
            label="Special note / preparation"
            value={prepNote}
            onChangeText={setPrepNote}
            placeholder="less oil, extra ghee, tandoori / air fried…"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.prepRow}
          >
            {PREP_PRESETS.map((preset) => (
              <Pressable
                key={preset}
                onPress={() => setPrepNote(preset)}
                accessibilityRole="button"
                accessibilityLabel={`Apply ${preset}`}
                style={[
                  styles.prepChip,
                  prepNote.trim().toLowerCase() === preset.toLowerCase() && styles.prepChipActive,
                ]}
              >
                <AppText
                  variant="caption"
                  tone={prepNote.trim().toLowerCase() === preset.toLowerCase() ? 'accent' : 'muted'}
                  style={styles.prepChipText}
                >
                  {preset}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
          {adjustment.label ? (
            <View style={styles.prepApplied}>
              <Sparkles size={12} color={colors.accent} />
              <AppText variant="caption" tone="accent">
                {adjustment.label} — calories ×{adjustment.caloriesMultiplier}, fat ×
                {adjustment.fatMultiplier}
              </AppText>
            </View>
          ) : null}

          {query.trim().length >= 2 ? (
            <Pressable
              onPress={logCustomDish}
              accessibilityRole="button"
              accessibilityLabel={`Log ${query.trim()} as a custom dish`}
              style={styles.quickCustom}
            >
              <Plus size={15} color={colors.accent} />
              <AppText variant="caption" tone="accent" style={styles.quickCustomText}>
                Log “{query.trim()}” as a custom dish
              </AppText>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {selectedFood ? (
            <View style={styles.portionCard}>
              <View style={styles.portionHeader}>
                <View style={styles.portionHeaderText}>
                  <AppText variant="label" tone="muted">
                    Quantity &amp; unit
                  </AppText>
                  <AppText variant="caption" tone="faint" numberOfLines={1}>
                    {selectedFood.name}
                  </AppText>
                </View>
                <Pressable
                  onPress={() => setSelectedFood(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Clear selected food"
                  hitSlop={8}
                >
                  <X size={15} color={colors.textMuted} />
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.unitRow}
              >
                {PORTION_UNITS.map((unit) => {
                  const active = unit.key === portionUnit;
                  return (
                    <Pressable
                      key={unit.key}
                      onPress={() => {
                        haptic('light');
                        setPortionUnit(unit.key);
                        setPortionAmount(unit.defaultAmount);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Use ${unit.label}`}
                      style={[styles.unitPill, active && styles.unitPillActive]}
                    >
                      <AppText
                        variant="caption"
                        tone={active ? 'default' : 'muted'}
                        style={[styles.unitPillText, active && styles.unitPillTextActive]}
                      >
                        {unit.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() => stepPortion(-portionDef.step)}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease quantity"
                  style={styles.stepButton}
                >
                  <Minus size={16} color={colors.text} />
                </Pressable>
                <View style={styles.amountWrap}>
                  <TextInput
                    value={formatAmount(portionAmount)}
                    onChangeText={(text) => {
                      const parsed = parseNumber(text);
                      setPortionAmount(parsed > 0 ? Math.round(parsed * 10) / 10 : 0);
                    }}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    style={styles.amountInput}
                    selectionColor={colors.accent}
                    accessibilityLabel="Quantity amount"
                    maxLength={6}
                  />
                  <AppText variant="caption" tone="faint" style={styles.amountHint}>
                    {portionDef.hint}
                  </AppText>
                </View>
                <Pressable
                  onPress={() => stepPortion(portionDef.step)}
                  accessibilityRole="button"
                  accessibilityLabel="Increase quantity"
                  style={styles.stepButton}
                >
                  <Plus size={16} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.macroPreview}>
                <View style={styles.macroPreviewItem}>
                  <AppText variant="h3" style={styles.macroPreviewValue}>
                    {portionCalories}
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    kcal
                  </AppText>
                </View>
                <View style={styles.macroPreviewItem}>
                  <AppText variant="small" style={styles.macroPreviewValue}>
                    {portionProtein}g
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    Protein
                  </AppText>
                </View>
                <View style={styles.macroPreviewItem}>
                  <AppText variant="small" style={styles.macroPreviewValue}>
                    {portionCarbs}g
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    Carbs
                  </AppText>
                </View>
                <View style={styles.macroPreviewItem}>
                  <AppText variant="small" style={styles.macroPreviewValue}>
                    {portionFat}g
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    Fat
                  </AppText>
                </View>
              </View>

              <Button
                label={`Add ${portionLabel} to ${meal}`}
                onPress={logSelectedFood}
                disabled={portionAmount <= 0}
                icon={<Plus size={16} color={colors.onAccent} />}
                size="md"
              />
            </View>
          ) : null}

          {aiOpen ? (
            <View style={styles.aiCard}>
              <View style={styles.aiHeader}>
                <View style={styles.aiIcon}>
                  <ChefHat size={17} color={colors.accent} />
                </View>
                <View style={styles.aiHeaderText}>
                  <AppText variant="h3">Explain dish / recipe to AI</AppText>
                  <AppText variant="caption" tone="faint">
                    Tell Gemini the ingredients and it estimates the macros per bowl
                  </AppText>
                </View>
                <Pressable
                  onPress={() => {
                    setAiOpen(false);
                    setAiError(null);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Close AI recipe estimator"
                  hitSlop={8}
                >
                  <X size={16} color={colors.textMuted} />
                </Pressable>
              </View>
              <Input
                label="Dish name"
                value={aiName}
                onChangeText={setAiName}
                placeholder="Nimona"
                autoCapitalize="words"
              />
              <Input
                label="Main ingredients / preparation"
                value={aiRecipe}
                onChangeText={setAiRecipe}
                placeholder="Green peas paste cooked with potatoes, mustard oil and spices"
                autoCapitalize="none"
                multiline
              />
              {aiError ? (
                <View style={styles.aiError}>
                  <AlertCircle size={14} color={colors.danger} />
                  <AppText variant="caption" tone="danger" style={styles.aiErrorText}>
                    {aiError}
                  </AppText>
                </View>
              ) : null}
              <Button
                label={aiLoading ? 'Estimating…' : 'Estimate with AI'}
                onPress={runAiEstimate}
                loading={aiLoading}
                disabled={aiLoading}
                icon={<Sparkles size={16} color={colors.onAccent} />}
              />
            </View>
          ) : null}
          {manualOpen ? (            <View style={styles.manualCard}>
              <View style={styles.manualHeader}>
                <View style={styles.manualIcon}>
                  <PenLine size={17} color={colors.accent} />
                </View>
                <View style={styles.manualHeaderText}>
                  <AppText variant="h3">Manual entry</AppText>
                  <AppText variant="caption" tone="faint">
                    Add the macros from a label or your best estimate
                  </AppText>
                </View>
              </View>
              <View style={styles.manualFields}>
                <Input
                  label="Food name"
                  value={mName}
                  onChangeText={setMName}
                  placeholder="Homemade chicken curry"
                />
                <Input
                  label="Serving"
                  value={mServing}
                  onChangeText={setMServing}
                  placeholder="1 bowl (350 g)"
                />
                <Input
                  label="Calories"
                  value={mCalories}
                  onChangeText={setMCalories}
                  placeholder="450"
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                />
                <View style={styles.macroFields}>
                  <Input
                    label="Protein (g)"
                    value={mProtein}
                    onChangeText={setMProtein}
                    placeholder="30"
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    containerStyle={styles.macroField}
                  />
                  <Input
                    label="Carbs (g)"
                    value={mCarbs}
                    onChangeText={setMCarbs}
                    placeholder="40"
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    containerStyle={styles.macroField}
                  />
                  <Input
                    label="Fat (g)"
                    value={mFat}
                    onChangeText={setMFat}
                    placeholder="12"
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    containerStyle={styles.macroField}
                  />
                </View>
                {manualError ? (
                  <AppText variant="small" tone="danger">
                    {manualError}
                  </AppText>
                ) : null}
                <View style={styles.manualActions}>
                  <Button
                    label="Add to log"
                    onPress={saveManual}
                    icon={<Plus size={16} color={colors.onAccent} />}
                    style={styles.manualButton}
                  />
                  <Button
                    label="Cancel"
                    onPress={() => {
                      setManualOpen(false);
                      setManualError('');
                    }}
                    variant="ghost"
                    style={styles.manualCancel}
                  />
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.helpCard}>
              <AppText variant="label" tone="muted">
                Can’t find it?
              </AppText>
              <Pressable
                onPress={openAiEstimator}
                style={styles.helpRow}
                accessibilityRole="button"
                accessibilityLabel="Explain dish or recipe to AI"
              >
                <View style={styles.helpIcon}>
                  <ChefHat size={16} color={colors.accent} />
                </View>
                <View style={styles.manualPromptText}>
                  <AppText variant="small" style={styles.manualPromptTitle}>
                    Explain dish / recipe to AI
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    Describe the ingredients — Gemini estimates the macros per bowl
                  </AppText>
                </View>
                <Sparkles size={15} color={colors.accent} />
              </Pressable>
              <Pressable
                onPress={() => {
                  haptic('light');
                  setManualOpen(true);
                }}
                style={styles.helpRow}
                accessibilityRole="button"
                accessibilityLabel="Add food manually"
              >
                <View style={styles.helpIcon}>
                  <PenLine size={16} color={colors.textMuted} />
                </View>
                <View style={styles.manualPromptText}>
                  <AppText variant="small" style={styles.manualPromptTitle}>
                    Add it manually
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    Enter your own calories and macros — never get stuck
                  </AppText>
                </View>
              </Pressable>
            </View>
          )}

          {!query.trim() && favorites.length > 0 ? (
            <>
              <View style={styles.sectionHeader}>
                <View style={styles.globalTitle}>
                  <Star size={15} color={colors.accent} fill={colors.accent} />
                  <AppText variant="h3">Favorites</AppText>
                </View>
                <AppText variant="caption" tone="faint">
                  {favorites.length} saved
                </AppText>
              </View>
              <View style={styles.resultList}>
                {favorites.map((item) => (
                  <FoodRow
                    key={item.id}
                    item={item}
                    favorite
                    onPress={() => openPortion(item)}
                    onToggleFavorite={() => toggleFavorite(item)}
                  />
                ))}
              </View>
            </>
          ) : null}

          {!query.trim() && recent.length > 0 ? (
            <View style={styles.recentBlock}>
              <AppText variant="label" tone="muted" style={styles.recentLabel}>
                Recent searches
              </AppText>
              <View style={styles.recentWrap}>
                {recent.map((term) => (
                  <Pressable
                    key={term}
                    onPress={() => setQuery(term)}
                    accessibilityRole="button"
                    accessibilityLabel={`Search ${term}`}
                    style={styles.recentChip}
                  >
                    <Clock size={12} color={colors.textFaint} />
                    <AppText variant="caption" tone="muted" style={styles.recentChipText}>
                      {term}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.sectionHeader}>
            <AppText variant="h3">
              {query.trim() ? 'Your matches' : 'Popular foods'}
            </AppText>
            <AppText variant="caption" tone="faint">
              {popularLocal.length} local
            </AppText>
          </View>

          {popularLocal.length === 0 && query.trim().length >= 2 ? (
            <View style={styles.inlineEmpty}>
              <AppText variant="small" tone="muted">
                No local match for “{query.trim()}”. Check the live web results below.
              </AppText>
            </View>
          ) : (
            <View style={styles.resultList}>
              {popularLocal.map((item) => (
                <FoodRow
                  key={item.id}
                  item={item}
                  favorite={favoriteIds.has(item.id)}
                  onPress={() => openPortion(item)}
                  onToggleFavorite={() => toggleFavorite(item)}
                />
              ))}
            </View>
          )}

          {query.trim().length >= 2 ? (
            <>
              <View style={styles.sectionHeader}>
                <View style={styles.globalTitle}>
                  <Users size={15} color={colors.accent} />
                  <AppText variant="h3">Shared by the community</AppText>
                </View>
                <AppText variant="caption" tone="faint">
                  {liveLoading ? 'Searching with Google AI…' : `${tierCounts.shared} in the cloud`}
                </AppText>
              </View>

              {!liveLoading && sharedItems.length > 0 ? (
                <View style={styles.resultList}>
                  {sharedItems.map((item) => (
                    <FoodRow
                      key={item.id}
                      item={item}
                      favorite={favoriteIds.has(item.id)}
                      onPress={() => openPortion(item)}
                      onToggleFavorite={() => toggleFavorite(item)}
                    />
                  ))}
                </View>
              ) : null}

              {!liveLoading && sharedItems.length === 0 ? (
                <View style={styles.inlineEmpty}>
                  <AppText variant="small" tone="muted">
                    Nothing shared for “{query.trim()}” yet — it will be added the
                    moment you log it.
                  </AppText>
                </View>
              ) : null}

              {!liveLoading && deviceItems.length > 0 ? (
                <>
                  <View style={styles.sectionHeader}>
                    <View style={styles.globalTitle}>
                      <Smartphone size={15} color={colors.info} />
                      <AppText variant="h3">Saved on this device</AppText>
                    </View>
                    <AppText variant="caption" tone="faint">
                      {deviceItems.length} cached
                    </AppText>
                  </View>
                  <View style={styles.resultList}>
                    {deviceItems.map((item) => (
                      <FoodRow
                        key={item.id}
                        item={item}
                        favorite={favoriteIds.has(item.id)}
                        onPress={() => openPortion(item)}
                        onToggleFavorite={() => toggleFavorite(item)}
                      />
                    ))}
                  </View>
                </>
              ) : null}

              <View style={styles.sectionHeader}>
                <View style={styles.globalTitle}>
                  <Globe2 size={15} color={colors.info} />
                  <AppText variant="h3">Google AI results</AppText>
                </View>
                <AppText variant="caption" tone="faint">
                  {liveLoading ? 'Searching with Google AI…' : `${webItems.length} found`}
                </AppText>
              </View>

              {liveLoading ? (
                <View style={styles.aiLoadingRow}>
                  <ActivityIndicator size="small" color={colors.accent} />
                  <AppText variant="caption" tone="muted">
                    Searching with Google AI…
                  </AppText>
                </View>
              ) : null}

              {liveLoading ? (
                <View style={styles.resultList}>
                  {[0, 1, 2].map((i) => (
                    <View key={i} style={styles.skeletonRow}>
                      <Skeleton width={40} height={40} borderRadius={12} />
                      <View style={styles.skeletonText}>
                        <Skeleton width="70%" height={13} />
                        <Skeleton width="45%" height={11} />
                      </View>
                      <Skeleton width={48} height={16} />
                    </View>
                  ))}
                </View>
              ) : null}

              {!liveLoading && webItems.length > 0 ? (
                <View style={styles.resultList}>
                  {webItems.map((item) => (
                    <FoodRow
                      key={item.id}
                      item={item}
                      favorite={favoriteIds.has(item.id)}
                      onPress={() => openPortion(item)}
                      onToggleFavorite={() => toggleFavorite(item)}
                    />
                  ))}
                </View>
              ) : null}

              {!liveLoading && searchError ? (
                <View style={styles.offlineNote}>
                  <AlertCircle size={16} color={colors.danger} />
                  <View style={styles.offlineText}>
                    <AppText variant="small" tone="danger">
                      Google AI search failed
                    </AppText>
                    <AppText variant="caption" tone="faint" style={styles.offlineBody}>
                      {searchError}
                    </AppText>
                  </View>
                </View>
              ) : null}

              {!liveLoading &&
              !searchError &&
              query.trim().length >= 2 &&
              tieredItems.length === 0 ? (
                <Pressable
                  onPress={openAiEstimator}
                  accessibilityRole="button"
                  accessibilityLabel="Explain this dish to AI"
                  style={styles.aiNudge}
                >
                  <ChefHat size={16} color={colors.accent} />
                  <View style={styles.manualPromptText}>
                    <AppText variant="small" style={styles.manualPromptTitle}>
                      Regional dish? Explain it to AI
                    </AppText>
                    <AppText variant="caption" tone="faint">
                      Add the ingredients of “{query.trim()}” and Gemini estimates it
                    </AppText>
                  </View>
                  <Sparkles size={15} color={colors.accent} />
                </Pressable>
              ) : null}

              {showNoResults ? (
                <View style={styles.noResults}>
                  <AppText variant="small" tone="muted" style={styles.noResultsText}>
                    Nothing found for “{query.trim()}” yet. Log it as a custom dish so
                    your day stays on track.
                  </AppText>
                  <View style={styles.noResultsActions}>
                    <Button
                      label="Explain recipe to AI"
                      onPress={openAiEstimator}
                      icon={<ChefHat size={15} color={colors.onAccent} />}
                      fullWidth={false}
                    />
                    <Button
                      label="Log custom dish"
                      variant="secondary"
                      size="sm"
                      onPress={logCustomDish}
                      icon={<Plus size={15} color={colors.text} />}
                      fullWidth={false}
                    />
                    <Button
                      label="Add macros"
                      variant="secondary"
                      size="sm"
                      fullWidth={false}
                      onPress={() => setManualOpen(true)}
                      icon={<PenLine size={15} color={colors.text} />}
                    />
                  </View>
                </View>
              ) : null}
            </>
          ) : null}

          <AppText variant="caption" tone="faint" style={styles.footnote}>
            Results come from your device, the shared community database, and a
            live Google AI search. Anything you log is saved on your device and
            shared with the community. Values are per serving and may vary by
            recipe.
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FoodRow({
  item,
  favorite,
  onPress,
  onToggleFavorite,
}: {
  item: FoodItem;
  favorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
}) {
  const isLive = item.source === 'live';
  const isShared = item.source === 'shared';
  const badge = isShared
    ? 'SHARED'
    : isLive
      ? (item.origin ?? 'WEB')
      : item.origin && item.origin !== 'LOCAL'
        ? item.origin
        : 'LOCAL';
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Log ${item.name}, ${item.calories} calories`}
        style={({ pressed }) => [styles.rowMain, pressed && styles.rowPressed]}
      >
        <View
          style={[
            styles.rowBadge,
            isLive && styles.rowBadgeLive,
            isShared && styles.rowBadgeShared,
          ]}
        >
          <AppText
            variant="caption"
            tone={isLive || isShared ? 'accent' : 'muted'}
            style={styles.rowBadgeText}
          >
            {badge}
          </AppText>
        </View>
        <View style={styles.rowText}>
          <AppText variant="small" style={styles.rowName} numberOfLines={1}>
            {item.name}
          </AppText>
          <AppText variant="caption" tone="faint" numberOfLines={1}>
            {item.brand ? `${item.brand} · ` : ''}
            {item.serving}
          </AppText>
          <AppText variant="caption" tone="muted" style={styles.rowMacros}>
            {item.protein}P · {item.carbs}C · {item.fat}F
          </AppText>
          {item.description ? (
            <AppText variant="caption" tone="faint" style={styles.rowDescription} numberOfLines={2}>
              {item.description}
            </AppText>
          ) : null}
        </View>
        <View style={styles.rowRight}>
          <AppText variant="h3" style={styles.rowKcal}>
            {item.calories}
          </AppText>
          <AppText variant="caption" tone="faint">
            kcal
          </AppText>
        </View>
        <View style={styles.rowAdd}>
          <Plus size={16} color={colors.accent} />
        </View>
      </Pressable>
      <Pressable
        onPress={onToggleFavorite}
        accessibilityRole="button"
        accessibilityState={{ selected: favorite }}
        accessibilityLabel={favorite ? `Remove ${item.name} from favorites` : `Save ${item.name} to favorites`}
        hitSlop={6}
        style={styles.starButton}
      >
        <Star
          size={16}
          color={favorite ? colors.accent : colors.textFaint}
          fill={favorite ? colors.accent : 'transparent'}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    gap: spacing.md,
  },
  headerText: { gap: 2, flex: 1 },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    paddingHorizontal: layout.screenPadding,
    gap: spacing.md,
    paddingBottom: spacing.md,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  prepRow: { gap: spacing.sm, paddingRight: spacing.lg },
  prepChip: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  prepChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: 'rgba(255,107,0,0.4)',
  },
  prepChipText: { fontWeight: '600' },
  prepApplied: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  portionCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  portionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  portionHeaderText: { flex: 1, gap: 1 },
  unitRow: { gap: spacing.xs, paddingRight: spacing.md },
  unitPill: {
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unitPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  unitPillText: { fontWeight: '600' },
  unitPillTextActive: { color: colors.onAccent, fontWeight: '700' },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountWrap: { flex: 1, alignItems: 'center', gap: 2 },
  amountInput: {
    width: '100%',
    textAlign: 'center',
    color: colors.text,
    fontSize: font.h2,
    fontWeight: '800',
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: spacing.sm,
    outlineStyle: 'none',
    fontVariant: ['tabular-nums'],
  } as never,
  amountHint: { fontSize: 10 },
  macroPreview: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  macroPreviewItem: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.cardAlt,
  },
  macroPreviewValue: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  quickCustom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.35)',
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    alignSelf: 'flex-start',
  },
  quickCustomText: { fontWeight: '700' },
  scroll: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: 280,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  manualPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  manualPromptText: { flex: 1, gap: 1 },
  manualPromptTitle: { fontWeight: '700' },
  helpCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  helpIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.35)',
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  aiIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiHeaderText: { flex: 1, gap: 1 },
  aiError: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  aiErrorText: { flex: 1, lineHeight: 16 },
  aiNudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.35)',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  manualCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.28)',
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  manualHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  manualIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualHeaderText: { flex: 1, gap: 1 },
  manualFields: { gap: spacing.md },
  macroFields: { flexDirection: 'row', gap: spacing.sm },
  macroField: { flex: 1 },
  manualActions: { flexDirection: 'row', gap: spacing.sm },
  manualButton: { flex: 1 },
  manualCancel: { width: 100, flexGrow: 0 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  globalTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  resultList: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 74,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.sm,
  },
  rowPressed: { opacity: 0.7 },
  starButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentBlock: { marginBottom: spacing.md },
  recentLabel: { marginBottom: spacing.sm, marginLeft: 2 },
  recentWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: 7,
    paddingHorizontal: spacing.md,
  },
  recentChipText: { fontWeight: '600' },
  rowBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBadgeLive: { backgroundColor: 'rgba(255,107,0,0.14)' },
  rowBadgeShared: { backgroundColor: 'rgba(90,160,255,0.16)' },
  rowBadgeText: { fontSize: 8, fontWeight: '800', letterSpacing: 0.4 },
  rowText: { flex: 1, gap: 1 },
  rowName: { fontWeight: '700' },
  rowMacros: { fontSize: 10 },
  rowDescription: { fontSize: 10, lineHeight: 14, marginTop: 2 },
  rowRight: { alignItems: 'flex-end', gap: 0 },
  rowKcal: { fontVariant: ['tabular-nums'], fontSize: 17 },
  rowAdd: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  skeletonText: { flex: 1, gap: spacing.xs },
  inlineEmpty: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  aiLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  offlineNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  offlineText: { flex: 1, gap: 2 },
  offlineBody: { lineHeight: 17 },
  noResults: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  noResultsText: { textAlign: 'center', lineHeight: 20 },
  noResultsActions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
  footnote: {
    marginTop: spacing.xl,
    textAlign: 'center',
    lineHeight: 16,
    fontSize: font.tiny,
  },
});
