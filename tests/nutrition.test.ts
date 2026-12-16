import assert from 'node:assert/strict';
import { PRESET_FOODS } from '../src/data/presetFoods.ts';
import {
  GREEN_ENCOURAGEMENTS,
  getCalorieStatusLevel,
  getCheatDayCountdown,
  pickStatusMessage
} from '../src/data/statusMessages.ts';
import {
  buildConsultContext,
  formatCompactConsultContext,
  getActiveChatModel
} from '../src/services/aiConsult.ts';
import { buildLocalFallbackMarkdown } from '../src/services/aiSummary.ts';
import { normalizeFoodCategory, parseAndNormalizeFoodResult } from '../src/services/aiVision.ts';
import {
  buildLogsFromMealCombo,
  calculateAutoExerciseBurn,
  calculateDailyTargets,
  calculateEntryAutoBurn,
  calculateExerciseBurn,
  convertPerServingToPer100g,
  createEmptyNutrients,
  normalizeNutrientsWithAtwater,
  scaleNutrients,
  sortFoodsByLastUsed,
  sumNutrients,
  summarizeDailyExercise,
  updateFoodLogEntryPortion
} from '../src/utils/nutrition.ts';
import {
  buildDailySeries,
  buildMonthStats,
  buildNutrientPieStats,
  buildYesterdayRecap,
  computeTrendMetricAverage,
  getMonthlyReminderInfo
} from '../src/utils/trends.ts';

// 1. 验证无运动与有运动时的每日消耗算法（26岁男性，175cm，70kg，轻度日常活动，减脂）
const baseProfile = {
  gender: 'male' as const,
  age: 26,
  heightCm: 175,
  weightKg: 70,
  activityLevel: 'light' as const,
  goal: 'cut' as const,
  nutrientMode: 'simple' as const
};

const restTargets = calculateDailyTargets(baseProfile, {
  exercised: false,
  exerciseType: 'strength',
  durationMinutes: 60
});
assert.equal(restTargets.bmr, 1669);
assert.equal(restTargets.baseBurn, Math.round(1669 * 1.3));
assert.equal(restTargets.exerciseBurn, 0);
assert.equal(restTargets.tdee, restTargets.baseBurn);
assert.equal(restTargets.nutrients.calories, restTargets.tdee - 400);

const workoutBurn = calculateExerciseBurn(70, {
  exercised: true,
  exerciseType: 'jogging', // MET 7.5 => net 6.5
  durationMinutes: 40
});
assert.equal(workoutBurn, Math.round(((6.5 * 3.5 * 70) / 200) * 40));

const workoutTargets = calculateDailyTargets(baseProfile, {
  exercised: true,
  exerciseType: 'jogging',
  durationMinutes: 40
});
assert.equal(workoutTargets.exerciseBurn, workoutBurn);
assert.equal(workoutTargets.tdee, restTargets.baseBurn + workoutBurn);
assert.equal(workoutTargets.nutrients.calories, workoutTargets.tdee - 400);

// 2. 验证用户微调每日目标后，热量严格按微调结果计算
const customCalTargets = calculateDailyTargets({
  ...baseProfile,
  customCalories: 1950
});
assert.equal(customCalTargets.isCustomOverride, true);
assert.equal(customCalTargets.nutrients.calories, 1950);

// 只微调蛋白/碳水/脂肪时，热量应按 4*P + 4*C + 9*F 重算，不保持原值
const customMacroTargets = calculateDailyTargets({
  ...baseProfile,
  customProtein: 160,
  customCarbs: 150,
  customFat: 50
});
assert.equal(customMacroTargets.isCustomOverride, true);
assert.equal(customMacroTargets.nutrients.calories, 160 * 4 + 150 * 4 + 50 * 9);

