/**
 * 仅开发环境使用：访问 ?demo=1 时写入恰好 10 天的完整测试数据，方便预览统计圆盘图、趋势曲线与各页面效果。
 * 生产构建中 import.meta.env.DEV 为 false，此逻辑不会执行。
 */
import { PRESET_FOODS } from '../data/presetFoods';
import type {
  DailyExercise,
  ExerciseType,
  FoodItem,
  FoodLogEntry,
  MealType
} from '../types/nutrition';
import {
  createEmptyNutrients,
  getTodayDateStr,
  scaleNutrients,
  shiftDateStr
} from '../utils/nutrition';

const CUSTOM_EGG: FoodItem = {
  id: 'custom-demo-egg',
  name: '水煮鸡蛋',
  category: '肉蛋奶',
  isCustom: true,
  servingLabel: '个',
  gramsPerServing: 50,
  note: '测试自定义卡片（1 个约 50g）',
  per100g: createEmptyNutrients({
    calories: 144,
    protein: 12.6,
    carbs: 1.1,
    fat: 9.5,
    fiber: 0,
    sodium: 132,
    calcium: 56,
    iron: 2.0,
    potassium: 138,
    magnesium: 12,
    zinc: 1.3,
    selenium: 30,
    vitaminA: 234,
    vitaminC: 0,
    vitaminD: 2.0,
    vitaminB1: 0.11,
    vitaminB2: 0.45,
    vitaminB6: 0.17
  })
};

type PlanEntry = {
  foodId: string;
  meal: MealType;
  grams: number;
};

// 3 套日常食谱轮换覆盖连续 10 天（包含同天 50g 鸡蛋 + 100g 鸡蛋，方便验证合并统计）
const DAY_PLANS: PlanEntry[][] = [
  [
    { foodId: 'custom-demo-egg', meal: 'breakfast', grams: 50 }, // 1 个鸡蛋
    { foodId: 'preset-bcpark-toast', meal: 'breakfast', grams: 80 },
    { foodId: 'preset-ouya-milk', meal: 'breakfast', grams: 250 },
    { foodId: 'custom-demo-egg', meal: 'lunch', grams: 100 }, // 2 个鸡蛋 -> 应与早餐 50g 合并为 150g
    { foodId: 'preset-maixiaobao-chicken', meal: 'lunch', grams: 150 },
    { foodId: 'preset-cabbage', meal: 'lunch', grams: 200 },
    { foodId: 'preset-whey-30g', meal: 'snack', grams: 30 },
    { foodId: 'preset-electrolyte-3g', meal: 'snack', grams: 3 },
    { foodId: 'preset-banana', meal: 'snack', grams: 110 },
    { foodId: 'preset-maixiaobao-chicken', meal: 'dinner', grams: 100 },
    { foodId: 'preset-purple-cabbage', meal: 'dinner', grams: 150 },
    { foodId: 'preset-tomato', meal: 'dinner', grams: 150 }
  ],
  [
    { foodId: 'custom-demo-egg', meal: 'breakfast', grams: 100 },
    { foodId: 'preset-bcpark-toast', meal: 'breakfast', grams: 80 },
    { foodId: 'preset-ouya-milk', meal: 'breakfast', grams: 250 },
    { foodId: 'preset-kiwi', meal: 'breakfast', grams: 80 },
    { foodId: 'preset-maixiaobao-chicken', meal: 'lunch', grams: 150 },
    { foodId: 'preset-bcpark-toast', meal: 'lunch', grams: 80 },
    { foodId: 'preset-nuts', meal: 'snack', grams: 25 },
    { foodId: 'preset-dark-choc-72', meal: 'snack', grams: 10 },
    { foodId: 'preset-whey-30g', meal: 'dinner', grams: 30 },
    { foodId: 'preset-cabbage', meal: 'dinner', grams: 220 },
    { foodId: 'preset-tomato', meal: 'dinner', grams: 150 }
  ],
  [
    { foodId: 'preset-ouya-milk', meal: 'breakfast', grams: 250 },
    { foodId: 'preset-green-apple', meal: 'breakfast', grams: 180 },
    { foodId: 'custom-demo-egg', meal: 'breakfast', grams: 50 },
    { foodId: 'preset-maixiaobao-chicken', meal: 'lunch', grams: 200 },
    { foodId: 'preset-bcpark-toast', meal: 'lunch', grams: 120 },
    { foodId: 'preset-electrolyte-3g', meal: 'snack', grams: 3 },
    { foodId: 'preset-whey-30g', meal: 'snack', grams: 30 },
    { foodId: 'preset-nuts', meal: 'snack', grams: 25 },
    { foodId: 'preset-purple-cabbage', meal: 'dinner', grams: 180 },
    { foodId: 'preset-tomato', meal: 'dinner', grams: 180 },
    { foodId: 'custom-demo-egg', meal: 'dinner', grams: 100 }
  ]
];

