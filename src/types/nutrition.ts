export type Gender = 'male' | 'female';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type FitnessGoal = 'cut' | 'maintain' | 'bulk';

export type NutrientMode = 'simple' | 'full';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type ExerciseType =
  | 'strength'
  | 'jogging'
  | 'cycling'
  | 'walking'
  | 'hiit'
  | 'swimming'
  | 'yoga';

export interface ExerciseEntry {
  id: string;
  exerciseType: ExerciseType;
  durationMinutes: number;
  customCalories?: number; // 该项运动指定的消耗热量（kcal），留空自动按类型与时长估算
}

export interface DailyExercise {
  exercised: boolean;
  exerciseType: ExerciseType; // 兼容旧版单条结构（主运动类型）
  durationMinutes: number; // 兼容旧版或汇总总时长
  customCalories?: number; // 兼容旧版单条指定热量
  items?: ExerciseEntry[]; // 同一天多项运动明细列表
}

export type NutrientKey =
  | 'calories'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'fiber'
  | 'sodium'
  | 'calcium'
  | 'iron'
  | 'potassium'
  | 'magnesium'
  | 'zinc'
  | 'selenium'
  | 'vitaminA'
  | 'vitaminC'
  | 'vitaminD'
  | 'vitaminB1'
  | 'vitaminB2'
  | 'vitaminB6';

export interface NutrientValues {
  calories: number; // 千卡 (kcal)
  protein: number; // 克 (g)
  carbs: number; // 克 (g)
  fat: number; // 克 (g)
  fiber: number; // 克 (g)
  sodium: number; // 毫克 (mg)
  calcium: number; // 毫克 (mg)
  iron: number; // 毫克 (mg)
  potassium: number; // 毫克 (mg)
  magnesium: number; // 毫克 (mg)
  zinc: number; // 毫克 (mg)
  selenium: number; // 微克 (μg)
  vitaminA: number; // 微克 (μg)
  vitaminC: number; // 毫克 (mg)
  vitaminD: number; // 微克 (μg)
  vitaminB1: number; // 毫克 (mg)
  vitaminB2: number; // 毫克 (mg)
  vitaminB6: number; // 毫克 (mg)
}

export interface NutrientMeta {
  key: NutrientKey;
  label: string;
  unit: string;
  group: 'simple' | 'mineral' | 'vitamin';
  decimals: number;
  isUpperLimit?: boolean;
}

export interface UserProfile {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: FitnessGoal;
  nutrientMode: NutrientMode;
  cheatDayIntervalDays?: number; // 放纵餐建议间隔天数，0 表示关闭提醒，默认 7
  customCalories?: number;
  customProtein?: number;
  customCarbs?: number;
  customFat?: number;
  customNutrients?: Partial<Record<NutrientKey, number>>; // 膳食纤维、钠与各微量元素的用户自定义建议量
}

export interface DailyTargets {
  bmr: number;
  baseBurn: number;
  exerciseBurn: number;
  tdee: number;
  isCustomOverride: boolean;
  isMicroOverride: boolean;
  autoNutrients: NutrientValues;
  nutrients: NutrientValues;
}

export type FoodCategory = string;

export const DEFAULT_FOOD_CATEGORIES: FoodCategory[] = [
  '主食',
  '肉蛋奶',
  '蔬果',
  '豆制品',
  '坚果油脂',
  '补剂饮品',
  '家常菜',
  '其他'
];

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  isCustom: boolean;
  servingLabel: string; // 例如：个、勺、片、袋、块、份
  gramsPerServing: number; // 1 份对应的克数
  per100g: NutrientValues;
  note?: string;
}

export type LogInputMode = 'grams' | 'servings';

export interface FoodLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  foodName: string;
  source: 'preset' | 'custom' | 'ai' | 'manual';
  foodItemId?: string;
  inputMode: LogInputMode;
  quantity: number; // 份数或克数
  gramsPerServing: number;
  servingLabel: string;
  totalGrams: number;
  nutrients: NutrientValues;
  aiNotes?: string;
  imageThumb?: string;
  createdAt: number;
}

export interface MealComboItem {
  id: string;
  foodItemId?: string;
  foodName: string;
  inputMode: LogInputMode;
  quantity: number;
  gramsPerServing: number;
  servingLabel: string;
  totalGrams: number;
  per100g: NutrientValues;
}

export interface MealCombo {
  id: string;
  name: string;
  items: MealComboItem[];
  createdAt: number;
  lastUsedAt?: number;
}

export type AIProviderPreset =
  | 'zhipu'
  | 'deepseek'
  | 'qwen'
  | 'siliconflow'
  | 'openai'
  | 'gemini_openai'
  | 'custom';

export interface AISettings {
  providerPreset: AIProviderPreset;
  baseUrl: string;
  apiKey: string;
  model: string; // 拍照识图使用的视觉模型
  chatModel?: string; // 问诊与月报使用的极速纯文本模型（留空则复用 model）
}

export interface AIFoodRecognitionItem {
  name: string;
  category: FoodCategory;
  estimatedGrams: number;
  servingLabel: string;
  servings: number;
  nutrients: NutrientValues;
  confidenceNote?: string;
}

export interface AIFoodRecognitionResult {
  summary: string;
  items: AIFoodRecognitionItem[];
}