// 仅单独微调脂肪时，碳水和蛋白质应保持不变，总热量随之变化
const fatOnlyTargets = calculateDailyTargets({
  ...baseProfile,
  customFat: 80
});
assert.equal(fatOnlyTargets.nutrients.protein, restTargets.nutrients.protein);
assert.equal(fatOnlyTargets.nutrients.carbs, restTargets.nutrients.carbs);
assert.equal(fatOnlyTargets.nutrients.fat, 80);
assert.notEqual(fatOnlyTargets.nutrients.calories, restTargets.nutrients.calories);

// 3. 验证用户指定内置食物库严格为 13 项，且小份包装（3g 电解质 / 30g 蛋白粉）换算准确
assert.equal(PRESET_FOODS.length, 13);

const electrolyte = PRESET_FOODS.find((f) => f.id === 'preset-electrolyte-3g')!;
const oneElectrolyte = scaleNutrients(electrolyte.per100g, 3);
assert.equal(oneElectrolyte.carbs, 0.6);
assert.equal(oneElectrolyte.sodium, 14);
assert.equal(oneElectrolyte.potassium, 300);
assert.equal(oneElectrolyte.magnesium, 100);
assert.equal(oneElectrolyte.vitaminC, 50);

const whey = PRESET_FOODS.find((f) => f.id === 'preset-whey-30g')!;
const oneScoopWhey = scaleNutrients(whey.per100g, 30);
assert.equal(oneScoopWhey.protein, 21);
assert.equal(oneScoopWhey.carbs, 5);
assert.equal(oneScoopWhey.fat, 0.8);

// 4. 验证按上次使用时间排序
const sorted = sortFoodsByLastUsed(PRESET_FOODS, {
  'preset-tomato': 2000,
  'preset-banana': 1000
});
assert.equal(sorted[0].id, 'preset-tomato');
assert.equal(sorted[1].id, 'preset-banana');

// 5. 验证自定义换算、能量守恒与多餐累加
const per100g = convertPerServingToPer100g(
  createEmptyNutrients({ calories: 72, protein: 6.3, carbs: 0.55, fat: 4.75 }),
  50
);
const twoServings = scaleNutrients(per100g, 100);
assert.equal(twoServings.calories, 144);
assert.equal(twoServings.protein, 12.6);

const corrected = normalizeNutrientsWithAtwater({
  calories: 900,
  protein: 20,
  carbs: 25,
  fat: 10
});
assert.equal(corrected.calories, 270);

const total = sumNutrients([twoServings, corrected]);
assert.equal(total.calories, 414);
assert.equal(total.protein, 32.6);

// 6. 验证每月第一天与最后一天提醒逻辑
const firstDayInfo = getMonthlyReminderInfo('2026-12-01');
assert.equal(firstDayInfo.shouldRemind, true);
assert.equal(firstDayInfo.isFirstDay, true);
assert.equal(firstDayInfo.targetMonth, '2026-11');

const febLeapLastDay = getMonthlyReminderInfo('2024-02-29');
assert.equal(febLeapLastDay.shouldRemind, true);
assert.equal(febLeapLastDay.isLastDay, true);
assert.equal(febLeapLastDay.targetMonth, '2024-02');

const febNormalMid = getMonthlyReminderInfo('2026-02-28');
assert.equal(febNormalMid.shouldRemind, true);
assert.equal(febNormalMid.targetMonth, '2026-02');

const midMonth = getMonthlyReminderInfo('2026-12-15');
assert.equal(midMonth.shouldRemind, false);

// 7. 验证 7 天/30 天曲线数据与月度 Markdown 统计
const sampleLogs = [
  {
    id: 'l1',
    date: '2026-12-01',
    mealType: 'lunch' as const,
    foodName: '鸡胸肉',
    source: 'preset' as const,
    inputMode: 'grams' as const,
    quantity: 150,
    gramsPerServing: 50,
    servingLabel: '袋',
    totalGrams: 150,
    nutrients: createEmptyNutrients({ calories: 182, protein: 32.1, carbs: 9.2, fat: 1.7 }),
    createdAt: 1
  }
];
const series7 = buildDailySeries('2026-12-01', 7, sampleLogs, {}, baseProfile);
assert.equal(series7.length, 7);
assert.equal(series7[6].calories, 182);

