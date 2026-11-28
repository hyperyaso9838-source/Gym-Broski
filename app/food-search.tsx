import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Star,
  X,
} from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { colors, font, layout, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Segmented } from '@/components/Segmented';
import { Skeleton } from '@/components/Skeleton';
import { searchGlobalFoods, searchLocalFoods } from '@/lib/foodDb';
import { FoodItem, MEAL_TYPES, MealType } from '@/lib/types';
import { haptic } from '@/lib/haptics';
import { parseNumber } from '@/lib/utils';

function defaultMeal(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'Breakfast';
  if (hour < 16) return 'Lunch';
  if (hour < 21) return 'Dinner';
  return 'Snacks';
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
  const [globalResults, setGlobalResults] = useState<FoodItem[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [manualError, setManualError] = useState('');
  const [mName, setMName] = useState('');
  const [mServing, setMServing] = useState('1 serving');
  const [mCalories, setMCalories] = useState('');
  const [mProtein, setMProtein] = useState('');
  const [mCarbs, setMCarbs] = useState('');
  const [mFat, setMFat] = useState('');
  const requestId = useRef(0);

  const localResults = useMemo(() => searchLocalFoods(query, 18), [query]);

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

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setGlobalResults([]);
      setGlobalError('');
      setGlobalLoading(false);
      return;
    }
    const id = requestId.current + 1;
    requestId.current = id;
    setGlobalLoading(true);
    setGlobalError('');
    const timer = setTimeout(async () => {
      try {
        const results = await searchGlobalFoods(trimmed);
        if (requestId.current !== id) return;
        setGlobalResults(results);
      } catch {
        if (requestId.current !== id) return;
        setGlobalError(
          'Global lookup is unavailable right now. Your local matches still work — or add it manually below.'
        );
        setGlobalResults([]);
      } finally {
        if (requestId.current === id) setGlobalLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [query]);

  const remoteFiltered = useMemo(() => {
    const localNames = new Set(localResults.map((item) => item.name.toLowerCase()));
    return globalResults
      .filter((item) => !localNames.has(item.name.toLowerCase()))
      .slice(0, 8);
  }, [globalResults, localResults]);

  const logItem = (item: FoodItem) => {
    haptic('success');
    addRecentSearch(query.trim() || item.name);
    addFood({
      name: item.name,
      meal,
      serving: item.serving,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      source: item.source,
    });
    showToast(`${item.name} added to ${meal}.`, 'success');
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
      calories,
      protein: parseNumber(mProtein),
      carbs: parseNumber(mCarbs),
      fat: parseNumber(mFat),
      source: 'manual',
    });
    showToast(`${name} added to ${meal}.`, 'success');
    router.back();
  };

  const showNoResults =
    query.trim().length >= 2 &&
    !globalLoading &&
    !globalError &&
    localResults.length === 0 &&
    remoteFiltered.length === 0;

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
              Search any dish from anywhere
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
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {manualOpen ? (
            <View style={styles.manualCard}>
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
                No local match for “{query.trim()}”. Check the global results below.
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
                  <Globe2 size={15} color={colors.info} />
                  <AppText variant="h3">Global database</AppText>
                </View>
                <AppText variant="caption" tone="faint">
                  {globalLoading ? 'Searching…' : `${remoteFiltered.length} found`}
                </AppText>
              </View>

              {globalLoading ? (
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

              {globalError ? (
                <View style={styles.errorCard}>
                  <AlertCircle size={18} color={colors.fat} />
                  <View style={styles.errorText}>
                    <AppText variant="small" tone="default">
                      Global search is taking a break
                    </AppText>
                    <AppText variant="caption" tone="muted" style={styles.errorBody}>
                      {globalError}
                    </AppText>
                  </View>
                </View>
              ) : null}

              {!globalLoading && remoteFiltered.length > 0 ? (
                <View style={styles.resultList}>
                  {remoteFiltered.map((item) => (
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

              {showNoResults ? (
                <View style={styles.noResults}>
                  <AppText variant="small" tone="muted" style={styles.noResultsText}>
                    No results for “{query.trim()}” anywhere yet. Add it manually so
                    your day stays on track.
                  </AppText>
                  {!manualOpen ? (
                    <Button
                      label="Add manually"
                      variant="secondary"
                      size="sm"
                      fullWidth={false}
                      onPress={() => setManualOpen(true)}
                      icon={<PenLine size={15} color={colors.text} />}
                    />
                  ) : null}
                </View>
              ) : null}
            </>
          ) : null}

          <AppText variant="caption" tone="faint" style={styles.footnote}>
            Values are per serving. Global results come from Open Food Facts and may
            vary by brand.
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
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Log ${item.name}, ${item.calories} calories`}
        style={({ pressed }) => [styles.rowMain, pressed && styles.rowPressed]}
      >
        <View style={[styles.rowBadge, item.source === 'global' && styles.rowBadgeGlobal]}>
          <AppText variant="caption" tone="accent" style={styles.rowBadgeText}>
            {item.source === 'global' ? 'WEB' : 'LOCAL'}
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
    borderColor: 'rgba(201,245,63,0.28)',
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
  rowBadgeGlobal: { backgroundColor: 'rgba(139,155,255,0.12)' },
  rowBadgeText: { fontSize: 8, fontWeight: '800', letterSpacing: 0.4 },
  rowText: { flex: 1, gap: 1 },
  rowName: { fontWeight: '700' },
  rowMacros: { fontSize: 10 },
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
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: 'rgba(255,206,92,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,206,92,0.22)',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { flex: 1, gap: 2 },
  errorBody: { lineHeight: 17 },
  noResults: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  noResultsText: { textAlign: 'center', lineHeight: 20 },
  footnote: {
    marginTop: spacing.xl,
    textAlign: 'center',
    lineHeight: 16,
    fontSize: font.tiny,
  },
});
