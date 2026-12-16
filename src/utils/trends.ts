import type {
  DailyExercise,
  FoodItem,
  FoodLogEntry,
  NutrientKey,
  NutrientValues,
  UserProfile
} from '../types/nutrition';
import {
  NUTRIENT_METADATA,
  calculateDailyTargets,
  shiftDateStr,
  sumNutrients,
  summarizeDailyExercise
} from './nutrition.ts';

export type TrendChartMetric =
  | 'calories'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'fiber'
  | 'sodium'
  | 'exerciseBurn';

export interface DailyTrendPoint {
  date: string;
  shortLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodium: number;
  tdee: number;
  bmr: number;
  baseBurn: number;
  targetCalories: number;
  exerciseBurn: number;
  exerciseMinutes: number;
  exerciseLabel?: string;
  entryCount: number;
  nutrients: NutrientValues;
  targets: NutrientValues;
  hasLogs: boolean;
  isCheatDay: boolean;
}

export interface MonthlyReminderInfo {
  shouldRemind: boolean;
  isFirstDay: boolean;
  isLastDay: boolean;
  targetMonth: string; // YYYY-MM
  title: string;
  description: string;
}

export interface MonthStatsSummary {
  month: string;
  daysInMonth: number;
  loggedDays: number;
  cheatDaysCount: number;
  totalEntries: number;
  avgCalories: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  avgFiber: number;
  avgSodium: number;
  exerciseDays: number;
  totalExerciseMinutes: number;
  totalExerciseBurn: number;
  avgTargetCalories: number;
  topFoods: { name: string; count: number; totalGrams: number }[];
  dailyRows: DailyTrendPoint[];
}

export function getDaysInMonth(year: number, month1to12: number): number {
  return new Date(year, month1to12, 0).getDate();
}

export function getMonthlyReminderInfo(dateStr: string): MonthlyReminderInfo {
  const [y, m, d] = dateStr.split('-').map(Number);
  const year = y || new Date().getFullYear();
  const month = m || new Date().getMonth() + 1;
  const day = d || new Date().getDate();
  const lastDay = getDaysInMonth(year, month);

  const isFirstDay = day === 1;
  const isLastDay = day === lastDay;

  if (isFirstDay) {
    const prevDate = shiftDateStr(`${year}-${String(month).padStart(2, '0')}-01`, -1);
    const targetMonth = prevDate.slice(0, 7);
    return {
      shouldRemind: true,
      isFirstDay: true,
      isLastDay: false,
      targetMonth,
      title: `今天是本月第 1 天，别忘了导出 ${targetMonth} 月度总结`,
      description: `可以由当前配置的 AI 生成 ${targetMonth} 饮食与运动 Markdown 总结并下载保存。`
    };
  }

  if (isLastDay) {
    const targetMonth = `${year}-${String(month).padStart(2, '0')}`;
    return {
      shouldRemind: true,
      isFirstDay: false,
      isLastDay: true,
      targetMonth,
      title: `今天是本月最后一天，可导出 ${targetMonth} 月度总结`,
      description: `本月即将结束，可以由当前配置的 AI 总结本月饮食热量、营养素与运动表现并导出 Markdown。`
    };
  }

  return {
    shouldRemind: false,
    isFirstDay: false,
    isLastDay: false,
    targetMonth: `${year}-${String(month).padStart(2, '0')}`,
    title: '',
    description: ''
  };
}

export function buildDailySeries(
  endDateStr: string,
  daysCount: number,
  logs: FoodLogEntry[],
  dailyExercises: Record<string, DailyExercise>,
  profile: UserProfile,
  cheatDays: Record<string, boolean> = {}
): DailyTrendPoint[] {
  const logsByDate = new Map<string, FoodLogEntry[]>();
  for (const entry of logs) {
    const list = logsByDate.get(entry.date);
    if (list) list.push(entry);
    else logsByDate.set(entry.date, [entry]);
  }

  const points: DailyTrendPoint[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const date = shiftDateStr(endDateStr, -i);
    const dayLogs = logsByDate.get(date) ?? [];
    const total = sumNutrients(dayLogs.map((l) => l.nutrients));
    const exercise = dailyExercises[date];
    const targets = calculateDailyTargets(profile, exercise);
    const exSummary = summarizeDailyExercise(profile.weightKg, exercise);
    const exerciseLabel = exSummary.exercised ? exSummary.summaryLabel : undefined;

    points.push({
      date,
      shortLabel: date.slice(5),
      calories: Math.round(total.calories),
      protein: total.protein,
      carbs: total.carbs,
      fat: total.fat,
      fiber: total.fiber,
      sodium: total.sodium,
      tdee: targets.tdee,
      bmr: targets.bmr,
      baseBurn: targets.baseBurn,
      targetCalories: targets.nutrients.calories,
      exerciseBurn: targets.exerciseBurn,
      exerciseMinutes: exSummary.totalMinutes,
      exerciseLabel,
      entryCount: dayLogs.length,
      nutrients: total,
      targets: targets.nutrients,
      hasLogs: dayLogs.length > 0,
      isCheatDay: Boolean(cheatDays[date])
    });
  }
  return points;
}