const series30 = buildDailySeries('2026-12-01', 30, sampleLogs, {}, baseProfile);
assert.equal(series30.length, 30);

const monthStats = buildMonthStats('2026-12', sampleLogs, {}, baseProfile);
assert.equal(monthStats.loggedDays, 1);
assert.equal(monthStats.avgCalories, 182);
const fallbackMd = buildLocalFallbackMarkdown(monthStats, baseProfile);
assert.ok(fallbackMd.includes('# 2026-12 月度饮食与健身总结'));

// 8. 验证 AI 问诊上下文打包了真实身体目标、今日饮食、7 天趋势与可用食物库
const consultCtx = buildConsultContext({
  selectedDate: '2026-12-01',
  profile: baseProfile,
  dailyExercises: {},
  logs: sampleLogs,
  allFoods: PRESET_FOODS
});
assert.equal(consultCtx.todayIntake.entryCount, 1);
assert.equal(consultCtx.todayIntake.meals[0].foodName, '鸡胸肉');
assert.equal(consultCtx.last7Days.length, 7);
assert.equal(consultCtx.availableFoods.length, 13);

// 9. 验证三段状态色阈值（<=70% 绿 / >70% 黄 / >100% 红）及 30 条随机鼓励语
assert.equal(GREEN_ENCOURAGEMENTS.length, 30);
assert.equal(getCalorieStatusLevel(1400, 2000), 'green');
assert.equal(getCalorieStatusLevel(1401, 2000), 'yellow');
assert.equal(getCalorieStatusLevel(2000, 2000), 'yellow');
assert.equal(getCalorieStatusLevel(2001, 2000), 'red');
assert.ok(pickStatusMessage('green', 17).text.length > 0);
assert.ok(pickStatusMessage('yellow', 3).text.length > 0);
assert.ok(pickStatusMessage('red', 2).text.length > 0);

// 10. 验证「自定义优先置顶 + 同组按上次使用排序」
const customItem = {
  ...PRESET_FOODS[0],
  id: 'custom-top-1',
  name: '我的自制沙拉',
  isCustom: true
};
const sortedWithCustom = sortFoodsByLastUsed(
  [...PRESET_FOODS, customItem],
  { 'preset-tomato': 999999, 'custom-top-1': 100 },
  true
);
assert.equal(sortedWithCustom[0].id, 'custom-top-1');
assert.equal(sortedWithCustom[1].id, 'preset-tomato');

// 11. 验证修改内置预设每份克数（如全麦面包 40g -> 50g）按原密度同比例重算营养素
const toast = PRESET_FOODS.find((f) => f.id === 'preset-bcpark-toast')!;
const toast40 = scaleNutrients(toast.per100g, 40);
const toast50 = scaleNutrients(toast.per100g, 50);
assert.equal(toast40.calories, 115);
assert.equal(toast50.calories, 144);
assert.equal(toast50.protein, 5.9);

// 12. 验证昨日回顾计算
const yRecap = buildYesterdayRecap('2026-12-02', sampleLogs, {}, baseProfile);
assert.equal(yRecap.hasData, true);
assert.equal(yRecap.calories, 182);
const yEmpty = buildYesterdayRecap('2026-12-05', sampleLogs, {}, baseProfile);
assert.equal(yEmpty.hasData, false);