const EXERCISE_PLAN: Record<number, [ExerciseType, number]> = {
  0: ['strength', 60],
  1: ['jogging', 35],
  3: ['strength', 55],
  4: ['cycling', 45],
  6: ['hiit', 30],
  7: ['strength', 50],
  9: ['walking', 50]
};

export function seedDemoData(): void {
  const today = getTodayDateStr();
  const allPool: FoodItem[] = [CUSTOM_EGG, ...PRESET_FOODS];
  const logs: FoodLogEntry[] = [];
  const exercises: Record<string, DailyExercise> = {};
  const lastUsed: Record<string, number> = {};
  let ts = Date.now() - 10 * 86400000;

  // 精确生成包含今天在内的连续 10 天记录（offset = 9 到 0，共 10 天）
  for (let offset = 9; offset >= 0; offset--) {
    const date = shiftDateStr(today, -offset);
    const plan = DAY_PLANS[offset % DAY_PLANS.length];

    plan.forEach((entry, idx) => {
      const food = allPool.find((f) => f.id === entry.foodId);
      if (!food) return;
      ts += 60000;
      const isGramsMode = entry.grams % food.gramsPerServing !== 0;
      const servings = Math.round((entry.grams / food.gramsPerServing) * 10) / 10;

      logs.push({
        id: `demo10-${date}-${idx}`,
        date,
        mealType: entry.meal,
        foodName: food.name,
        source: food.isCustom ? 'custom' : 'preset',
        foodItemId: food.id,
        inputMode: isGramsMode ? 'grams' : 'servings',
        quantity: isGramsMode ? entry.grams : servings,
        gramsPerServing: food.gramsPerServing,
        servingLabel: food.servingLabel,
        totalGrams: entry.grams,
        nutrients: scaleNutrients(food.per100g, entry.grams),
        createdAt: ts
      });
      lastUsed[food.id] = ts;
    });

    const ex = EXERCISE_PLAN[offset];
    exercises[date] = ex
      ? { exercised: true, exerciseType: ex[0], durationMinutes: ex[1] }
      : { exercised: false, exerciseType: 'strength', durationMinutes: 45 };
  }

  localStorage.setItem(
    'fitbite_v1_profile',
    JSON.stringify({
      gender: 'male',
      age: 26,
      heightCm: 175,
      weightKg: 70,
      activityLevel: 'light',
      goal: 'cut',
      nutrientMode: 'full',
      cheatDayIntervalDays: 7
    })
  );
  // 3 天前标记为一次放纵餐日（默认 7 天周期下，今天将显示“距下次放纵餐还有 4 天，再坚持坚持”）
  localStorage.setItem(
    'fitbite_v1_cheat_days',
    JSON.stringify({
      [shiftDateStr(today, -3)]: true
    })
  );
  localStorage.setItem('fitbite_v1_custom_foods', JSON.stringify([CUSTOM_EGG]));
  localStorage.setItem('fitbite_v1_hidden_presets', JSON.stringify([]));
  localStorage.setItem('fitbite_v1_logs', JSON.stringify(logs));
  localStorage.setItem('fitbite_v1_daily_exercises', JSON.stringify(exercises));
  localStorage.setItem('fitbite_v1_food_last_used', JSON.stringify(lastUsed));
  localStorage.removeItem('fitbite_v1_dismissed_yesterday_date');
  localStorage.setItem(
    'fitbite_v1_consult_messages',
    JSON.stringify([
      {
        id: 'demo-q1',
        role: 'user',
        content: '结合我近10天的数据，看看蛋白质和微量营养素怎么样？',
        createdAt: Date.now() - 60000
      },
      {
        id: 'demo-a1',
        role: 'assistant',
        content:
          '这 10 天你记录得很规律：\n1. 蛋白质主要来自鸡胸肉、蛋白粉和水煮鸡蛋，基本贴近目标。\n2. 电解质和猕猴桃让钾和维生素 C 表现很好。\n3. 鸡胸肉本身含钠较高，偶尔单日钠会超过 2000mg，可以适当用鸡蛋或纯牛奶替换一袋鸡胸肉。',
        createdAt: Date.now() - 30000
      }
    ])
  );
}
