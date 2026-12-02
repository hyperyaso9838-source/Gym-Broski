import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AlertCircle,
  Clock,
  Globe2,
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
  const [liveOffline, setLiveOffline] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualError, setManualError] = useState('');
  const [mName, setMName] = useState('');
  const [mServing, setMServing] = useState('1 serving');
  const [mCalories, setMCalories] = useState('');
  const [mProtein, setMProtein] = useState('');
  const [mCarbs, setMCarbs] = useState('');
  const [mFat, setMFat] = useState('');
  const requestId = useRef(0);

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
   * Searches the two crowd-sourced tiers — the local device store and the
   * shared Supabase cloud — and only falls through to the live internet
   * lookup when those come up short. Never surfaces an error: offline simply
   * means fewer rows.
   */
  const runTieredSearch = useCallback(async (term: string) => {
    const id = requestId.current + 1;
    requestId.current = id;
    setLiveLoading(true);
    setLiveOffline(false);
    try {
      const found = await searchFoodsTiered(term);
      if (requestId.current !== id) return;
      setTiered(found.results);
      setTierCounts(found.counts);
      setLiveOffline(found.results.length === 0);
    } catch {
      if (requestId.current !== id) return;
      setTiered([]);
      setLiveOffline(true);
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
      setLiveOffline(false);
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
   * they can be logged with one tap. Rows that carry no macros (a Wikipedia
   * summary, a community entry without numbers) get realistic per-serving
   * values from the shared estimator.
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
    () => tieredItems.filter((item) => item.tier === 'local'),
    [tieredItems]
  );

  const sharedItems = useMemo(
    () => tieredItems.filter((item) => item.tier === 'shared'),
    [tieredItems]
  );

  const webItems = useMemo(
    () => tieredItems.filter((item) => item.tier === 'live'),
    [tieredItems]
  );

  const logItem = (item: FoodItem) => {
    const calories = Math.round(item.calories * adjustment.caloriesMultiplier);
    const fat = Math.round(item.fat * adjustment.fatMultiplier * 10) / 10;
    haptic('success');
    addRecentSearch(query.trim() || item.name);
    addFood({
      name: item.name,
      meal,
      serving: item.serving,
      calories,
      protein: item.protein,
      carbs: item.carbs,
      fat,
      source: item.source,
    });
    // Share anything that came from the crowd-sourced tiers so the next
    // person searching for it finds it instantly.
    if (item.tier === 'shared' || item.tier === 'live') {
      void shareDish({
        name: item.name,
        servingSize: item.serving,
        calories,
        protein: item.protein,
        carbs: item.carbs,
        fat,
        description: item.description,
      });
    }
    showToast(
      adjustment.label
        ? `${item.name} added to ${meal} (${adjustment.label}).`
        : `${item.name} added to ${meal}.`,
      'success'
    );
    router.back();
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
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="h2">Log food</AppText>
            <AppText variant="caption" tone="faint">
              Live web lookup for any dish, anywhere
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
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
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
            <Pressable
              onPress={() => {
                haptic('light');
                setManualOpen(true);
              }}
              style={styles.manualPrompt}
              accessibilityRole="button"
              accessibilityLabel="Add food manually"
            >
              <PenLine size={16} color={colors.accent} />
              <View style={styles.manualPromptText}>
                <AppText variant="small" style={styles.manualPromptTitle}>
                  Can’t find it? Add it manually
                </AppText>
                <AppText variant="caption" tone="faint">
                  Enter your own calories and macros — never get stuck
                </AppText>
              </View>
            </Pressable>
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
                    onPress={() => logItem(item)}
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
                  onPress={() => logItem(item)}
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
                  {liveLoading ? 'Searching…' : `${tierCounts.shared} in the cloud`}
                </AppText>
              </View>

              {!liveLoading && sharedItems.length > 0 ? (
                <View style={styles.resultList}>
                  {sharedItems.map((item) => (
                    <FoodRow
                      key={item.id}
                      item={item}
                      favorite={favoriteIds.has(item.id)}
                      onPress={() => logItem(item)}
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
                        onPress={() => logItem(item)}
                        onToggleFavorite={() => toggleFavorite(item)}
                      />
                    ))}
                  </View>
                </>
              ) : null}

              <View style={styles.sectionHeader}>
                <View style={styles.globalTitle}>
                  <Globe2 size={15} color={colors.info} />
                  <AppText variant="h3">Live web results</AppText>
                </View>
                <AppText variant="caption" tone="faint">
                  {liveLoading ? 'Searching…' : `${webItems.length} found`}
                </AppText>
              </View>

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
                      onPress={() => logItem(item)}
                      onToggleFavorite={() => toggleFavorite(item)}
                    />
                  ))}
                </View>
              ) : null}

              {!liveLoading && liveOffline ? (
                <View style={styles.offlineNote}>
                  <AlertCircle size={16} color={colors.textMuted} />
                  <View style={styles.offlineText}>
                    <AppText variant="small" tone="muted">
                      Working offline — showing saved dishes
                    </AppText>
                    <AppText variant="caption" tone="faint" style={styles.offlineBody}>
                      Your device already knows 150+ global and Indian dishes, plus
                      everything the community has shared. Log a custom dish below
                      to keep going.
                    </AppText>
                  </View>
                </View>
              ) : null}

              {showNoResults ? (
                <View style={styles.noResults}>
                  <AppText variant="small" tone="muted" style={styles.noResultsText}>
                    Nothing found for “{query.trim()}” yet. Log it as a custom dish so
                    your day stays on track.
                  </AppText>
                  <View style={styles.noResultsActions}>
                    <Button
                      label="Log custom dish"
                      onPress={logCustomDish}
                      icon={<Plus size={15} color={colors.onAccent} />}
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
            Results come from your device, the shared community database and a live
            web lookup (AI, Wikipedia and TheMealDB). Anything you log is saved on
            your device and shared with the community. Values are per serving and
            may vary by recipe.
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
    paddingBottom: spacing.xxxl,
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