// 13. 验证统计圆盘图：同食物（50g 鸡蛋 + 100g 鸡蛋）合并统计；未超推荐量按推荐量为总圆盘；超出按总摄入为总圆盘
const pieTestLogs = [
  {
    id: 'egg-50',
    date: '2026-12-02',
    mealType: 'breakfast' as const,
    foodName: '水煮鸡蛋',
    source: 'custom' as const,
    foodItemId: 'custom-egg-1',
    inputMode: 'grams' as const,
    quantity: 50,
    gramsPerServing: 50,
    servingLabel: '个',
    totalGrams: 50,
    nutrients: createEmptyNutrients({ protein: 6.3, sodium: 66 }),
    createdAt: 1
  },
  {
    id: 'egg-100',
    date: '2026-12-02',
    mealType: 'lunch' as const,
    foodName: '水煮鸡蛋',
    source: 'custom' as const,
    foodItemId: 'custom-egg-1',
    inputMode: 'grams' as const,
    quantity: 100,
    gramsPerServing: 50,
    servingLabel: '个',
    totalGrams: 100,
    nutrients: createEmptyNutrients({ protein: 12.6, sodium: 132 }),
    createdAt: 2
  },
  {
    id: 'chicken-big',
    date: '2026-12-02',
    mealType: 'dinner' as const,
    foodName: '鸡胸肉',
    source: 'preset' as const,
    foodItemId: 'preset-maixiaobao-chicken',
    inputMode: 'grams' as const,
    quantity: 400,
    gramsPerServing: 50,
    servingLabel: '袋',
    totalGrams: 400,
    nutrients: createEmptyNutrients({ protein: 85.6, sodium: 2656 }),
    createdAt: 3
  }
];

// 未超推荐量：蛋白质摄入 104.5g <= 推荐 140g -> 总圆盘 = 140g，且 50g+100g 鸡蛋合并为 1 项 150g / 18.9g 蛋白
const proteinPie = buildNutrientPieStats({
  endDateStr: '2026-12-02',
  daysCount: 1,
  nutrientKey: 'protein',
  logs: pieTestLogs,
  dailyExercises: {},
  profile: baseProfile
});
assert.equal(proteinPie.isExceeded, false);
assert.equal(proteinPie.pieTotal, proteinPie.totalRecommended);
assert.equal(proteinPie.items.length, 2);
const mergedEgg = proteinPie.items.find((i) => i.foodName === '水煮鸡蛋')!;
assert.equal(mergedEgg.count, 2);
assert.equal(mergedEgg.totalGrams, 150);
assert.equal(mergedEgg.value, 18.9);
assert.equal(proteinPie.remainingGap, 35.5);

// 超出推荐量：钠摄入 2854mg > 推荐 2000mg -> 总圆盘 = 2854mg，remainingGap = 0
const sodiumPie = buildNutrientPieStats({
  endDateStr: '2026-12-02',
  daysCount: 1,
  nutrientKey: 'sodium',
  logs: pieTestLogs,
  dailyExercises: {},
  profile: baseProfile
});
assert.equal(sodiumPie.isExceeded, true);
assert.equal(sodiumPie.pieTotal, 2854);
assert.equal(sodiumPie.remainingGap, 0);

// 7天/30天推荐总量按对应天数累加
const proteinPie7 = buildNutrientPieStats({
  endDateStr: '2026-12-02',
  daysCount: 7,
  nutrientKey: 'protein',
  logs: pieTestLogs,
  dailyExercises: {},
  profile: baseProfile
});
assert.equal(proteinPie7.totalRecommended, proteinPie.totalRecommended * 7);

// 14. 验证 AI 问诊压缩上下文与极速文字模型选择
const compactText = formatCompactConsultContext(consultCtx);
assert.ok(compactText.includes('2026-12-01'));
assert.ok(compactText.includes('鸡胸肉'));
assert.equal(
  getActiveChatModel({
    providerPreset: 'zhipu',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    apiKey: 'test',
    model: 'glm-4v-flash',
    chatModel: 'glm-4-flash'
  }),
  'glm-4-flash'
);