/**
 * 计算当前趋势周期内选中指标的平均值：
 * 饮食类指标按有饮食记录日统计，运动消耗按有运动打卡日统计。
 */
export function computeTrendMetricAverage(
  series: DailyTrendPoint[],
  metric: TrendChartMetric
): number {
  if (metric === 'exerciseBurn') {
    const activeEx = series.filter((p) => p.exerciseBurn > 0 || p.exerciseMinutes > 0);
    if (activeEx.length === 0) return 0;
    return Math.round(activeEx.reduce((sum, p) => sum + p.exerciseBurn, 0) / activeEx.length);
  }

  const activeLogs = series.filter((p) => p.hasLogs);
  if (activeLogs.length === 0) return 0;
  const total = activeLogs.reduce((sum, p) => sum + (p[metric] || 0), 0);
  const rawAvg = total / activeLogs.length;
  if (metric === 'calories' || metric === 'sodium') {
    return Math.round(rawAvg);
  }
  return Math.round(rawAvg * 10) / 10;
}

export interface YesterdayRecap {
  date: string;
  hasData: boolean;
  calories: number;
  targetCalories: number;
  caloriePct: number;
  protein: number;
  targetProtein: number;
  exerciseMinutes: number;
  exerciseBurn: number;
  headline: string;
  detail: string;
}

export function buildYesterdayRecap(
  todayDate: string,
  logs: FoodLogEntry[],
  dailyExercises: Record<string, DailyExercise>,
  profile: UserProfile,
  cheatDays: Record<string, boolean> = {}
): YesterdayRecap {
  const yesterday = shiftDateStr(todayDate, -1);
  const yLogs = logs.filter((l) => l.date === yesterday);
  const yExercise = dailyExercises[yesterday];
  const yTargets = calculateDailyTargets(profile, yExercise);
  const yTotal = sumNutrients(yLogs.map((l) => l.nutrients));
  const wasCheatDay = Boolean(cheatDays[yesterday]);

  const calories = Math.round(yTotal.calories);
  const targetCalories = yTargets.nutrients.calories;
  const caloriePct = targetCalories > 0 ? Math.round((calories / targetCalories) * 100) : 0;
  const protein = yTotal.protein;
  const targetProtein = yTargets.nutrients.protein;
  const yExSummary = summarizeDailyExercise(profile.weightKg, yExercise);
  const exerciseMinutes = yExSummary.totalMinutes;
  const exerciseBurn = yTargets.exerciseBurn;

  if (yLogs.length === 0 && exerciseMinutes === 0) {
    return {
      date: yesterday,
      hasData: false,
      calories: 0,
      targetCalories,
      caloriePct: 0,
      protein: 0,
      targetProtein,
      exerciseMinutes: 0,
      exerciseBurn: 0,
      headline: wasCheatDay
        ? `昨日（${yesterday.slice(5)}）为放纵餐日`
        : `昨日（${yesterday.slice(5)}）暂无饮食与运动记录`,
      detail: wasCheatDay
        ? '昨天放纵休息过啦，今天回到日常饮食节奏就好。'
        : '新的一天开始啦，记得按餐记录，趋势图会越来越准。'
    };
  }

  const diff = calories - targetCalories;
  let calComment = '';
  if (wasCheatDay) {
    calComment = `昨日为放纵餐日（共摄入 ${calories} kcal）`;
  } else if (diff > 100) {
    calComment = `热量超出目标 ${diff} kcal`;
  } else if (caloriePct < 65) {
    calComment = `热量偏低（仅达目标 ${caloriePct}%）`;
  } else {
    calComment = `热量控制不错（达成 ${caloriePct}%）`;
  }

  const proteinComment =
    protein >= targetProtein * 0.9
      ? `蛋白质达标（${protein}g）`
      : `蛋白质偏少（${protein} / ${targetProtein}g）`;

  const exComment = exerciseMinutes > 0 ? `，运动 ${exerciseMinutes} 分钟消耗 ${exerciseBurn} kcal` : '';

  return {
    date: yesterday,
    hasData: true,
    calories,
    targetCalories,
    caloriePct,
    protein,
    targetProtein,
    exerciseMinutes,
    exerciseBurn,
    headline: `昨日（${yesterday.slice(5)}）回顾：${calories} / ${targetCalories} kcal`,
    detail: `${calComment}，${proteinComment}${exComment}。`
  };
}

