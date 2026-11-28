import { Allergy, DietPref, FoodItem, MealType } from './types';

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

export const FOOD_DB: FoodItem[] = SEEDS.map((seed) => ({
  ...seed,
  id: slug(seed.name),
  source: 'local',
}));

export function isFoodCompatible(item: FoodItem, allergies: Allergy[], diet: DietPref): boolean {
  if (item.allergens.some((a) => allergies.includes(a))) return false;
  if (diet !== 'none' && !item.dietFlags.includes(diet)) return false;
  return true;
}

export function searchLocalFoods(query: string, limit = 24): FoodItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return FOOD_DB.slice(0, limit);
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = FOOD_DB.map((item) => {
    const name = item.name.toLowerCase();
    const category = item.category.toLowerCase();
    let score = 0;
    if (name === q) score += 100;
    if (name.startsWith(q)) score += 60;
    if (name.includes(q)) score += 40;
    for (const token of tokens) {
      if (name.includes(token)) score += 12;
      else if (category.includes(token)) score += 6;
    }
    return { item, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}

export function getFoodById(id: string): FoodItem | undefined {
  return FOOD_DB.find((item) => item.id === id);
}

interface OffNutriments {
  'energy-kcal_serving'?: number;
  'energy-kcal_100g'?: number;
  proteins_serving?: number;
  proteins_100g?: number;
  carbohydrates_serving?: number;
  carbohydrates_100g?: number;
  fat_serving?: number;
  fat_100g?: number;
  'energy-kcal'?: number;
}

interface OffProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  serving_size?: string;
  nutriments?: OffNutriments;
}

interface OffResponse {
  products?: OffProduct[];
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function detectAllergens(text: string): Allergy[] {
  const found: Allergy[] = [];
  const map: Record<string, Allergy> = {
    milk: 'dairy',
    dairy: 'dairy',
    gluten: 'gluten',
    wheat: 'gluten',
    nut: 'nuts',
    peanut: 'nuts',
    almond: 'nuts',
    shrimp: 'shellfish',
    shellfish: 'shellfish',
    egg: 'eggs',
    soy: 'soy',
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

export async function searchGlobalFoods(query: string): Promise<FoodItem[]> {
  const q = query.trim();
  if (!q) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const url =
      'https://world.openfoodfacts.org/cgi/search.pl?' +
      `search_terms=${encodeURIComponent(q)}` +
      '&search_simple=1&action=process&json=1&page_size=8' +
      '&fields=code,product_name,brands,serving_size,nutriments';
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`Lookup failed (${response.status})`);
    const data = (await response.json()) as OffResponse;
    const products = data.products ?? [];
    return products
      .filter((p) => p.product_name && p.product_name.trim().length > 1)
      .map((p, index) => {
        const n = p.nutriments ?? {};
        const hasServing = num(n['energy-kcal_serving']) > 0;
        const calories = hasServing
          ? num(n['energy-kcal_serving'])
          : num(n['energy-kcal_100g']) || num(n['energy-kcal']);
        const protein = hasServing ? num(n.proteins_serving) : num(n.proteins_100g);
        const carbs = hasServing
          ? num(n.carbohydrates_serving)
          : num(n.carbohydrates_100g);
        const fat = hasServing ? num(n.fat_serving) : num(n.fat_100g);
        const name = p.product_name?.trim() ?? 'Unknown food';
        return {
          id: `off-${p.code ?? index}-${index}`,
          name,
          brand: p.brands?.split(',')[0]?.trim(),
          serving: hasServing ? p.serving_size || '1 serving' : '100 g',
          calories: Math.round(calories),
          protein: Math.round(protein * 10) / 10,
          carbs: Math.round(carbs * 10) / 10,
          fat: Math.round(fat * 10) / 10,
          category: 'Global',
          source: 'global' as const,
          allergens: detectAllergens(`${name} ${p.brands ?? ''}`),
          dietFlags: ['none'],
          mealFit: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as MealType[],
        } satisfies FoodItem;
      })
      .filter((item) => item.calories > 0)
      .slice(0, 10);
  } finally {
    clearTimeout(timeout);
  }
}