// 15. 验证 AI 识别食物自动分类（标准值、别名和菜名兜底推断）
assert.equal(normalizeFoodCategory('肉蛋奶', '鸡腿'), '肉蛋奶');
assert.equal(normalizeFoodCategory('水果', '草莓'), '蔬果');
assert.equal(normalizeFoodCategory(undefined, '米饭'), '主食');
assert.equal(normalizeFoodCategory('', '卤豆干'), '豆制品');
assert.equal(normalizeFoodCategory('', '乳清蛋白粉'), '补剂饮品');
assert.equal(normalizeFoodCategory('', '拿铁咖啡'), '补剂饮品');
assert.equal(normalizeFoodCategory('未知', '秘制小菜'), '其他');

// 16. 验证放纵餐状态豁免红灯、倒计时计算与剔除放纵日开关统计
assert.equal(getCalorieStatusLevel(3500, 1800, true), 'cheat');
assert.equal(pickStatusMessage('cheat', 0).title, '今日放纵餐');

const noCheat = getCheatDayCountdown('2026-12-05', {}, 7);
assert.equal(noCheat.enabled, true);
assert.equal(noCheat.canCheatToday, true);

const midCheat = getCheatDayCountdown('2026-12-05', { '2026-12-02': true }, 7);
assert.equal(midCheat.daysRemaining, 4);
assert.equal(midCheat.canCheatToday, false);
assert.ok(midCheat.message.includes('还有 4 天'));

const readyCheat = getCheatDayCountdown('2026-12-09', { '2026-12-02': true }, 7);
assert.equal(readyCheat.daysRemaining, 0);
assert.equal(readyCheat.canCheatToday, true);

const activeCheat = getCheatDayCountdown('2026-12-05', { '2026-12-05': true }, 7);
assert.equal(activeCheat.isCheatDay, true);

const disabledCheat = getCheatDayCountdown('2026-12-05', {}, 0);
assert.equal(disabledCheat.enabled, false);

// 剔除放纵日统计验证
const cheatLogs = [
  ...pieTestLogs,
  {
    id: 'cheat-hotpot',
    date: '2026-12-03',
    mealType: 'dinner' as const,
    foodName: '牛油火锅放纵餐',
    source: 'ai' as const,
    inputMode: 'grams' as const,
    quantity: 600,
    gramsPerServing: 600,
    servingLabel: '份',
    totalGrams: 600,
    nutrients: createEmptyNutrients({ calories: 2600, protein: 80, sodium: 3200 }),
    createdAt: 4
  }
];
const cheatMap = { '2026-12-03': true };
const monthWithCheat = buildMonthStats('2026-12', cheatLogs, {}, baseProfile, cheatMap, false);
assert.equal(monthWithCheat.cheatDaysCount, 1);
assert.equal(monthWithCheat.loggedDays, 2);

const monthNoCheat = buildMonthStats('2026-12', cheatLogs, {}, baseProfile, cheatMap, true);
assert.equal(monthNoCheat.loggedDays, 1);
assert.equal(monthNoCheat.avgSodium, 2854);

const pieWithCheat = buildNutrientPieStats({
  endDateStr: '2026-12-03',
  daysCount: 7,
  nutrientKey: 'sodium',
  logs: cheatLogs,
  dailyExercises: {},
  profile: baseProfile,
  cheatDays: cheatMap,
  excludeCheatDays: false
});
assert.equal(pieWithCheat.totalIntake, 2854 + 3200);

const pieNoCheat = buildNutrientPieStats({
  endDateStr: '2026-12-03',
  daysCount: 7,
  nutrientKey: 'sodium',
  logs: cheatLogs,
  dailyExercises: {},
  profile: baseProfile,
  cheatDays: cheatMap,
  excludeCheatDays: true
});
assert.equal(pieNoCheat.totalIntake, 2854);
assert.equal(pieNoCheat.totalRecommended, 2000 * 6);