export function buildMonthStats(
  monthStr: string,
  logs: FoodLogEntry[],
  dailyExercises: Record<string, DailyExercise>,
  profile: UserProfile,
  cheatDays: Record<string, boolean> = {},
  excludeCheatDays = false
): MonthStatsSummary {
  const [y, m] = monthStr.split('-').map(Number);
  const year = y || new Date().getFullYear();
  const month = m || new Date().getMonth() + 1;
  const daysInMonth = getDaysInMonth(year, month);
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

  const dailyRows = buildDailySeries(endDate, daysInMonth, logs, dailyExercises, profile, cheatDays);
  const cheatDaysCount = dailyRows.filter((r) => r.isCheatDay).length;
  const monthLogs = logs.filter(
    (item) => item.date.startsWith(monthStr) && !(excludeCheatDays && cheatDays[item.date])
  );
  const loggedRows = dailyRows.filter((r) => r.hasLogs && !(excludeCheatDays && r.isCheatDay));
  const loggedDays = loggedRows.length;
  const divisor = Math.max(1, loggedDays);

  const monthTotals = sumNutrients(monthLogs.map((l) => l.nutrients));
  const targetRows = excludeCheatDays ? dailyRows.filter((r) => !r.isCheatDay) : dailyRows;
  const avgTargetCalories = Math.round(
    targetRows.reduce((acc, r) => acc + r.targetCalories, 0) / Math.max(1, targetRows.length)
  );

  let exerciseDays = 0;
  let totalExerciseMinutes = 0;
  let totalExerciseBurn = 0;
  for (const row of dailyRows) {
    if (row.exerciseBurn > 0 || row.exerciseMinutes > 0) {
      exerciseDays++;
      totalExerciseMinutes += row.exerciseMinutes;
      totalExerciseBurn += row.exerciseBurn;
    }
  }

  const foodCounter = new Map<string, { count: number; totalGrams: number }>();
  for (const entry of monthLogs) {
    const prev = foodCounter.get(entry.foodName) ?? { count: 0, totalGrams: 0 };
    foodCounter.set(entry.foodName, {
      count: prev.count + 1,
      totalGrams: Math.round(prev.totalGrams + entry.totalGrams)
    });
  }

  const topFoods = Array.from(foodCounter.entries())
    .map(([name, stat]) => ({ name, ...stat }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    month: monthStr,
    daysInMonth,
    loggedDays,
    cheatDaysCount,
    totalEntries: monthLogs.length,
    avgCalories: loggedDays ? Math.round(monthTotals.calories / divisor) : 0,
    avgProtein: loggedDays ? Math.round((monthTotals.protein / divisor) * 10) / 10 : 0,
    avgCarbs: loggedDays ? Math.round((monthTotals.carbs / divisor) * 10) / 10 : 0,
    avgFat: loggedDays ? Math.round((monthTotals.fat / divisor) * 10) / 10 : 0,
    avgFiber: loggedDays ? Math.round((monthTotals.fiber / divisor) * 10) / 10 : 0,
    avgSodium: loggedDays ? Math.round(monthTotals.sodium / divisor) : 0,
    exerciseDays,
    totalExerciseMinutes,
    totalExerciseBurn,
    avgTargetCalories,
    topFoods,
    dailyRows
  };
}

export interface FoodNutrientShare {
  foodName: string;
  value: number;
  totalGrams: number;
  count: number;
  percentOfPie: number; // 占圆盘总量的百分比 (0~100)
  percentOfIntake: number; // 占实际摄入总量的百分比 (0~100)
}

export interface NutrientPieStats {
  nutrientKey: NutrientKey;
  label: string;
  unit: string;
  daysCount: 1 | 7 | 30;
  startDate: string;
  endDate: string;
  totalIntake: number;
  totalRecommended: number;
  pieTotal: number;
  isExceeded: boolean;
  remainingGap: number; // 未超出时距离推荐量的差额；超出时为 0
  remainingPercent: number;
  completionPercent: number; // totalIntake / totalRecommended * 100
  loggedDays: number;
  items: FoodNutrientShare[];
}

/**
 * 统计指定时间范围（当天 / 近7天 / 近30天）内，某项营养素中各食物的占比：
 * - 按食物名称（或同一食物卡片）合并统计，不同克数的同一食物合并为一项
 * - 若总摄入 > 推荐总量：圆盘总量 = 实际总摄入
 * - 若总摄入 <= 推荐总量：圆盘总量 = 推荐总量（空余部分为“距离推荐量还差”）
 */
export function buildNutrientPieStats(params: {
  endDateStr: string;
  daysCount: 1 | 7 | 30;
  nutrientKey: NutrientKey;
  logs: FoodLogEntry[];
  dailyExercises: Record<string, DailyExercise>;
  profile: UserProfile;
  allFoods?: FoodItem[];
  cheatDays?: Record<string, boolean>;
  excludeCheatDays?: boolean;
}): NutrientPieStats {
  const {
    endDateStr,
    daysCount,
    nutrientKey,
    logs,
    dailyExercises,
    profile,
    allFoods = [],
    cheatDays = {},
    excludeCheatDays = false
  } = params;

  const meta = NUTRIENT_METADATA.find((m) => m.key === nutrientKey)!;
  const decimals = meta.decimals;
  const roundVal = (n: number) => {
    const f = Math.pow(10, decimals);
    return Math.round(n * f) / f;
  };

  const validDates = new Set<string>();
  let totalRecommendedRaw = 0;
  const startDate = shiftDateStr(endDateStr, -(daysCount - 1));

  for (let i = 0; i < daysCount; i++) {
    const date = shiftDateStr(endDateStr, -i);
    if (excludeCheatDays && cheatDays[date]) continue;
    validDates.add(date);
    const targets = calculateDailyTargets(profile, dailyExercises[date]);
    totalRecommendedRaw += targets.nutrients[nutrientKey] || 0;
  }

  const cardNameById = new Map<string, string>();
  for (const food of allFoods) {
    cardNameById.set(food.id, food.name.trim());
  }

  const grouped = new Map<string, { value: number; totalGrams: number; count: number }>();
  const loggedDateSet = new Set<string>();
  let totalIntakeRaw = 0;

  for (const entry of logs) {
    if (!validDates.has(entry.date)) continue;
    loggedDateSet.add(entry.date);
    const amount = entry.nutrients[nutrientKey] || 0;
    totalIntakeRaw += amount;
    if (amount <= 0) continue;

    // 同一食物卡片或同一食物名称合并在一起统计
    const resolvedName =
      (entry.foodItemId ? cardNameById.get(entry.foodItemId) : undefined) ||
      entry.foodName.trim() ||
      '未命名食物';

    const prev = grouped.get(resolvedName) ?? { value: 0, totalGrams: 0, count: 0 };
    grouped.set(resolvedName, {
      value: prev.value + amount,
      totalGrams: prev.totalGrams + (entry.totalGrams || 0),
      count: prev.count + 1
    });
  }

  const totalIntake = roundVal(totalIntakeRaw);
  const totalRecommended = roundVal(totalRecommendedRaw);
  const isExceeded = totalIntake > totalRecommended;
  const pieTotal = isExceeded ? totalIntake : Math.max(totalRecommended, 0);
  const remainingGap = isExceeded ? 0 : roundVal(Math.max(0, totalRecommended - totalIntake));
  const remainingPercent =
    pieTotal > 0 && remainingGap > 0 ? Math.round((remainingGap / pieTotal) * 1000) / 10 : 0;
  const completionPercent =
    totalRecommended > 0 ? Math.round((totalIntake / totalRecommended) * 1000) / 10 : 0;

  const items: FoodNutrientShare[] = Array.from(grouped.entries())
    .map(([foodName, stat]) => {
      const value = roundVal(stat.value);
      return {
        foodName,
        value,
        totalGrams: Math.round(stat.totalGrams * 10) / 10,
        count: stat.count,
        percentOfPie: pieTotal > 0 ? Math.round((stat.value / pieTotal) * 1000) / 10 : 0,
        percentOfIntake:
          totalIntakeRaw > 0 ? Math.round((stat.value / totalIntakeRaw) * 1000) / 10 : 0
      };
    })
    .sort((a, b) => b.value - a.value);

  return {
    nutrientKey,
    label: meta.label.replace('（建议上限）', ''),
    unit: meta.unit,
    daysCount,
    startDate,
    endDate: endDateStr,
    totalIntake,
    totalRecommended,
    pieTotal,
    isExceeded,
    remainingGap,
    remainingPercent,
    completionPercent,
    loggedDays: loggedDateSet.size,
    items
  };
}
