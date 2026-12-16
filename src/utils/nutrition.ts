import type {
  ActivityLevel,
  DailyExercise,
  DailyTargets,
  ExerciseEntry,
  ExerciseType,
  FitnessGoal,
  FoodItem,
  FoodLogEntry,
  LogInputMode,
  MealCombo,
  MealType,
  NutrientKey,
  NutrientMeta,
  NutrientMode,
  NutrientValues,
  UserProfile
} from '../types/nutrition';

export const NUTRIENT_METADATA: NutrientMeta[] = [
  { key: 'calories', label: '热量', unit: 'kcal', group: 'simple', decimals: 0 },
  { key: 'protein', label: '蛋白质', unit: 'g', group: 'simple', decimals: 1 },
  { key: 'carbs', label: '碳水化合物', unit: 'g', group: 'simple', decimals: 1 },
  { key: 'fat', label: '脂肪', unit: 'g', group: 'simple', decimals: 1 },
  { key: 'fiber', label: '膳食纤维', unit: 'g', group: 'simple', decimals: 1 },
  {
    key: 'sodium',
    label: '钠（建议上限）',
    unit: 'mg',
    group: 'simple',
    decimals: 0,
    isUpperLimit: true
  },
  { key: 'calcium', label: '钙', unit: 'mg', group: 'mineral', decimals: 0 },
  { key: 'iron', label: '铁', unit: 'mg', group: 'mineral', decimals: 1 },
  { key: 'potassium', label: '钾', unit: 'mg', group: 'mineral', decimals: 0 },
  { key: 'magnesium', label: '镁', unit: 'mg', group: 'mineral', decimals: 0 },
  { key: 'zinc', label: '锌', unit: 'mg', group: 'mineral', decimals: 1 },
  { key: 'selenium', label: '硒', unit: 'μg', group: 'mineral', decimals: 1 },
  { key: 'vitaminA', label: '维生素 A', unit: 'μg', group: 'vitamin', decimals: 0 },
  { key: 'vitaminC', label: '维生素 C', unit: 'mg', group: 'vitamin', decimals: 0 },
  { key: 'vitaminD', label: '维生素 D', unit: 'μg', group: 'vitamin', decimals: 1 },
  { key: 'vitaminB1', label: '维生素 B1', unit: 'mg', group: 'vitamin', decimals: 2 },
  { key: 'vitaminB2', label: '维生素 B2', unit: 'mg', group: 'vitamin', decimals: 2 },
  { key: 'vitaminB6', label: '维生素 B6', unit: 'mg', group: 'vitamin', decimals: 2 }
];

export const ALL_NUTRIENT_KEYS: NutrientKey[] = NUTRIENT_METADATA.map((item) => item.key);

export const SIMPLE_NUTRIENT_KEYS: NutrientKey[] = [
  'calories',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'sodium'
];

export const MICRO_BASE_KEYS: NutrientKey[] = ['fiber', 'sodium'];

export const MINERAL_NUTRIENT_KEYS: NutrientKey[] = [
  'calcium',
  'iron',
  'potassium',
  'magnesium',
  'zinc',
  'selenium'
];

export const VITAMIN_NUTRIENT_KEYS: NutrientKey[] = [
  'vitaminA',
  'vitaminC',
  'vitaminD',
  'vitaminB1',
  'vitaminB2',
  'vitaminB6'
];

export const CUSTOMIZABLE_MICRO_KEYS: NutrientKey[] = [
  ...MICRO_BASE_KEYS,
  ...MINERAL_NUTRIENT_KEYS,
  ...VITAMIN_NUTRIENT_KEYS
];

export const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; factor: number; desc: string }[] = [
  { value: 'sedentary', label: '久坐少动', factor: 1.2, desc: '主要坐姿办公，日常步行少' },
  { value: 'light', label: '轻度日常活动', factor: 1.3, desc: '上下班通勤步行或做家务' },
  { value: 'moderate', label: '中等日常活动', factor: 1.4, desc: '日常走动较多、站立办公' },
  { value: 'active', label: '高活动工作', factor: 1.5, desc: '经常外勤跑动或站立工作' },
  { value: 'very_active', label: '重体力日常', factor: 1.65, desc: '重体力劳动为主' }
];