// 17. 验证指定运动消耗热量与自定义分类匹配
const autoBurn = calculateAutoExerciseBurn(65, {
  exercised: true,
  type: 'strength',
  durationMinutes: 60
});
assert.ok(autoBurn > 0);
assert.equal(
  calculateExerciseBurn(65, {
    exercised: true,
    type: 'strength',
    durationMinutes: 60,
    customCalories: 420
  }),
  420
);
assert.equal(
  calculateExerciseBurn(65, {
    exercised: false,
    type: 'strength',
    durationMinutes: 60,
    customCalories: 420
  }),
  0
);
assert.equal(
  calculateExerciseBurn(65, {
    exercised: true,
    type: 'strength',
    durationMinutes: 60
  }),
  autoBurn
);

assert.equal(
  normalizeFoodCategory('川湘菜', '水煮牛肉', ['主食', '肉蛋奶', '川湘菜', '其他']),
  '川湘菜'
);
assert.equal(
  normalizeFoodCategory('烘焙', '牛角包', ['主食', '烘焙甜点', '其他']),
  '烘焙甜点'
);
assert.equal(
  normalizeFoodCategory('未知', '秘制菜', ['主食', '自选特色']),
  '自选特色'
);

// 18. 验证自定义微量元素 / 纤维 / 钠建议量覆盖逻辑与统计圆盘联动
const autoDefaultTargets = calculateDailyTargets(baseProfile);
assert.equal(autoDefaultTargets.isMicroOverride, false);
assert.equal(autoDefaultTargets.nutrients.sodium, 2000);
assert.equal(autoDefaultTargets.nutrients.vitaminC, 100);
assert.equal(autoDefaultTargets.nutrients.vitaminB1, 1.4);

const customMicroTargets = calculateDailyTargets({
  ...baseProfile,
  customNutrients: {
    fiber: 32,
    sodium: 1500,
    vitaminC: 200,
    vitaminB1: 1.85,
    iron: 0, // <= 0 应忽略并回退到自动推荐值
    calcium: -100
  }
});
assert.equal(customMicroTargets.isCustomOverride, false);
assert.equal(customMicroTargets.isMicroOverride, true);
assert.equal(customMicroTargets.nutrients.fiber, 32);
assert.equal(customMicroTargets.nutrients.sodium, 1500);
assert.equal(customMicroTargets.nutrients.vitaminC, 200);
assert.equal(customMicroTargets.nutrients.vitaminB1, 1.85);
assert.equal(customMicroTargets.nutrients.iron, autoDefaultTargets.nutrients.iron);
assert.equal(customMicroTargets.nutrients.calcium, autoDefaultTargets.nutrients.calcium);
// autoNutrients 仍保留原本自动计算的参考值
assert.equal(customMicroTargets.autoNutrients.sodium, 2000);
assert.equal(customMicroTargets.autoNutrients.vitaminC, 100);

// 统计圆盘图应使用覆盖后的建议量计算每日累计推荐值
const customSodiumPie = buildNutrientPieStats({
  endDateStr: '2026-12-02',
  daysCount: 7,
  nutrientKey: 'sodium',
  logs: pieTestLogs,
  dailyExercises: {},
  profile: {
    ...baseProfile,
    customNutrients: { sodium: 1500 }
  }
});
assert.equal(customSodiumPie.totalRecommended, 1500 * 7);

// 19. 验证 AI 纯文字/拍照返回 JSON 解析、Atwater 自动补全热量与异常校验
const parsedTextEstimate = parseAndNormalizeFoodResult(
  `\`\`\`json
{
  "summary": "一碗米饭配香煎三文鱼，按常见份量估算",
  "items": [
    {
      "name": "香煎三文鱼",
      "category": "海鲜",
      "estimatedGrams": 140,
      "nutrients": { "protein": 28, "carbs": 0, "fat": 18 }
    }
  ]
}
\`\`\``,
  ['主食', '轻食海鲜', '其他']
);
assert.equal(parsedTextEstimate.items.length, 1);
assert.equal(parsedTextEstimate.items[0].category, '轻食海鲜');
assert.equal(parsedTextEstimate.items[0].nutrients.calories, 28 * 4 + 18 * 9);
assert.throws(
  () => parseAndNormalizeFoodResult('{"summary":"空的","items":[]}'),
  /未识别出有效食物条目/
);
assert.throws(
  () => parseAndNormalizeFoodResult('这不是 JSON'),
  /有效 JSON/
);

