/**
 * Bundled Indian food & dish database.
 *
 * Values are per the stated serving size and follow IFCT (Indian Food
 * Composition Tables) / Indian Nutrient Databank conventions for standard
 * home and restaurant portions. Everything here is local and instant, so the
 * food search always returns relevant Indian results offline before any AI
 * call is made.
 */

import { Allergy, DietPref, MealType } from '../lib/types';
import type { FoodSeed } from '../lib/foodDbExtra';

type DietKind = 'veg' | 'dairy' | 'egg' | 'nonveg' | 'fish';

function dietFlags(kind: DietKind): DietPref[] {
  switch (kind) {
    case 'veg':
      return ['none', 'vegetarian', 'vegan', 'pescatarian', 'halal'];
    case 'dairy':
      return ['none', 'vegetarian', 'pescatarian', 'halal'];
    case 'egg':
      return ['none', 'pescatarian', 'halal'];
    case 'fish':
      return ['none', 'pescatarian', 'halal'];
    case 'nonveg':
    default:
      return ['none', 'halal'];
  }
}

interface DishOptions {
  diet?: DietKind;
  allergens?: Allergy[];
  meals?: MealType[];
  category?: string;
}

function dish(
  name: string,
  serving: string,
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  options: DishOptions = {}
): FoodSeed {
  return {
    name,
    serving,
    calories,
    protein,
    carbs,
    fat,
    category: options.category ?? 'Indian',
    allergens: options.allergens ?? [],
    dietFlags: dietFlags(options.diet ?? 'veg'),
    mealFit: options.meals ?? ['Lunch', 'Dinner'],
  };
}

const ALL_MEALS: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