export const EXERCISE_OPTIONS: { value: ExerciseType; label: string; met: number }[] = [
  { value: 'strength', label: '力量训练 / 举铁', met: 5.0 },
  { value: 'jogging', label: '慢跑 / 有氧跑', met: 7.5 },
  { value: 'cycling', label: '骑行 / 动感单车', met: 6.5 },
  { value: 'walking', label: '快走 / 爬坡走', met: 3.8 },
  { value: 'hiit', label: 'HIIT / 跳绳 / 球类', met: 8.5 },
  { value: 'swimming', label: '游泳', met: 7.0 },
  { value: 'yoga', label: '瑜伽 / 拉伸', met: 2.8 }
];

export const GOAL_OPTIONS: { value: FitnessGoal; label: string; delta: number; desc: string }[] = [
  { value: 'cut', label: '减脂塑形', delta: -400, desc: '制造适度热量缺口，高蛋白保肌肉' },
  { value: 'maintain', label: '健康维持', delta: 0, desc: '热量收支平衡，保持当前体重' },
  { value: 'bulk', label: '增肌增重', delta: 300, desc: '适度热量盈余，配合力量训练' }
];

export const MEAL_OPTIONS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: '早餐' },
  { value: 'lunch', label: '午餐' },
  { value: 'dinner', label: '晚餐' },
  { value: 'snack', label: '加餐' }
];

export function createEmptyNutrients(partial: Partial<NutrientValues> = {}): NutrientValues {
  const base: NutrientValues = {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    sodium: 0,
    calcium: 0,
    iron: 0,
    potassium: 0,
    magnesium: 0,
    zinc: 0,
    selenium: 0,
    vitaminA: 0,
    vitaminC: 0,
    vitaminD: 0,
    vitaminB1: 0,
    vitaminB2: 0,
    vitaminB6: 0
  };
  for (const key of ALL_NUTRIENT_KEYS) {
    const val = partial[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      base[key] = val;
    }
  }
  return base;
}