// 20. 验证趋势每日全量字段（sodium/entryCount/exerciseLabel/nutrients/targets）与周期均值算法
const trendLogs = [
  {
    id: 'tr-1',
    date: '2026-12-08',
    mealType: 'lunch' as const,
    foodName: '米饭鸡胸',
    source: 'preset' as const,
    inputMode: 'grams' as const,
    quantity: 300,
    gramsPerServing: 300,
    servingLabel: '份',
    totalGrams: 300,
    nutrients: createEmptyNutrients({
      calories: 520,
      protein: 42,
      carbs: 65,
      fat: 8,
      fiber: 5,
      sodium: 680,
      vitaminC: 25
    }),
    createdAt: 1
  },
  {
    id: 'tr-2',
    date: '2026-12-09',
    mealType: 'dinner' as const,
    foodName: '牛肉面',
    source: 'preset' as const,
    inputMode: 'grams' as const,
    quantity: 450,
    gramsPerServing: 450,
    servingLabel: '碗',
    totalGrams: 450,
    nutrients: createEmptyNutrients({
      calories: 680,
      protein: 32,
      carbs: 95,
      fat: 18,
      fiber: 4,
      sodium: 1420,
      vitaminC: 15
    }),
    createdAt: 2
  },
  {
    id: 'tr-3-cheat',
    date: '2026-12-10',
    mealType: 'dinner' as const,
    foodName: '放纵炸鸡',
    source: 'ai' as const,
    inputMode: 'grams' as const,
    quantity: 400,
    gramsPerServing: 400,
    servingLabel: '份',
    totalGrams: 400,
    nutrients: createEmptyNutrients({
      calories: 1400,
      protein: 50,
      carbs: 110,
      fat: 80,
      sodium: 2400
    }),
    createdAt: 3
  }
];
const trendExercises = {
  '2026-12-09': { exercised: true, exerciseType: 'jogging' as const, durationMinutes: 40 }
};
const raw7 = buildDailySeries(
  '2026-12-10',
  7,
  trendLogs,
  trendExercises,
  baseProfile,
  { '2026-12-10': true }
);
assert.equal(raw7.length, 7);
const dayDec09 = raw7.find((p) => p.date === '2026-12-09')!;
assert.equal(dayDec09.sodium, 1420);
assert.equal(dayDec09.entryCount, 1);
assert.equal(dayDec09.exerciseLabel, '慢跑 / 有氧跑');
assert.equal(dayDec09.nutrients.vitaminC, 15);
assert.ok(dayDec09.targets.calories > 0);

// 默认剔除放纵日：碳水只按 12-08 (65g) 与 12-09 (95g) 两个有记录日平均 => 80g
const filteredSeries = raw7.filter((p) => !p.isCheatDay);
assert.equal(computeTrendMetricAverage(filteredSeries, 'carbs'), 80);
assert.equal(computeTrendMetricAverage(filteredSeries, 'calories'), 600);
assert.equal(computeTrendMetricAverage(filteredSeries, 'sodium'), 1050);
assert.equal(computeTrendMetricAverage(filteredSeries, 'exerciseBurn'), dayDec09.exerciseBurn);
// 不剔除放纵日时碳水均值包含 110g => (65+95+110)/3 = 90g
assert.equal(computeTrendMetricAverage(raw7, 'carbs'), 90);

