/**
 * 仅开发环境使用：访问 ?demo=1 时写入一组示例数据，方便预览界面设计效果。
 * 生产构建中 import.meta.env.DEV 为 false，此逻辑不会执行。
 */
import { PRESET_FOODS } from '../data/presetFoods';
import type { DailyExercise, ExerciseType, FoodLogEntry, MealType } from '../types/nutrition';
import { createEmptyNutrients, getTodayDateStr, scaleNutrients, shiftDateStr } from '../utils/nutrition';

type PlanItem = [foodId: string, meal: MealType, servings: number];

const DAY_PLANS: PlanItem[][] = [
  [
    ['preset-bcpark-toast', 'breakfast', 2],
    ['preset-ouya-milk', 'breakfast', 1],
    ['preset-maixiaobao-chicken', 'lunch', 3],
    ['preset-cabbage', 'lunch', 2],
    ['preset-whey-30g', 'snack', 1],
    ['preset-banana', 'snack', 1],
    ['preset-maixiaobao-chicken', 'dinner', 2],
    ['preset-purple-cabbage', 'dinner', 1.5],
    ['preset-tomato', 'dinner', 1]
  ],
  [
    ['preset-bcpark-toast', 'breakfast', 2],
    ['preset-ouya-milk', 'breakfast', 1],
    ['preset-kiwi', 'breakfast', 1],
    ['preset-maixiaobao-chicken', 'lunch', 2],
    ['preset-bcpark-toast', 'lunch', 2],
    ['preset-nuts', 'snack', 1],
    ['preset-whey-30g', 'dinner', 1],
    ['preset-cabbage', 'dinner', 2],
    ['preset-dark-choc-72', 'snack', 2]
  ],
  [
    ['preset-ouya-milk', 'breakfast', 1],
    ['preset-green-apple', 'breakfast', 1],
    ['preset-maixiaobao-chicken', 'lunch', 3],
    ['preset-bcpark-toast', 'lunch', 3],
    ['preset-electrolyte-3g', 'snack', 1],
    ['preset-whey-30g', 'snack', 1],
    ['preset-tomato', 'dinner', 2],
    ['preset-purple-cabbage', 'dinner', 1]
  ]
];

const EXERCISE_PLAN: Record<number, [ExerciseType, number]> = {
  0: ['strength', 60],
  2: ['jogging', 35],
  3: ['strength', 55],
  5: ['hiit', 25],
  7: ['strength', 60],
  9: ['cycling', 45],
  10: ['strength', 50],
  12: ['jogging', 40]
};

export function seedDemoData(): void {
  const today = getTodayDateStr();
  const logs: FoodLogEntry[] = [];
  const exercises: Record<string, DailyExercise> = {};
  const lastUsed: Record<string, number> = {};
  let ts = Date.now() - 20 * 86400000;

  for (let offset = 20; offset >= 0; offset--) {
    const date = shiftDateStr(today, -offset);
    if (offset === 4 || offset === 11) continue; // 留两天空白，模拟漏记
    let plan = DAY_PLANS[offset % DAY_PLANS.length];
    if (offset === 0) {
      // 今天只吃了早餐、午餐和加餐
      plan = plan.filter(([, meal]) => meal !== 'dinner');
    }
    plan.forEach(([foodId, meal, servings], idx) => {
      const food = PRESET_FOODS.find((f) => f.id === foodId);
      if (!food) return;
      const grams = Math.round(food.gramsPerServing * servings * 10) / 10;
      ts += 60000;
      logs.push({
        id: `demo-${date}-${idx}`,
        date,
        mealType: meal,
        foodName: food.name,
        source: 'preset',
        foodItemId: food.id,
        inputMode: 'servings',
        quantity: servings,
        gramsPerServing: food.gramsPerServing,
        servingLabel: food.servingLabel,
        totalGrams: grams,
        nutrients: scaleNutrients(food.per100g, grams),
        createdAt: ts
      });
      lastUsed[food.id] = ts;
    });

    const ex = EXERCISE_PLAN[offset];
    exercises[date] = ex
      ? { exercised: true, exerciseType: ex[0], durationMinutes: ex[1] }
      : { exercised: false, exerciseType: 'strength', durationMinutes: 45 };
  }

  // 今天加一条 AI 拍照识别记录
  logs.push({
    id: 'demo-ai-today',
    date: today,
    mealType: 'lunch',
    foodName: '番茄炒蛋',
    source: 'ai',
    inputMode: 'grams',
    quantity: 180,
    gramsPerServing: 180,
    servingLabel: '份',
    totalGrams: 180,
    nutrients: createEmptyNutrients({
      calories: 194,
      protein: 10.6,
      carbs: 8.1,
      fat: 13.3,
      fiber: 1.4,
      sodium: 520
    }),
    createdAt: Date.now()
  });

  localStorage.setItem(
    'fitbite_v1_profile',
    JSON.stringify({
      gender: 'male',
      age: 26,
      heightCm: 175,
      weightKg: 70,
      activityLevel: 'light',
      goal: 'cut',
      nutrientMode: 'simple'
    })
  );
  localStorage.setItem('fitbite_v1_logs', JSON.stringify(logs));
  localStorage.setItem('fitbite_v1_daily_exercises', JSON.stringify(exercises));
  localStorage.setItem('fitbite_v1_food_last_used', JSON.stringify(lastUsed));
  localStorage.setItem(
    'fitbite_v1_consult_messages',
    JSON.stringify([
      {
        id: 'demo-q1',
        role: 'user',
        content: '结合我今天和近7天数据，分析哪里需要改进？',
        createdAt: Date.now() - 60000
      },
      {
        id: 'demo-a1',
        role: 'assistant',
        content:
          '整体来看你近 7 天热量控制稳定，平均略低于目标，符合减脂节奏。\n\n需要注意的 3 点：\n1. 蛋白质日均约 105g，离目标 140g 还差一截，可以每天多加 1 份蛋白粉（30g）或 2 袋鸡胸肉。\n2. 膳食纤维偏低，晚餐的紫甘蓝 / 球包菜可以加到 200g。\n3. 鸡胸肉钠含量较高，搭配电解质时注意当天总钠别超过 2000mg。',
        createdAt: Date.now() - 30000
      }
    ])
  );
}