function roundByKey(key: NutrientKey, value: number): number {
  const meta = NUTRIENT_METADATA.find((item) => item.key === key);
  const decimals = meta?.decimals ?? 1;
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function scaleNutrients(per100g: NutrientValues, totalGrams: number): NutrientValues {
  const ratio = Math.max(0, totalGrams) / 100;
  const result = createEmptyNutrients();
  for (const key of ALL_NUTRIENT_KEYS) {
    result[key] = roundByKey(key, (per100g[key] || 0) * ratio);
  }
  return result;
}

/**
 * 内部保留 4 位小数精度，确保 3g/5g 这类小份规格在换算回克数或份数时不会产生明显舍入误差
 */
export function convertPerServingToPer100g(
  perServing: Partial<NutrientValues>,
  gramsPerServing: number
): NutrientValues {
  const safeGrams = gramsPerServing > 0 ? gramsPerServing : 100;
  const ratio = 100 / safeGrams;
  const normalized = createEmptyNutrients(perServing);
  const result = createEmptyNutrients();
  for (const key of ALL_NUTRIENT_KEYS) {
    result[key] = Math.round(normalized[key] * ratio * 10000) / 10000;
  }
  return result;
}

export function sumNutrients(items: NutrientValues[]): NutrientValues {
  const result = createEmptyNutrients();
  for (const item of items) {
    for (const key of ALL_NUTRIENT_KEYS) {
      result[key] += item[key] || 0;
    }
  }
  for (const key of ALL_NUTRIENT_KEYS) {
    result[key] = roundByKey(key, result[key]);
  }
  return result;
}

export function estimateCaloriesFromMacros(protein: number, carbs: number, fat: number): number {
  return Math.round(Math.max(0, protein) * 4 + Math.max(0, carbs) * 4 + Math.max(0, fat) * 9);
}

/**
 * 如果 AI 估算或手动输入的热量与三大营养素按 4/4/9 换算偏差过大（>25%），
 * 以宏量营养素能量守恒值校正，保证数据自洽。
 */
export function normalizeNutrientsWithAtwater(input: Partial<NutrientValues>): NutrientValues {
  const clean = createEmptyNutrients(input);
  const macroCalories = estimateCaloriesFromMacros(clean.protein, clean.carbs, clean.fat);
  if (macroCalories > 0) {
    if (clean.calories <= 0) {
      clean.calories = macroCalories;
    } else {
      const diffRatio = Math.abs(clean.calories - macroCalories) / macroCalories;
      if (diffRatio > 0.25) {
        clean.calories = macroCalories;
      }
    }
  }
  return clean;
}

/**
 * 将当日运动统一规范化为运动条目数组，自动兼容旧版单条结构
 */
export function normalizeExerciseEntries(exercise?: DailyExercise): ExerciseEntry[] {
  if (!exercise || !exercise.exercised) {
    return [];
  }
  if (Array.isArray(exercise.items) && exercise.items.length > 0) {
    return exercise.items;
  }
  return [
    {
      id: 'legacy-0',
      exerciseType: exercise.exerciseType || 'strength',
      durationMinutes: exercise.durationMinutes > 0 ? exercise.durationMinutes : 0,
      customCalories: exercise.customCalories
    }
  ];
}

export function calculateEntryAutoBurn(weightKg: number, entry: ExerciseEntry): number {
  if (!entry || entry.durationMinutes <= 0) {
    return 0;
  }
  const safeWeight = Math.max(30, Math.min(250, weightKg || 65));
  const met = EXERCISE_OPTIONS.find((item) => item.value === entry.exerciseType)?.met ?? 5.0;
  const netMet = Math.max(0.5, met - 1);
  return Math.round(((netMet * 3.5 * safeWeight) / 200) * entry.durationMinutes);
}

export function calculateEntryBurn(weightKg: number, entry: ExerciseEntry): number {
  if (!entry) return 0;
  if (
    typeof entry.customCalories === 'number' &&
    Number.isFinite(entry.customCalories) &&
    entry.customCalories >= 0
  ) {
    return Math.round(entry.customCalories);
  }
  return calculateEntryAutoBurn(weightKg, entry);
}

/**
 * 按运动类型 MET 与时长自动估算今日所有运动条目的净热量消耗总和（不含指定热量）
 */
export function calculateAutoExerciseBurn(weightKg: number, exercise?: DailyExercise): number {
  const entries = normalizeExerciseEntries(exercise);
  return entries.reduce((sum, entry) => sum + calculateEntryAutoBurn(weightKg, entry), 0);
}

/**
 * 计算今日专门运动净热量消耗总和：逐项判断手动指定热量或自动 MET 计算并累加
 */
export function calculateExerciseBurn(weightKg: number, exercise?: DailyExercise): number {
  const entries = normalizeExerciseEntries(exercise);
  return entries.reduce((sum, entry) => sum + calculateEntryBurn(weightKg, entry), 0);
}

export function summarizeDailyExercise(
  weightKg: number,
  exercise?: DailyExercise
): {
  exercised: boolean;
  entries: ExerciseEntry[];
  totalMinutes: number;
  totalBurn: number;
  summaryLabel: string;
} {
  const entries = normalizeExerciseEntries(exercise);
  if (entries.length === 0) {
    return {
      exercised: false,
      entries: [],
      totalMinutes: 0,
      totalBurn: 0,
      summaryLabel: ''
    };
  }
  const totalMinutes = entries.reduce((acc, item) => acc + Math.max(0, item.durationMinutes || 0), 0);
  const totalBurn = entries.reduce((acc, item) => acc + calculateEntryBurn(weightKg, item), 0);
  const labels = entries.map(
    (item) => EXERCISE_OPTIONS.find((o) => o.value === item.exerciseType)?.label ?? '运动'
  );
  const uniqueLabels = Array.from(new Set(labels));
  return {
    exercised: true,
    entries,
    totalMinutes,
    totalBurn,
    summaryLabel: uniqueLabels.join(' + ')
  };
}

/**
 * 基于 Mifflin-St Jeor 基础代谢 + 日常基础活动 + 今日实际运动消耗 + 目标微调 计算每日推荐值
 */
export function calculateDailyTargets(
  profile: UserProfile,
  exercise?: DailyExercise
): DailyTargets {
  const weight = Math.max(30, Math.min(250, profile.weightKg || 65));
  const height = Math.max(120, Math.min(230, profile.heightCm || 172));
  const age = Math.max(14, Math.min(95, profile.age || 26));

  const genderOffset = profile.gender === 'male' ? 5 : -161;
  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + genderOffset);

  const lifestyleFactor =
    ACTIVITY_OPTIONS.find((item) => item.value === profile.activityLevel)?.factor ?? 1.3;
  const baseBurn = Math.round(bmr * lifestyleFactor);
  const exerciseBurn = calculateExerciseBurn(weight, exercise);
  const tdee = baseBurn + exerciseBurn;

  const goalDelta = GOAL_OPTIONS.find((item) => item.value === profile.goal)?.delta ?? 0;
  const minSafeCalories = profile.gender === 'male' ? 1400 : 1200;
  const computedCalories = Math.max(minSafeCalories, tdee + goalDelta);

  const hasCustomCal = typeof profile.customCalories === 'number' && profile.customCalories > 0;
  const hasCustomP = typeof profile.customProtein === 'number' && profile.customProtein > 0;
  const hasCustomC = typeof profile.customCarbs === 'number' && profile.customCarbs > 0;
  const hasCustomF = typeof profile.customFat === 'number' && profile.customFat > 0;
  const hasAnyCustomMacro = hasCustomP || hasCustomC || hasCustomF;

  // 先算出参考热量，用于计算未单独微调的三大营养素默认值
  const baselineCalForMacros = hasCustomCal ? Math.round(profile.customCalories!) : computedCalories;

  const proteinPerKg =
    profile.goal === 'cut' ? 2.0 : profile.goal === 'bulk' ? 1.8 : 1.5;
  const rawProtein = Math.round(weight * proteinPerKg);
  const maxProteinByCal = Math.round((baselineCalForMacros * 0.45) / 4);
  const defaultProtein = Math.min(rawProtein, maxProteinByCal);

  const defaultFat = Math.max(
    Math.round(weight * 0.65),
    Math.round((baselineCalForMacros * 0.27) / 9)
  );

  // 默认碳水基于默认蛋白与默认脂肪计算，确保用户单独微调蛋白或脂肪时，碳水不会跟着联动抵消热量变化
  const defaultCarbs = Math.round(
    Math.max(120, baselineCalForMacros - defaultProtein * 4 - defaultFat * 9) / 4
  );

  const targetProtein = hasCustomP ? Math.round(profile.customProtein!) : defaultProtein;
  const targetFat = hasCustomF ? Math.round(profile.customFat!) : defaultFat;
  const targetCarbs = hasCustomC ? Math.round(profile.customCarbs!) : defaultCarbs;

  // 如果用户填写了自定义热量，严格用自定义热量；如果只微调了蛋白/碳水/脂肪而没锁热量，则根据微调后的宏量重算热量
  const targetCalories = hasCustomCal
    ? Math.round(profile.customCalories!)
    : hasAnyCustomMacro
      ? estimateCaloriesFromMacros(targetProtein, targetCarbs, targetFat)
      : computedCalories;

  const isMale = profile.gender === 'male';
  const autoCalories = computedCalories;
  const fiberTarget = Math.min(35, Math.max(25, Math.round((targetCalories / 1000) * 14)));
  const autoFiber = Math.min(35, Math.max(25, Math.round((autoCalories / 1000) * 14)));

  const autoNutrients: NutrientValues = {
    calories: autoCalories,
    protein: defaultProtein,
    carbs: defaultCarbs,
    fat: defaultFat,
    fiber: autoFiber,
    sodium: 2000,
    calcium: age >= 50 ? 1000 : 800,
    iron: isMale ? 12 : age >= 50 ? 12 : 20,
    potassium: 2000,
    magnesium: 330,
    zinc: isMale ? 12.5 : 7.5,
    selenium: 60,
    vitaminA: isMale ? 800 : 700,
    vitaminC: 100,
    vitaminD: age >= 65 ? 15 : 10,
    vitaminB1: isMale ? 1.4 : 1.2,
    vitaminB2: isMale ? 1.4 : 1.2,
    vitaminB6: age >= 50 ? 1.6 : 1.4
  };

  const nutrients: NutrientValues = {
    ...autoNutrients,
    calories: targetCalories,
    protein: targetProtein,
    carbs: targetCarbs,
    fat: targetFat,
    fiber: fiberTarget
  };

  let isMicroOverride = false;
  if (profile.customNutrients) {
    for (const key of CUSTOMIZABLE_MICRO_KEYS) {
      const customVal = profile.customNutrients[key];
      if (typeof customVal === 'number' && Number.isFinite(customVal) && customVal > 0) {
        nutrients[key] = roundByKey(key, customVal);
        isMicroOverride = true;
      }
    }
  }

  return {
    bmr,
    baseBurn,
    exerciseBurn,
    tdee,
    isCustomOverride: hasCustomCal || hasAnyCustomMacro,
    isMicroOverride,
    autoNutrients,
    nutrients
  };
}