// 21. 验证编辑单条已记饮食记录的份量等比重算
const sampleEntry = trendLogs[0]; // 300g, 520kcal, 42g 蛋白, 65g 碳水
const scaledHalf = updateFoodLogEntryPortion(sampleEntry, 'grams', 150);
assert.equal(scaledHalf.totalGrams, 150);
assert.equal(scaledHalf.nutrients.calories, 260);
assert.equal(scaledHalf.nutrients.protein, 21);
assert.equal(scaledHalf.nutrients.carbs, 32.5);

const scaledServing = updateFoodLogEntryPortion(sampleEntry, 'servings', 1.5);
assert.equal(scaledServing.totalGrams, 450);
assert.equal(scaledServing.quantity, 1.5);
assert.equal(scaledServing.nutrients.calories, 780);

// 22. 验证同一天多项运动消耗累加、名称汇总与常用套餐一键/微调记餐
const multiEx = {
  exercised: true,
  exerciseType: 'strength' as const,
  durationMinutes: 70,
  items: [
    { id: 'ex-1', exerciseType: 'strength' as const, durationMinutes: 40 },
    { id: 'ex-2', exerciseType: 'jogging' as const, durationMinutes: 30, customCalories: 260 }
  ]
};
const expectedStrengthBurn = calculateEntryAutoBurn(70, multiEx.items[0]);
const multiSummary = summarizeDailyExercise(70, multiEx);
assert.equal(multiSummary.exercised, true);
assert.equal(multiSummary.totalMinutes, 70);
assert.equal(multiSummary.totalBurn, expectedStrengthBurn + 260);
assert.equal(multiSummary.summaryLabel, '力量训练 / 举铁 + 慢跑 / 有氧跑');
assert.equal(calculateExerciseBurn(70, multiEx), expectedStrengthBurn + 260);

const multiSeries = buildDailySeries(
  '2026-12-16',
  1,
  [],
  { '2026-12-16': multiEx },
  baseProfile
);
assert.equal(multiSeries[0].exerciseMinutes, 70);
assert.equal(multiSeries[0].exerciseBurn, expectedStrengthBurn + 260);
assert.equal(multiSeries[0].exerciseLabel, '力量训练 / 举铁 + 慢跑 / 有氧跑');

const breakfastCombo = {
  id: 'combo-bf-1',
  name: '高蛋白减脂早餐',
  createdAt: 1000,
  items: [
    {
      id: 'ci-toast',
      foodItemId: toast.id,
      foodName: toast.name,
      inputMode: 'servings' as const,
      quantity: 2,
      gramsPerServing: 40,
      servingLabel: '片',
      totalGrams: 80,
      per100g: toast.per100g
    },
    {
      id: 'ci-milk',
      foodItemId: 'custom-milk',
      foodName: '低脂牛奶',
      inputMode: 'grams' as const,
      quantity: 250,
      gramsPerServing: 250,
      servingLabel: '盒',
      totalGrams: 250,
      per100g: createEmptyNutrients({ calories: 46, protein: 3.4, carbs: 5, fat: 1.3 })
    }
  ]
};

const defaultComboLogs = buildLogsFromMealCombo(breakfastCombo, '2026-12-16', 'breakfast', undefined, 5000);
assert.equal(defaultComboLogs.length, 2);
assert.equal(defaultComboLogs[0].totalGrams, 80);
assert.equal(defaultComboLogs[0].inputMode, 'servings');
assert.equal(defaultComboLogs[1].nutrients.calories, 115);

const tweakedComboLogs = buildLogsFromMealCombo(
  breakfastCombo,
  '2026-12-16',
  'breakfast',
  {
    'ci-toast': { checked: true, totalGrams: 40 },
    'ci-milk': { checked: false, totalGrams: 250 }
  },
  6000
);
assert.equal(tweakedComboLogs.length, 1);
assert.equal(tweakedComboLogs[0].totalGrams, 40);
assert.equal(tweakedComboLogs[0].inputMode, 'grams');
assert.equal(tweakedComboLogs[0].nutrients.calories, 115);

console.log('All nutrition algorithm tests passed!');
