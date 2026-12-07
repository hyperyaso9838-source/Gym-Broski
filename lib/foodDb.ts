import { Allergy, DietPref, FoodItem, MealType } from './types';
import { EXTRA_FOOD_SEEDS } from './foodDbExtra';
import {
  INDIAN_FOOD_SEEDS,
  canonicalizeFoodText,
} from '../data/indianFoods';

function flags(...diets: Exclude<DietPref, 'none'>[]): DietPref[] {
  return ['none', ...diets];
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

interface Seed {
  name: string;
  brand?: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: string;
  allergens: Allergy[];
  dietFlags: DietPref[];
  mealFit: MealType[];
}

const SEEDS: Seed[] = [
  { name: 'Oatmeal with Berries', serving: '1 bowl (250 g)', calories: 320, protein: 11, carbs: 54, fat: 7, category: 'Breakfast', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast'] },
  { name: 'Greek Yogurt Parfait', serving: '1 cup (220 g)', calories: 280, protein: 20, carbs: 32, fat: 8, category: 'Breakfast', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Scrambled Eggs on Toast', serving: '2 eggs + 1 slice', calories: 340, protein: 20, carbs: 24, fat: 18, category: 'Breakfast', allergens: ['gluten', 'eggs', 'dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast'] },
  { name: 'Avocado Toast', serving: '1 slice', calories: 290, protein: 8, carbs: 30, fat: 16, category: 'Breakfast', allergens: ['gluten'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Protein Smoothie', serving: '1 glass (400 ml)', calories: 350, protein: 30, carbs: 40, fat: 8, category: 'Breakfast', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Banana Oat Pancakes', serving: '3 pancakes', calories: 360, protein: 12, carbs: 58, fat: 9, category: 'Breakfast', allergens: ['gluten', 'eggs', 'dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast'] },
  { name: 'Tofu Scramble', serving: '1 plate (250 g)', calories: 300, protein: 22, carbs: 18, fat: 16, category: 'Breakfast', allergens: ['soy'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast'] },
  { name: 'Chia Pudding', serving: '1 bowl (220 g)', calories: 250, protein: 8, carbs: 26, fat: 13, category: 'Breakfast', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Peanut Butter Toast', serving: '1 slice', calories: 320, protein: 12, carbs: 32, fat: 16, category: 'Breakfast', allergens: ['gluten', 'nuts'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Fresh Fruit Bowl', serving: '1 bowl (300 g)', calories: 150, protein: 2, carbs: 38, fat: 1, category: 'Breakfast', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Turkey Egg Wrap', serving: '1 wrap', calories: 380, protein: 28, carbs: 32, fat: 15, category: 'Breakfast', allergens: ['gluten', 'eggs'], dietFlags: flags('halal'), mealFit: ['Breakfast', 'Lunch'] },
  { name: 'Cottage Cheese Bowl', serving: '1 bowl (200 g)', calories: 220, protein: 24, carbs: 12, fat: 8, category: 'Breakfast', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },

  { name: 'Grilled Chicken Salad', serving: '1 bowl (400 g)', calories: 420, protein: 38, carbs: 22, fat: 20, category: 'Salad', allergens: [], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Rice Bowl', serving: '1 bowl (450 g)', calories: 560, protein: 42, carbs: 62, fat: 14, category: 'Bowl', allergens: [], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Salmon Rice Bowl', serving: '1 bowl (450 g)', calories: 620, protein: 38, carbs: 58, fat: 24, category: 'Bowl', allergens: ['fish'], dietFlags: flags('pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Tuna Sandwich', serving: '1 sandwich', calories: 420, protein: 30, carbs: 42, fat: 14, category: 'Sandwich', allergens: ['gluten', 'fish', 'eggs'], dietFlags: flags('pescatarian'), mealFit: ['Lunch'] },
  { name: 'Paneer Tikka', serving: '1 plate (200 g)', calories: 330, protein: 20, carbs: 12, fat: 22, category: 'Indian', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Butter Chicken', serving: '1 bowl (300 g)', calories: 490, protein: 34, carbs: 18, fat: 32, category: 'Indian', allergens: ['dairy'], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Biryani', serving: '1 plate (400 g)', calories: 610, protein: 32, carbs: 78, fat: 18, category: 'Indian', allergens: ['dairy'], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Dal Tadka with Rice', serving: '1 bowl (400 g)', calories: 450, protein: 18, carbs: 68, fat: 12, category: 'Indian', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chana Masala', serving: '1 bowl (350 g)', calories: 380, protein: 18, carbs: 52, fat: 12, category: 'Indian', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Tikka Masala', serving: '1 bowl (300 g)', calories: 490, protein: 34, carbs: 20, fat: 30, category: 'Indian', allergens: ['dairy'], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Shawarma Bowl', serving: '1 bowl (450 g)', calories: 560, protein: 40, carbs: 50, fat: 22, category: 'Middle Eastern', allergens: ['dairy', 'gluten'], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Falafel Wrap', serving: '1 wrap', calories: 520, protein: 18, carbs: 62, fat: 22, category: 'Middle Eastern', allergens: ['gluten'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Hummus with Pita', serving: '1 plate', calories: 380, protein: 14, carbs: 46, fat: 16, category: 'Middle Eastern', allergens: ['gluten'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Snacks'] },

  { name: 'Pad Thai', serving: '1 plate (350 g)', calories: 750, protein: 30, carbs: 90, fat: 30, category: 'Thai', allergens: ['eggs', 'nuts', 'fish'], dietFlags: flags('pescatarian'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Satay', serving: '4 skewers', calories: 420, protein: 34, carbs: 18, fat: 24, category: 'Thai', allergens: ['nuts', 'soy'], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Ramen', serving: '1 bowl (500 ml)', calories: 560, protein: 24, carbs: 76, fat: 18, category: 'Japanese', allergens: ['gluten', 'eggs', 'pork'], dietFlags: flags(), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Salmon Sushi Roll', serving: '6 pieces', calories: 350, protein: 18, carbs: 52, fat: 8, category: 'Japanese', allergens: ['fish', 'soy'], dietFlags: flags('pescatarian'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Veggie Sushi Roll', serving: '6 pieces', calories: 290, protein: 8, carbs: 52, fat: 6, category: 'Japanese', allergens: ['soy'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Katsu Curry', serving: '1 plate (450 g)', calories: 700, protein: 34, carbs: 82, fat: 26, category: 'Japanese', allergens: ['gluten', 'eggs'], dietFlags: flags('halal'), mealFit: ['Dinner'] },
  { name: 'Bibimbap', serving: '1 bowl (450 g)', calories: 560, protein: 24, carbs: 72, fat: 18, category: 'Korean', allergens: ['eggs', 'soy', 'beef'], dietFlags: flags(), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Pho', serving: '1 bowl (500 ml)', calories: 450, protein: 28, carbs: 58, fat: 10, category: 'Vietnamese', allergens: ['beef'], dietFlags: flags(), mealFit: ['Lunch', 'Dinner'] },

  { name: 'Beef Tacos', serving: '2 tacos', calories: 480, protein: 28, carbs: 40, fat: 22, category: 'Mexican', allergens: ['dairy', 'gluten', 'beef'], dietFlags: flags(), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Tacos', serving: '2 tacos', calories: 440, protein: 30, carbs: 38, fat: 18, category: 'Mexican', allergens: ['dairy', 'gluten'], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Burrito', serving: '1 burrito', calories: 700, protein: 32, carbs: 80, fat: 26, category: 'Mexican', allergens: ['gluten', 'dairy'], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Cheese Quesadilla', serving: '1 serving', calories: 480, protein: 22, carbs: 42, fat: 24, category: 'Mexican', allergens: ['gluten', 'dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Snacks'] },

  { name: 'Margherita Pizza', serving: '2 slices', calories: 540, protein: 22, carbs: 66, fat: 20, category: 'Italian', allergens: ['dairy', 'gluten'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Veggie Burger', serving: '1 burger', calories: 450, protein: 18, carbs: 54, fat: 18, category: 'American', allergens: ['gluten', 'dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Beef Burger', serving: '1 burger', calories: 620, protein: 32, carbs: 48, fat: 32, category: 'American', allergens: ['gluten', 'dairy', 'beef'], dietFlags: flags(), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Croissant', serving: '1 croissant', calories: 231, protein: 5, carbs: 26, fat: 12, category: 'French', allergens: ['gluten', 'dairy', 'eggs'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Pierogi', serving: '6 pieces', calories: 480, protein: 14, carbs: 66, fat: 16, category: 'Polish', allergens: ['gluten', 'dairy', 'eggs'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Paella', serving: '1 plate (400 g)', calories: 600, protein: 30, carbs: 70, fat: 20, category: 'Spanish', allergens: ['shellfish', 'fish'], dietFlags: flags('pescatarian'), mealFit: ['Dinner'] },

  { name: 'Grilled Salmon', serving: '1 fillet (180 g)', calories: 400, protein: 40, carbs: 0, fat: 24, category: 'Protein', allergens: ['fish'], dietFlags: flags('pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Grilled Chicken Breast', serving: '1 breast (170 g)', calories: 280, protein: 46, carbs: 0, fat: 8, category: 'Protein', allergens: [], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Tofu Stir-Fry', serving: '1 bowl (400 g)', calories: 420, protein: 26, carbs: 40, fat: 18, category: 'Asian', allergens: ['soy'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Quinoa Buddha Bowl', serving: '1 bowl (450 g)', calories: 480, protein: 18, carbs: 62, fat: 16, category: 'Bowl', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Lentil Soup', serving: '1 bowl (350 ml)', calories: 260, protein: 14, carbs: 40, fat: 4, category: 'Soup', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Chicken Noodle Soup', serving: '1 bowl (400 ml)', calories: 280, protein: 20, carbs: 30, fat: 8, category: 'Soup', allergens: ['gluten'], dietFlags: flags('halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Greek Salad', serving: '1 bowl (300 g)', calories: 280, protein: 10, carbs: 16, fat: 20, category: 'Salad', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Caesar Salad', serving: '1 bowl (300 g)', calories: 380, protein: 18, carbs: 16, fat: 26, category: 'Salad', allergens: ['dairy', 'gluten', 'fish', 'eggs'], dietFlags: flags('pescatarian'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Shrimp Fried Rice', serving: '1 plate (400 g)', calories: 520, protein: 28, carbs: 68, fat: 14, category: 'Asian', allergens: ['shellfish', 'soy', 'eggs'], dietFlags: flags('pescatarian'), mealFit: ['Lunch', 'Dinner'] },
  { name: 'Fish and Chips', serving: '1 plate (450 g)', calories: 720, protein: 32, carbs: 78, fat: 32, category: 'British', allergens: ['fish', 'gluten'], dietFlags: flags('pescatarian'), mealFit: ['Dinner'] },
  { name: 'Steak with Veggies', serving: '1 plate (400 g)', calories: 540, protein: 42, carbs: 20, fat: 30, category: 'Protein', allergens: ['beef'], dietFlags: flags(), mealFit: ['Dinner'] },

  { name: 'Pancakes with Syrup', serving: '3 pancakes', calories: 520, protein: 10, carbs: 84, fat: 16, category: 'Breakfast', allergens: ['gluten', 'dairy', 'eggs'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast'] },
  { name: 'French Toast', serving: '2 slices', calories: 430, protein: 16, carbs: 48, fat: 18, category: 'Breakfast', allergens: ['gluten', 'dairy', 'eggs'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast'] },
  { name: 'Bagel with Cream Cheese', serving: '1 bagel', calories: 420, protein: 14, carbs: 54, fat: 16, category: 'Breakfast', allergens: ['gluten', 'dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast'] },
  { name: 'Acai Bowl', serving: '1 bowl (350 g)', calories: 380, protein: 8, carbs: 62, fat: 12, category: 'Breakfast', allergens: ['nuts'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Latte', serving: '1 cup (350 ml)', calories: 190, protein: 10, carbs: 18, fat: 8, category: 'Drink', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Orange Juice', serving: '1 glass (250 ml)', calories: 110, protein: 2, carbs: 26, fat: 0, category: 'Drink', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },

  { name: 'Protein Bar', serving: '1 bar (60 g)', calories: 210, protein: 20, carbs: 22, fat: 7, category: 'Snack', allergens: ['dairy', 'soy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Apple with Peanut Butter', serving: '1 apple + 1 tbsp', calories: 280, protein: 8, carbs: 30, fat: 16, category: 'Snack', allergens: ['nuts'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Almonds', serving: '1 handful (28 g)', calories: 164, protein: 6, carbs: 6, fat: 14, category: 'Snack', allergens: ['nuts'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Greek Yogurt', serving: '1 cup (170 g)', calories: 150, protein: 17, carbs: 8, fat: 4, category: 'Snack', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Banana', serving: '1 medium', calories: 105, protein: 1, carbs: 27, fat: 0, category: 'Snack', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Rice Cakes', serving: '2 cakes', calories: 70, protein: 1, carbs: 14, fat: 1, category: 'Snack', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Hummus with Carrots', serving: '1 serving (150 g)', calories: 180, protein: 6, carbs: 18, fat: 10, category: 'Snack', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Dark Chocolate', serving: '2 squares (20 g)', calories: 120, protein: 2, carbs: 12, fat: 8, category: 'Snack', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Trail Mix', serving: '1 handful (40 g)', calories: 180, protein: 5, carbs: 16, fat: 12, category: 'Snack', allergens: ['nuts'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Protein Shake', serving: '1 scoop + water', calories: 130, protein: 25, carbs: 3, fat: 2, category: 'Snack', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Snacks', 'Breakfast'] },
  { name: 'Cottage Cheese', serving: '1 cup (200 g)', calories: 180, protein: 22, carbs: 8, fat: 6, category: 'Snack', allergens: ['dairy'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Boiled Eggs', serving: '2 eggs', calories: 155, protein: 13, carbs: 1, fat: 11, category: 'Snack', allergens: ['eggs'], dietFlags: flags('vegetarian', 'pescatarian', 'halal'), mealFit: ['Breakfast', 'Snacks'] },
  { name: 'Edamame', serving: '1 cup (150 g)', calories: 190, protein: 18, carbs: 14, fat: 8, category: 'Snack', allergens: ['soy'], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
  { name: 'Popcorn', serving: '1 bowl (30 g)', calories: 160, protein: 3, carbs: 18, fat: 9, category: 'Snack', allergens: [], dietFlags: flags('vegetarian', 'vegan', 'pescatarian', 'halal'), mealFit: ['Snacks'] },
];

const ALL_SEEDS: Seed[] = [...SEEDS, ...EXTRA_FOOD_SEEDS, ...INDIAN_FOOD_SEEDS];

/**
 * Builds the catalogue and de-duplicates by slug. When the same dish appears in
 * more than one source, the later entry wins — the curated Indian dataset is
 * last, so its IFCT-based numbers override any earlier generic duplicate.
 */
export const FOOD_DB: FoodItem[] = (() => {
  const byId = new Map<string, FoodItem>();
  for (const seed of ALL_SEEDS) {
    const id = slug(seed.name);
    byId.set(id, { ...seed, id, source: 'local' });
  }
  return Array.from(byId.values());
})();

export function isFoodCompatible(item: FoodItem, allergies: Allergy[], diet: DietPref): boolean {
  if (item.allergens.some((a) => allergies.includes(a))) return false;
  if (diet !== 'none' && !item.dietFlags.includes(diet)) return false;
  return true;
}

export function searchLocalFoods(query: string, limit = 24): FoodItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return FOOD_DB.slice(0, limit);
  // Canonicalize common Indian spelling variants so "daal" matches "Dal" and
  // "chapatti" matches "Roti".
  const canonicalQuery = canonicalizeFoodText(q);
  const tokens = canonicalQuery.split(/\s+/).filter(Boolean);
  const scored = FOOD_DB.map((item) => {
    const name = item.name.toLowerCase();
    const canonicalName = canonicalizeFoodText(name);
    const category = item.category.toLowerCase();
    let score = 0;
    if (name === q || canonicalName === canonicalQuery) score += 100;
    if (name.startsWith(q) || canonicalName.startsWith(canonicalQuery)) score += 60;
    if (name.includes(q) || canonicalName.includes(canonicalQuery)) score += 40;
    for (const token of tokens) {
      if (canonicalName.includes(token)) score += 12;
      else if (category.includes(token)) score += 6;
    }
    return { item, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}

/** Normalizes a dish name for fuzzy comparison. */
function normalizeDish(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|a|an|with|and|fresh|grilled|steamed|roasted|cooked|served)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Levenshtein distance, capped for performance. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost
      );
    }
    previous = current;
  }
  return previous[b.length];
}

/**
 * Typo-tolerant local search. Catches misspellings like "panner tika" and
 * "chiken tikka" so the offline fallback always has something to show.
 */
export function fuzzySearchLocalFoods(query: string, limit = 18): FoodItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return FOOD_DB.slice(0, limit);
  const normalizedQuery = normalizeDish(canonicalizeFoodText(q));
  if (!normalizedQuery) return FOOD_DB.slice(0, limit);

  const direct = searchLocalFoods(q, limit);
  const seen = new Set(direct.map((item) => item.id));
  const scored: { item: FoodItem; score: number }[] = [];

  for (const item of FOOD_DB) {
    if (seen.has(item.id)) continue;
    const name = normalizeDish(canonicalizeFoodText(item.name));
    if (!name) continue;

    let score = 0;
    if (name === normalizedQuery) score += 90;
    else if (name.startsWith(normalizedQuery)) score += 60;
    else if (name.includes(normalizedQuery)) score += 45;

    const nameTokens = name.split(' ');
    const queryTokens = normalizedQuery.split(' ');
    for (const token of queryTokens) {
      if (nameTokens.some((candidate) => candidate === token)) {
        score += 14;
        continue;
      }
      if (name.includes(token) && token.length > 3) {
        score += 8;
        continue;
      }
      // Fuzzy: allow small typos within a token.
      const tolerance = token.length <= 4 ? 1 : 2;
      for (const candidate of nameTokens) {
        const distance = editDistance(token, candidate);
        if (distance <= tolerance) {
          score += Math.max(4, 12 - distance * 3);
          break;
        }
      }
    }

    // Whole-phrase typo tolerance, e.g. "panner tikka" vs "paneer tikka".
    const phraseDistance = editDistance(normalizedQuery, name);
    if (phraseDistance <= Math.max(2, Math.floor(normalizedQuery.length / 4))) {
      score += 40 - phraseDistance * 4;
    }

    if (score > 0) scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return [...direct, ...scored.map((entry) => entry.item)].slice(0, limit);
}

export function getFoodById(id: string): FoodItem | undefined {
  return FOOD_DB.find((item) => item.id === id);
}

export interface PreparationAdjustment {
  caloriesMultiplier: number;
  fatMultiplier: number;
  label: string;
}

/**
 * Maps a free-text preparation note ("less oil", "extra ghee", "air fried")
 * onto calorie and fat multipliers applied before the food is logged.
 */
export function preparationAdjustment(note: string): PreparationAdjustment {
  const text = note.trim().toLowerCase();
  if (!text) {
    return { caloriesMultiplier: 1, fatMultiplier: 1, label: '' };
  }

  let calories = 1;
  let fat = 1;
  const labels: string[] = [];

  const has = (...needles: string[]) => needles.some((needle) => text.includes(needle));

  if (has('less oil', 'no oil', 'less fat', 'low fat', 'oil free')) {
    calories *= 0.88;
    fat *= 0.65;
    labels.push('less oil');
  }
  if (has('extra ghee', 'more ghee', 'with ghee')) {
    calories *= 1.12;
    fat *= 1.45;
    labels.push('extra ghee');
  }
  if (has('extra oil', 'more oil')) {
    calories *= 1.12;
    fat *= 1.35;
    labels.push('extra oil');
  }
  if (has('air fried', 'air-fried', 'tandoori', 'tandoor', 'grilled', 'baked', 'steamed', 'roasted')) {
    calories *= 0.94;
    fat *= 0.8;
    labels.push('tandoori / air fried');
  }
  if (has('deep fried', 'deep-fried', 'fried')) {
    calories *= 1.15;
    fat *= 1.4;
    labels.push('deep fried');
  }
  if (has('less rice', 'no rice', 'less roti', 'no bread')) {
    calories *= 0.72;
    labels.push('less rice');
  }
  if (has('extra rice', 'more rice')) {
    calories *= 1.25;
    labels.push('extra rice');
  }
  if (has('extra cheese', 'more cheese', 'with cheese')) {
    calories *= 1.15;
    fat *= 1.35;
    labels.push('extra cheese');
  }
  if (has('less sugar', 'no sugar')) {
    calories *= 0.9;
    labels.push('less sugar');
  }
  if (has('extra protein', 'more protein', 'high protein')) {
    calories *= 1.1;
    labels.push('extra protein');
  }

  if (!labels.length) return { caloriesMultiplier: 1, fatMultiplier: 1, label: '' };
  return {
    caloriesMultiplier: Math.round(calories * 100) / 100,
    fatMultiplier: Math.round(fat * 100) / 100,
    label: labels.join(' · '),
  };
}

/**
 * Reasonable per-serving macro profiles for common dish families. Used as a
 * last-resort estimate when a live result carries a description but no
 * nutrition numbers (for example a crowd entry without macros).
 */
const CATEGORY_PROFILES: {
  keywords: string[];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  serving: string;
}[] = [
  { keywords: ['tikka', 'kebab', 'tandoori', 'grilled chicken', 'tandoor'], calories: 320, protein: 32, carbs: 8, fat: 16, serving: '1 plate (200 g)' },
  { keywords: ['curry', 'masala', 'dal', 'korma', 'vindaloo', 'kadhi'], calories: 460, protein: 18, carbs: 44, fat: 24, serving: '1 bowl (300 g)' },
  { keywords: ['biryani', 'pulao', 'pilaf'], calories: 600, protein: 22, carbs: 78, fat: 20, serving: '1 plate (400 g)' },
  { keywords: ['rice', 'chawal'], calories: 400, protein: 8, carbs: 82, fat: 4, serving: '1 bowl (300 g)' },
  { keywords: ['roti', 'naan', 'chapati', 'bread', 'toast'], calories: 300, protein: 9, carbs: 50, fat: 8, serving: '1 piece' },
  { keywords: ['dosa', 'idli', 'uttapam', 'vada', 'paratha', 'thepla', 'puri'], calories: 400, protein: 11, carbs: 62, fat: 13, serving: '1 plate (250 g)' },
  { keywords: ['samosa', 'pakora', 'bhaji', 'chaat', 'fries', 'fried'], calories: 450, protein: 8, carbs: 52, fat: 22, serving: '1 plate (200 g)' },
  { keywords: ['paneer'], calories: 340, protein: 20, carbs: 14, fat: 22, serving: '1 plate (200 g)' },
  { keywords: ['chicken', 'tandoori chicken', 'kebab'], calories: 340, protein: 40, carbs: 6, fat: 14, serving: '1 plate (200 g)' },
  { keywords: ['mutton', 'lamb'], calories: 460, protein: 36, carbs: 6, fat: 28, serving: '1 bowl (250 g)' },
  { keywords: ['fish', 'prawn', 'shrimp', 'tikka fish'], calories: 300, protein: 34, carbs: 4, fat: 14, serving: '1 fillet (180 g)' },
  { keywords: ['soup', 'broth', 'rasam'], calories: 180, protein: 12, carbs: 22, fat: 6, serving: '1 bowl (350 ml)' },
  { keywords: ['salad'], calories: 280, protein: 12, carbs: 18, fat: 18, serving: '1 bowl (300 g)' },
  { keywords: ['pizza'], calories: 540, protein: 22, carbs: 66, fat: 20, serving: '2 slices' },
  { keywords: ['burger', 'sandwich', 'wrap', 'taco', 'sub'], calories: 500, protein: 26, carbs: 46, fat: 22, serving: '1 serving' },
  { keywords: ['pasta', 'noodle', 'spaghetti', 'ramen', 'maggi'], calories: 620, protein: 22, carbs: 86, fat: 20, serving: '1 plate (350 g)' },
  { keywords: ['cake', 'pastry', 'cookie', 'brownie', 'dessert', 'sweet'], calories: 380, protein: 6, carbs: 46, fat: 18, serving: '1 slice (100 g)' },
  { keywords: ['laddu', 'ladoo', 'halwa', 'barfi', 'gulab jamun', 'jalebi'], calories: 420, protein: 5, carbs: 58, fat: 18, serving: '2 pieces' },
  { keywords: ['tea', 'coffee', 'latte', 'chai', 'juice', 'smoothie', 'drink'], calories: 130, protein: 4, carbs: 20, fat: 4, serving: '1 cup (300 ml)' },
  { keywords: ['curd', 'yogurt', 'raita', 'buttermilk', 'lassi'], calories: 130, protein: 7, carbs: 14, fat: 6, serving: '1 bowl (200 g)' },
  { keywords: ['chapati', 'paratha', 'puri'], calories: 380, protein: 10, carbs: 56, fat: 14, serving: '1 piece' },
  { keywords: ['dum', 'tandoor'], calories: 420, protein: 26, carbs: 34, fat: 18, serving: '1 plate (300 g)' },
];

export interface MacroEstimate {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSize: string;
}

/**
 * Estimates per-serving macros for a dish from its name and description.
 * Only used when no live source returned real numbers.
 */
export function estimateMacros(name: string, description = ''): MacroEstimate {
  const haystack = `${name} ${description}`.toLowerCase();
  for (const profile of CATEGORY_PROFILES) {
    if (profile.keywords.some((keyword) => haystack.includes(keyword))) {
      return {
        calories: profile.calories,
        protein: profile.protein,
        carbs: profile.carbs,
        fat: profile.fat,
        servingSize: profile.serving,
      };
    }
  }
  return {
    calories: 380,
    protein: 16,
    carbs: 42,
    fat: 15,
    servingSize: '1 serving',
  };
}

/**
 * Best-effort allergen detection from a dish name or description.
 */export function detectAllergens(text: string): Allergy[] {
  const found: Allergy[] = [];
  const map: Record<string, Allergy> = {
    milk: 'dairy',
    dairy: 'dairy',
    paneer: 'dairy',
    yoghurt: 'dairy',
    yogurt: 'dairy',
    cheese: 'dairy',
    butter: 'dairy',
    cream: 'dairy',
    gluten: 'gluten',
    wheat: 'gluten',
    bread: 'gluten',
    naan: 'gluten',
    roti: 'gluten',
    'dosa': 'gluten',
    'idli': 'gluten',
    'pita': 'gluten',
    nut: 'nuts',
    peanut: 'nuts',
    almond: 'nuts',
    cashew: 'nuts',
    coconut: 'nuts',
    shrimp: 'shellfish',
    prawn: 'shellfish',
    shellfish: 'shellfish',
    egg: 'eggs',
    soy: 'soy',
    tofu: 'soy',
    fish: 'fish',
    salmon: 'fish',
    tuna: 'fish',
    pork: 'pork',
    beef: 'beef',
  };
  const lower = text.toLowerCase();
  for (const [key, value] of Object.entries(map)) {
    if (lower.includes(key) && !found.includes(value)) found.push(value);
  }
  return found;
}