export function sortFoodsByLastUsed(
  foods: FoodItem[],
  lastUsedMap: Record<string, number>,
  customFirst = true
): FoodItem[] {
  return [...foods].sort((a, b) => {
    if (customFirst && a.isCustom !== b.isCustom) {
      return a.isCustom ? -1 : 1;
    }
    const tA = lastUsedMap[a.id] ?? 0;
    const tB = lastUsedMap[b.id] ?? 0;
    if (tA !== tB) return tB - tA;
    return 0;
  });
}

export function getVisibleNutrientKeys(mode: NutrientMode): NutrientKey[] {
  return mode === 'simple' ? SIMPLE_NUTRIENT_KEYS : ALL_NUTRIENT_KEYS;
}

export function formatNutrientValue(key: NutrientKey, value: number): string {
  const meta = NUTRIENT_METADATA.find((item) => item.key === key);
  const decimals = meta?.decimals ?? 1;
  return Number.isFinite(value) ? Number(value.toFixed(decimals)).toString() : '0';
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateStr(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + offsetDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * 仅修改单条饮食记录的计量方式与份数/克数，按原有（或指定）每100g营养密度等比重算，不影响食物库预设。
 */
export function updateFoodLogEntryPortion(
  entry: FoodLogEntry,
  inputMode: LogInputMode,
  quantityOrGrams: number,
  per100gOverride?: NutrientValues
): Pick<FoodLogEntry, 'inputMode' | 'quantity' | 'totalGrams' | 'nutrients'> {
  const basePer100g =
    per100gOverride ??
    convertPerServingToPer100g(entry.nutrients, entry.totalGrams > 0 ? entry.totalGrams : 100);
  const safeGramsPerServing = entry.gramsPerServing > 0 ? entry.gramsPerServing : 100;
  const cleanQty = Math.max(0.1, quantityOrGrams);
  const totalGrams =
    inputMode === 'servings'
      ? Math.max(0.1, Math.round(cleanQty * safeGramsPerServing * 10) / 10)
      : Math.max(0.1, Math.round(cleanQty * 10) / 10);
  return {
    inputMode,
    quantity: Math.round(cleanQty * 100) / 100,
    totalGrams,
    nutrients: scaleNutrients(basePer100g, totalGrams)
  };
}

/**
 * 将常用套餐展开为当餐饮食记录列表，支持记入前对单项做勾选过滤或临时克数微调。
 */
export function buildLogsFromMealCombo(
  combo: MealCombo,
  date: string,
  mealType: MealType,
  overrides?: Record<string, { checked: boolean; totalGrams: number }>,
  nowTs = Date.now()
): FoodLogEntry[] {
  const entries: FoodLogEntry[] = [];
  combo.items.forEach((item, idx) => {
    const ov = overrides?.[item.id];
    if (ov && !ov.checked) return;
    const finalGrams = Math.max(
      0,
      Math.round((ov ? ov.totalGrams : item.totalGrams) * 10) / 10
    );
    if (finalGrams <= 0) return;

    const isUnchanged = !ov || Math.abs(finalGrams - item.totalGrams) < 0.05;
    const inputMode: LogInputMode = isUnchanged ? item.inputMode : 'grams';
    const quantity = isUnchanged ? item.quantity : finalGrams;

    entries.push({
      id: `log-combo-${nowTs}-${idx}`,
      date,
      mealType,
      foodName: item.foodName,
      source: item.foodItemId?.startsWith('custom-') ? 'custom' : 'preset',
      foodItemId: item.foodItemId,
      inputMode,
      quantity,
      gramsPerServing: item.gramsPerServing,
      servingLabel: item.servingLabel,
      totalGrams: finalGrams,
      nutrients: scaleNutrients(item.per100g, finalGrams),
      createdAt: nowTs + idx
    });
  });
  return entries;
}