export const INDIAN_FOOD_SEEDS: FoodSeed[] = [
  /* ---------------- Dals & legumes ---------------- */
  dish('Urad Dal', '1 katori (150 g)', 180, 10, 24, 5, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Urad Dal (Plain, No Tempering)', '1 katori (150 g)', 140, 9, 23, 2, { diet: 'veg' }),
  dish('Masoor Dal', '1 katori (150 g)', 160, 9, 25, 3, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Moong Dal', '1 katori (150 g)', 150, 9, 23, 3, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Moong Dal (Yellow, Plain)', '1 katori (150 g)', 130, 9, 22, 1, { diet: 'veg' }),
  dish('Toor Dal / Arhar Dal', '1 katori (150 g)', 170, 9, 26, 3, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Chana Dal', '1 katori (150 g)', 190, 10, 28, 4, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Dal Tadka', '1 katori (150 g)', 190, 9, 24, 7, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Dal Fry', '1 katori (150 g)', 200, 9, 24, 8, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Dal Makhani', '1 bowl (200 g)', 340, 12, 30, 19, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Dal Palak', '1 katori (150 g)', 165, 9, 20, 6, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Panchmel Dal', '1 katori (150 g)', 185, 10, 26, 5, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Sambar', '1 bowl (200 ml)', 150, 6, 20, 5, { diet: 'dairy', allergens: ['dairy'], meals: ['Breakfast', 'Lunch', 'Dinner'] }),
  dish('Rasam', '1 bowl (200 ml)', 90, 3, 12, 3, { diet: 'veg', meals: ['Lunch', 'Dinner'] }),
  dish('Kadhi (Besan Yogurt Curry)', '1 bowl (200 g)', 220, 8, 16, 14, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Chana Masala', '1 bowl (200 g)', 260, 12, 34, 8, { diet: 'veg' }),
  dish('Chole (Chickpea Curry)', '1 bowl (200 g)', 280, 13, 36, 9, { diet: 'veg' }),
  dish('Rajma (Kidney Bean Curry)', '1 bowl (200 g)', 270, 13, 36, 8, { diet: 'veg' }),
  dish('Lobia (Black-Eyed Pea Curry)', '1 bowl (200 g)', 250, 13, 33, 7, { diet: 'veg' }),
  dish('Sprouts Curry', '1 bowl (150 g)', 180, 11, 24, 5, { diet: 'veg' }),
  dish('Soyabean Chunks Curry', '1 bowl (150 g)', 230, 22, 18, 8, { diet: 'veg', allergens: ['soy'] }),
  dish('Soya Chunk Keema', '1 bowl (150 g)', 240, 23, 16, 9, { diet: 'veg', allergens: ['soy'] }),

  /* ---------------- Paneer & dairy ---------------- */
  dish('Paneer Bhurji', '1 plate (150 g)', 320, 18, 8, 24, { diet: 'dairy', allergens: ['dairy'], meals: ['Breakfast', 'Lunch', 'Dinner'] }),
  dish('Kadai Paneer', '1 bowl (200 g)', 380, 20, 14, 28, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Matar Paneer', '1 bowl (200 g)', 360, 19, 18, 24, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Palak Paneer', '1 bowl (200 g)', 340, 18, 12, 25, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Shahi Paneer', '1 bowl (200 g)', 420, 18, 16, 32, { diet: 'dairy', allergens: ['dairy', 'nuts'] }),
  dish('Paneer Butter Masala', '1 bowl (200 g)', 440, 18, 18, 33, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Paneer Tikka', '1 plate (200 g)', 330, 20, 12, 22, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Paneer Tikka Masala', '1 bowl (200 g)', 400, 20, 16, 29, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Paneer Do Pyaza', '1 bowl (200 g)', 390, 19, 16, 28, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Malai Kofta', '1 bowl (200 g)', 430, 14, 22, 32, { diet: 'dairy', allergens: ['dairy', 'nuts'] }),
  dish('Paneer Sandwich', '1 sandwich', 380, 16, 40, 18, { diet: 'dairy', allergens: ['dairy', 'gluten'], meals: ['Breakfast', 'Snacks'] }),
  dish('Curd / Dahi', '1 katori (150 g)', 100, 5, 7, 6, { diet: 'dairy', allergens: ['dairy'], meals: ALL_MEALS }),
  dish('Raita', '1 katori (150 g)', 110, 5, 9, 6, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Boondi Raita', '1 katori (150 g)', 140, 6, 13, 7, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Lassi (Sweet)', '1 glass (250 ml)', 200, 6, 30, 6, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Lassi (Salted)', '1 glass (250 ml)', 110, 6, 9, 5, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Chaas / Buttermilk', '1 glass (250 ml)', 60, 3, 6, 2, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Ghee', '1 tsp (5 g)', 45, 0, 0, 5, { diet: 'dairy', allergens: ['dairy'], meals: ALL_MEALS }),

  /* ---------------- Breads ---------------- */
  dish('Roti / Chapati', '1 medium (40 g)', 120, 3, 22, 3, { diet: 'veg', allergens: ['gluten'], meals: ALL_MEALS }),
  dish('Phulka', '1 small (30 g)', 80, 3, 16, 1, { diet: 'veg', allergens: ['gluten'], meals: ALL_MEALS }),
  dish('Tandoori Roti', '1 medium (50 g)', 150, 5, 28, 3, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ALL_MEALS }),
  dish('Butter Naan', '1 piece (90 g)', 320, 9, 48, 11, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Plain Naan', '1 piece (80 g)', 260, 8, 45, 5, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Garlic Naan', '1 piece (90 g)', 300, 9, 46, 9, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Paratha (Plain)', '1 medium (60 g)', 230, 5, 30, 10, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ['Breakfast', 'Lunch'] }),
  dish('Aloo Paratha', '1 medium (120 g)', 330, 7, 45, 14, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ['Breakfast'] }),
  dish('Gobi Paratha', '1 medium (120 g)', 310, 7, 42, 13, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ['Breakfast'] }),
  dish('Paneer Paratha', '1 medium (130 g)', 360, 13, 42, 16, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ['Breakfast'] }),
  dish('Methi Thepla', '2 pieces (80 g)', 250, 6, 36, 9, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ['Breakfast', 'Snacks'] }),
  dish('Puri', '2 pieces (50 g)', 240, 4, 26, 13, { diet: 'veg', allergens: ['gluten'], meals: ['Breakfast', 'Lunch'] }),
  dish('Bhatura', '1 piece (90 g)', 320, 7, 40, 15, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Missi Roti', '1 medium (60 g)', 180, 6, 28, 5, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Bajra Roti', '1 medium (50 g)', 140, 4, 26, 2, { diet: 'veg', meals: ALL_MEALS }),
  dish('Jowar Roti', '1 medium (50 g)', 130, 4, 27, 1, { diet: 'veg', meals: ALL_MEALS }),
  dish('Rumali Roti', '1 piece (40 g)', 110, 3, 22, 1, { diet: 'veg', allergens: ['gluten'] }),
  dish('Kulcha', '1 piece (80 g)', 270, 7, 42, 8, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Pav', '1 piece (45 g)', 130, 4, 24, 2, { diet: 'veg', allergens: ['gluten'], meals: ['Breakfast', 'Snacks'] }),

  /* ---------------- Rice & biryani ---------------- */
  dish('Plain Rice (Steamed)', '1 bowl (150 g)', 200, 4, 44, 0, { diet: 'veg' }),
  dish('Jeera Rice', '1 bowl (150 g)', 240, 4, 44, 6, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Veg Pulao', '1 bowl (200 g)', 300, 6, 48, 9, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Peas Pulao', '1 bowl (200 g)', 290, 7, 48, 8, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Chicken Biryani', '1 plate (350 g)', 560, 30, 70, 18, { diet: 'nonveg', allergens: ['dairy'] }),
  dish('Veg Biryani', '1 plate (350 g)', 480, 11, 74, 16, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Egg Biryani', '1 plate (350 g)', 520, 20, 72, 17, { diet: 'egg', allergens: ['dairy', 'eggs'] }),
  dish('Mutton Biryani', '1 plate (350 g)', 620, 32, 68, 24, { diet: 'nonveg', allergens: ['dairy'] }),
  dish('Prawn Biryani', '1 plate (350 g)', 540, 28, 70, 16, { diet: 'fish', allergens: ['shellfish', 'dairy'] }),
  dish('Curd Rice', '1 bowl (200 g)', 250, 7, 38, 8, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Lemon Rice', '1 bowl (150 g)', 260, 5, 44, 8, { diet: 'veg', allergens: ['nuts'] }),
  dish('Tamarind Rice / Puliyogare', '1 bowl (150 g)', 280, 5, 46, 9, { diet: 'veg', allergens: ['nuts'] }),
  dish('Veg Fried Rice', '1 plate (300 g)', 420, 8, 66, 13, { diet: 'egg', allergens: ['eggs', 'soy'] }),
  dish('Chicken Fried Rice', '1 plate (300 g)', 480, 24, 62, 15, { diet: 'nonveg', allergens: ['eggs', 'soy'] }),
  dish('Khichdi', '1 bowl (200 g)', 260, 9, 44, 5, { diet: 'dairy', allergens: ['dairy'], meals: ['Lunch', 'Dinner'] }),
  dish('Moong Dal Khichdi', '1 bowl (200 g)', 240, 9, 42, 4, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Pongal', '1 bowl (200 g)', 300, 8, 48, 9, { diet: 'dairy', allergens: ['dairy'], meals: ['Breakfast'] }),
  dish('Bisi Bele Bath', '1 bowl (250 g)', 380, 10, 56, 13, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Veg Pulao with Raita', '1 plate (300 g)', 380, 9, 56, 12, { diet: 'dairy', allergens: ['dairy'] }),

  /* ---------------- Breakfast & snacks ---------------- */
  dish('Poha', '1 bowl (200 g)', 250, 5, 42, 7, { diet: 'veg', allergens: ['nuts'], meals: ['Breakfast', 'Snacks'] }),
  dish('Poha with Sev', '1 bowl (200 g)', 290, 6, 46, 9, { diet: 'veg', allergens: ['nuts'], meals: ['Breakfast'] }),
  dish('Upma', '1 bowl (200 g)', 260, 6, 40, 9, { diet: 'dairy', allergens: ['dairy'], meals: ['Breakfast'] }),
  dish('Rava Upma', '1 bowl (200 g)', 250, 6, 38, 9, { diet: 'dairy', allergens: ['dairy'], meals: ['Breakfast'] }),
  dish('Idli', '2 pieces (100 g)', 130, 4, 26, 1, { diet: 'veg', meals: ['Breakfast', 'Snacks'] }),
  dish('Medu Vada', '2 pieces (80 g)', 250, 6, 26, 14, { diet: 'veg', meals: ['Breakfast', 'Snacks'] }),
  dish('Masala Dosa', '1 medium (150 g)', 300, 6, 44, 11, { diet: 'veg', meals: ['Breakfast', 'Dinner'] }),
  dish('Plain Dosa', '1 medium (100 g)', 170, 4, 30, 4, { diet: 'veg', meals: ['Breakfast', 'Dinner'] }),
  dish('Rava Dosa', '1 medium (120 g)', 250, 5, 34, 10, { diet: 'veg', meals: ['Breakfast'] }),
  dish('Uttapam', '1 piece (150 g)', 260, 6, 42, 7, { diet: 'veg', meals: ['Breakfast'] }),
  dish('Besan Chilla', '2 pieces (120 g)', 220, 10, 20, 11, { diet: 'veg', meals: ['Breakfast', 'Snacks'] }),
  dish('Moong Dal Chilla', '2 pieces (120 g)', 200, 11, 22, 7, { diet: 'veg', meals: ['Breakfast', 'Snacks'] }),
  dish('Omelette', '2 eggs', 220, 14, 2, 17, { diet: 'egg', allergens: ['eggs'], meals: ['Breakfast'] }),
  dish('Masala Omelette', '2 eggs', 250, 15, 6, 18, { diet: 'egg', allergens: ['eggs'], meals: ['Breakfast'] }),
  dish('Boiled Eggs', '2 eggs', 155, 13, 1, 11, { diet: 'egg', allergens: ['eggs'], meals: ['Breakfast', 'Snacks'] }),
  dish('Egg Bhurji', '2 eggs', 230, 14, 4, 18, { diet: 'egg', allergens: ['eggs'], meals: ['Breakfast'] }),
  dish('Sattu Drink (Salted)', '1 glass (250 ml)', 150, 6, 26, 2, { diet: 'veg', meals: ['Breakfast', 'Snacks'] }),
  dish('Sattu Paratha', '1 medium (120 g)', 330, 11, 44, 12, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ['Breakfast'] }),
  dish('Oats (Cooked with Milk)', '1 bowl (250 g)', 220, 9, 32, 6, { diet: 'dairy', allergens: ['dairy'], meals: ['Breakfast'] }),
  dish('Oats Upma', '1 bowl (200 g)', 230, 7, 34, 8, { diet: 'veg', meals: ['Breakfast'] }),
  dish('Banana', '1 medium (120 g)', 105, 1, 27, 0, { diet: 'veg', meals: ['Breakfast', 'Snacks'] }),
  dish('Banana Shake', '1 glass (250 ml)', 230, 7, 38, 6, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Chai (with Milk & Sugar)', '1 cup (150 ml)', 105, 3, 14, 4, { diet: 'dairy', allergens: ['dairy'], meals: ALL_MEALS }),
  dish('Black Tea (No Sugar)', '1 cup (150 ml)', 5, 0, 1, 0, { diet: 'veg', meals: ALL_MEALS }),
  dish('Coffee (with Milk & Sugar)', '1 cup (150 ml)', 120, 4, 16, 4, { diet: 'dairy', allergens: ['dairy'], meals: ALL_MEALS }),
  dish('Dhokla', '3 pieces (100 g)', 160, 6, 24, 4, { diet: 'veg', meals: ['Breakfast', 'Snacks'] }),
  dish('Khaman Dhokla', '3 pieces (100 g)', 180, 6, 26, 5, { diet: 'veg', meals: ['Snacks'] }),
  dish('Khandvi', '4 rolls (100 g)', 150, 5, 18, 6, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Samosa', '2 pieces (100 g)', 320, 6, 36, 17, { diet: 'veg', allergens: ['gluten'], meals: ['Snacks'] }),
  dish('Pakora / Bhajji', '4 pieces (80 g)', 260, 6, 22, 17, { diet: 'veg', allergens: ['gluten'], meals: ['Snacks'] }),
  dish('Vada Pav', '1 piece (150 g)', 300, 7, 44, 11, { diet: 'veg', allergens: ['gluten'], meals: ['Snacks'] }),
  dish('Pav Bhaji', '1 plate (250 g)', 400, 9, 52, 18, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ['Dinner', 'Snacks'] }),
  dish('Bhel Puri', '1 plate (150 g)', 250, 6, 40, 8, { diet: 'veg', allergens: ['nuts'], meals: ['Snacks'] }),
  dish('Pani Puri', '6 pieces (120 g)', 220, 4, 32, 8, { diet: 'veg', allergens: ['gluten'], meals: ['Snacks'] }),
  dish('Dahi Puri', '6 pieces (150 g)', 260, 6, 38, 9, { diet: 'dairy', allergens: ['gluten', 'dairy'], meals: ['Snacks'] }),
  dish('Aloo Tikki', '2 pieces (120 g)', 280, 4, 38, 13, { diet: 'veg', meals: ['Snacks'] }),
  dish('Chicken Momos', '6 pieces (150 g)', 300, 18, 38, 9, { diet: 'nonveg', allergens: ['gluten'] }),
  dish('Veg Momos', '6 pieces (150 g)', 240, 6, 40, 6, { diet: 'veg', allergens: ['gluten'] }),

  /* ---------------- Vegetables / sabzi ---------------- */
  dish('Aloo Sabzi', '1 bowl (150 g)', 200, 3, 30, 8, { diet: 'veg' }),
  dish('Aloo Gobi', '1 bowl (200 g)', 230, 5, 26, 12, { diet: 'veg' }),
  dish('Aloo Matar', '1 bowl (200 g)', 240, 6, 32, 10, { diet: 'veg' }),
  dish('Bhindi Masala', '1 bowl (150 g)', 180, 3, 16, 12, { diet: 'veg' }),
  dish('Baingan Bharta', '1 bowl (200 g)', 200, 4, 18, 13, { diet: 'veg' }),
  dish('Mixed Veg Curry', '1 bowl (200 g)', 210, 5, 24, 11, { diet: 'veg' }),
  dish('Cabbage Sabzi', '1 bowl (150 g)', 130, 3, 14, 7, { diet: 'veg' }),
  dish('Lauki Sabzi', '1 bowl (150 g)', 120, 2, 12, 7, { diet: 'veg' }),
  dish('Tinda Sabzi', '1 bowl (150 g)', 130, 2, 13, 8, { diet: 'veg' }),
  dish('Karela Sabzi', '1 bowl (150 g)', 140, 3, 12, 9, { diet: 'veg' }),
  dish('Green Beans Poriyal', '1 bowl (150 g)', 140, 3, 14, 8, { diet: 'veg', allergens: ['nuts'] }),
  dish('Cabbage Poriyal', '1 bowl (150 g)', 130, 3, 14, 7, { diet: 'veg' }),
  dish('Avial', '1 bowl (200 g)', 250, 5, 20, 17, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Vegetable Korma', '1 bowl (200 g)', 320, 7, 24, 22, { diet: 'dairy', allergens: ['dairy', 'nuts'] }),
  dish('Navratan Korma', '1 bowl (200 g)', 360, 8, 30, 24, { diet: 'dairy', allergens: ['dairy', 'nuts'] }),
  dish('Mushroom Masala', '1 bowl (200 g)', 220, 7, 16, 15, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Soya Chaap Masala', '1 bowl (200 g)', 300, 20, 20, 15, { diet: 'dairy', allergens: ['soy', 'dairy'] }),

  /* ---------------- Chicken, mutton, fish ---------------- */
  dish('Chicken Breast (Grilled)', '1 breast (150 g)', 250, 46, 0, 6, { diet: 'nonveg', category: 'Protein' }),
  dish('Tandoori Chicken', '2 pieces (200 g)', 340, 34, 4, 21, { diet: 'nonveg', allergens: ['dairy'] }),
  dish('Chicken Tikka', '6 pieces (180 g)', 300, 32, 6, 16, { diet: 'nonveg', allergens: ['dairy'] }),
  dish('Butter Chicken', '1 bowl (200 g)', 400, 24, 14, 28, { diet: 'nonveg', allergens: ['dairy'] }),
  dish('Chicken Curry', '1 bowl (200 g)', 320, 26, 10, 20, { diet: 'nonveg' }),
  dish('Chicken Korma', '1 bowl (200 g)', 380, 24, 14, 26, { diet: 'nonveg', allergens: ['dairy', 'nuts'] }),
  dish('Chicken Do Pyaza', '1 bowl (200 g)', 340, 26, 14, 20, { diet: 'nonveg' }),
  dish('Chicken Chettinad', '1 bowl (200 g)', 360, 27, 12, 23, { diet: 'nonveg' }),
  dish('Chicken Keema', '1 bowl (150 g)', 300, 26, 6, 19, { diet: 'nonveg' }),
  dish('Mutton Curry', '1 bowl (200 g)', 420, 26, 8, 31, { diet: 'nonveg' }),
  dish('Mutton Rogan Josh', '1 bowl (200 g)', 440, 27, 9, 33, { diet: 'nonveg', allergens: ['dairy'] }),
  dish('Fish Curry', '1 bowl (200 g)', 280, 24, 8, 17, { diet: 'fish', allergens: ['fish'] }),
  dish('Fish Fry', '1 piece (120 g)', 260, 22, 10, 15, { diet: 'fish', allergens: ['fish', 'gluten'] }),
  dish('Prawn Masala', '1 bowl (200 g)', 300, 24, 10, 19, { diet: 'fish', allergens: ['shellfish'] }),
  dish('Egg Curry', '2 eggs with gravy', 300, 16, 12, 21, { diet: 'egg', allergens: ['eggs'] }),

  /* ---------------- Restaurant classics ---------------- */
  dish('Chicken Tikka Masala', '1 bowl (200 g)', 400, 24, 16, 27, { diet: 'nonveg', allergens: ['dairy'] }),
  dish('Kadai Chicken', '1 bowl (200 g)', 350, 27, 12, 21, { diet: 'nonveg' }),
  dish('Chicken 65', '6 pieces (180 g)', 380, 28, 16, 23, { diet: 'nonveg', allergens: ['eggs'] }),
  dish('Chilli Chicken', '1 plate (200 g)', 400, 28, 22, 22, { diet: 'nonveg', allergens: ['soy', 'gluten'] }),
  dish('Chicken Lollipop', '4 pieces (200 g)', 420, 28, 18, 26, { diet: 'nonveg', allergens: ['eggs'] }),
  dish('Butter Naan with Dal Makhani', '1 naan + 1 bowl', 660, 21, 78, 30, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Veg Manchurian', '1 plate (200 g)', 360, 8, 44, 16, { diet: 'veg', allergens: ['gluten', 'soy'] }),
  dish('Gobi Manchurian', '1 plate (200 g)', 340, 8, 42, 15, { diet: 'veg', allergens: ['gluten', 'soy'] }),
  dish('Paneer Chilli', '1 plate (200 g)', 380, 18, 20, 26, { diet: 'dairy', allergens: ['dairy', 'soy'] }),
  dish('Hakka Noodles', '1 plate (250 g)', 400, 9, 62, 13, { diet: 'egg', allergens: ['gluten', 'eggs'] }),

  /* ---------------- Regional staples ---------------- */
  dish('Pav Bhaji with Butter', '1 plate (300 g)', 480, 10, 60, 22, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Misal Pav', '1 plate (300 g)', 420, 13, 58, 15, { diet: 'veg', allergens: ['gluten', 'nuts'] }),
  dish('Litti Chokha', '2 littis with chokha', 520, 14, 66, 20, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Kadhi Chawal', '1 bowl (350 g)', 420, 12, 62, 14, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Rajma Chawal', '1 bowl (350 g)', 470, 16, 68, 12, { diet: 'veg' }),
  dish('Chole Bhature', '1 plate', 690, 18, 86, 28, { diet: 'veg', allergens: ['gluten'] }),
  dish('Dal Baati Churma', '1 plate', 720, 18, 96, 30, { diet: 'dairy', allergens: ['gluten', 'dairy'] }),
  dish('Makki di Roti with Sarson da Saag', '1 roti + 1 bowl', 420, 10, 46, 22, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Sarson da Saag', '1 bowl (200 g)', 220, 6, 14, 16, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Appam with Stew', '2 appams + 1 bowl', 380, 8, 58, 13, { diet: 'dairy', allergens: ['dairy'] }),
  dish('Fish Moilee', '1 bowl (200 g)', 300, 24, 8, 19, { diet: 'fish', allergens: ['fish', 'dairy'] }),
  dish('Kosha Mangsho', '1 bowl (200 g)', 440, 27, 8, 34, { diet: 'nonveg' }),
  dish('Macher Jhol', '1 bowl (200 g)', 260, 23, 8, 15, { diet: 'fish', allergens: ['fish'] }),
  dish('Dhansak', '1 bowl (250 g)', 360, 22, 30, 17, { diet: 'nonveg' }),
  dish('Undhiyu', '1 bowl (200 g)', 320, 6, 30, 20, { diet: 'veg' }),

  /* ---------------- Sweets & desserts ---------------- */
  dish('Gulab Jamun', '2 pieces (80 g)', 300, 4, 46, 11, { diet: 'dairy', allergens: ['dairy', 'gluten'], meals: ['Snacks'] }),
  dish('Rasgulla', '2 pieces (100 g)', 250, 4, 48, 5, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Jalebi', '2 pieces (80 g)', 320, 2, 56, 10, { diet: 'dairy', allergens: ['dairy', 'gluten'], meals: ['Snacks'] }),
  dish('Gajar Halwa', '1 bowl (150 g)', 360, 6, 42, 19, { diet: 'dairy', allergens: ['dairy', 'nuts'], meals: ['Snacks'] }),
  dish('Moong Dal Halwa', '1 bowl (100 g)', 400, 6, 44, 23, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Kheer', '1 bowl (150 g)', 250, 6, 40, 8, { diet: 'dairy', allergens: ['dairy', 'nuts'], meals: ['Snacks'] }),
  dish('Payasam', '1 bowl (150 g)', 260, 5, 42, 8, { diet: 'dairy', allergens: ['dairy', 'nuts'], meals: ['Snacks'] }),
  dish('Kulfi', '1 stick (80 g)', 220, 5, 26, 11, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Laddu (Besan)', '1 piece (40 g)', 190, 3, 24, 9, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Mysore Pak', '1 piece (40 g)', 220, 2, 24, 13, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Barfi (Milk)', '1 piece (40 g)', 180, 4, 22, 8, { diet: 'dairy', allergens: ['dairy', 'nuts'], meals: ['Snacks'] }),
  dish('Soan Papdi', '1 piece (30 g)', 140, 2, 18, 7, { diet: 'dairy', allergens: ['dairy', 'gluten'], meals: ['Snacks'] }),

  /* ---------------- Extras & sides ---------------- */
  dish('Papad', '1 piece (15 g)', 60, 2, 8, 2, { diet: 'veg' }),
  dish('Pickle / Achar', '1 tsp (10 g)', 30, 0, 1, 3, { diet: 'veg', meals: ALL_MEALS }),
  dish('Green Chutney', '1 tbsp (15 g)', 20, 1, 2, 1, { diet: 'veg', meals: ALL_MEALS }),
  dish('Coconut Chutney', '2 tbsp (30 g)', 80, 2, 4, 6, { diet: 'veg', allergens: ['nuts'], meals: ['Breakfast'] }),
  dish('Onion Salad', '1 serving (100 g)', 40, 1, 9, 0, { diet: 'veg', meals: ALL_MEALS }),
  dish('Masala Chai with Biscuit', '1 cup + 2 biscuits', 180, 3, 26, 7, { diet: 'dairy', allergens: ['dairy', 'gluten'], meals: ['Snacks'] }),
  dish('Roasted Chana', '1 handful (30 g)', 120, 6, 18, 2, { diet: 'veg', meals: ['Snacks'] }),
  dish('Bhuna Chana', '1 handful (30 g)', 125, 6, 19, 2, { diet: 'veg', meals: ['Snacks'] }),
  dish('Makhana (Roasted)', '1 bowl (30 g)', 110, 3, 22, 1, { diet: 'veg', meals: ['Snacks'] }),
  dish('Peanuts (Roasted)', '1 handful (30 g)', 170, 7, 6, 14, { diet: 'veg', allergens: ['nuts'], meals: ['Snacks'] }),
  dish('Fruit Chaat', '1 bowl (200 g)', 140, 2, 34, 1, { diet: 'veg', meals: ['Snacks'] }),
  dish('Sugarcane Juice', '1 glass (250 ml)', 180, 0, 45, 0, { diet: 'veg', meals: ['Snacks'] }),
  dish('Coconut Water', '1 glass (250 ml)', 50, 1, 9, 0, { diet: 'veg', meals: ['Snacks'] }),
  dish('Nimbu Pani', '1 glass (250 ml)', 60, 0, 15, 0, { diet: 'veg', meals: ['Snacks'] }),
  dish('Mango Lassi', '1 glass (250 ml)', 240, 6, 38, 7, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
  dish('Rose Milk', '1 glass (250 ml)', 210, 6, 32, 6, { diet: 'dairy', allergens: ['dairy'], meals: ['Snacks'] }),
];

/**
 * Common spelling and naming variants, grouped so any member matches the
 * canonical dish in the search. The first entry is the canonical token.
 */
const ALIAS_GROUPS: string[][] = [
  ['dal', 'daal', 'dhal', 'dall', 'dhal'],
  ['roti', 'chapati', 'chapatti', 'chapathi', 'phulka'],
  ['curd', 'dahi', 'yogurt', 'yoghurt'],
  ['paneer', 'panir', 'panner'],
  ['biryani', 'biriyani', 'biriani'],
  ['dosa', 'dosai', 'dosha'],
  ['idli', 'iddli', 'idly'],
  ['sambar', 'sambhar', 'sambhar'],
  ['vada', 'vadai', 'wada'],
  ['chana', 'channa', 'chole', 'chhole', 'chickpea'],
  ['rajma', 'rajmah'],
  ['khichdi', 'khichri', 'khichadi', 'kichdi'],
  ['paratha', 'parantha', 'parata'],
  ['naan', 'nan'],
  ['poha', 'pohe', 'pauwa'],
  ['upma', 'uppuma'],
  ['korma', 'kurma'],
  ['lassi', 'lasi'],
  ['chai', 'tea'],
  ['besan', 'basan', 'gramflour'],
  ['sattu', 'satu'],
  ['makhana', 'makhanas', 'foxnut'],
  ['soyabean', 'soya', 'soybean', 'soya'],
  ['aloo', 'alu', 'potato'],
  ['gobi', 'gobhi', 'cauliflower'],
  ['bhindi', 'bindi', 'okra', 'ladyfinger'],
  ['baingan', 'begun', 'brinjal', 'eggplant', 'aubergine'],
  ['matar', 'mutter', 'peas'],
  ['kadhi', 'kadi'],
  ['rasam', 'rasam'],
  ['gulab jamun', 'gulabjamun', 'gulab-jamun'],
  ['rasgulla', 'rasgulla', 'rosogolla'],
  ['jalebi', 'jalebi'],
  ['chicken', 'chiken', 'murgh'],
  ['mutton', 'gosht', 'lamb', 'goat'],
  ['prawn', 'shrimp', 'jhinga'],
  ['egg', 'anda', 'ande'],
  ['fish', 'machli', 'machhli'],
  ['halwa', 'halva'],
  ['kheer', 'payasam', 'payesh'],
];

const ALIAS_MAP = new Map<string, string>();
for (const group of ALIAS_GROUPS) {
  const canonical = group[0];
  for (const variant of group) {
    if (!ALIAS_MAP.has(variant)) ALIAS_MAP.set(variant, canonical);
  }
}

/** Maps a single token to its canonical spelling (e.g. "daal" -> "dal"). */
export function canonicalFoodToken(token: string): string {
  const clean = token.toLowerCase().trim();
  return ALIAS_MAP.get(clean) ?? clean;
}

/** Maps every token in a phrase to its canonical spelling. */
export function canonicalizeFoodText(text: string): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((token) => canonicalFoodToken(token))
    .join(' ')
    .trim();
}
