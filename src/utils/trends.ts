import type { DailyExercise, FoodLogEntry, UserProfile } from '../types/nutrition';
import { calculateDailyTargets, shiftDateStr, sumNutrients } from './nutrition.ts';

export interface DailyTrendPoint {
  date: string;
  shortLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  tdee: number;
  targetCalories: number;
  exerciseBurn: number;
  exerciseMinutes: number;
  hasLogs: boolean;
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
  profile: UserProfile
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

    points.push({
      date,
      shortLabel: date.slice(5),
      calories: Math.round(total.calories),
      protein: total.protein,
      carbs: total.carbs,
      fat: total.fat,
      fiber: total.fiber,
      tdee: targets.tdee,
      targetCalories: targets.nutrients.calories,
      exerciseBurn: targets.exerciseBurn,
      exerciseMinutes: exercise?.exercised ? exercise.durationMinutes : 0,
      hasLogs: dayLogs.length > 0
    });
  }
  return points;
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
  profile: UserProfile
): YesterdayRecap {
  const yesterday = shiftDateStr(todayDate, -1);
  const yLogs = logs.filter((l) => l.date === yesterday);
  const yExercise = dailyExercises[yesterday];
  const yTargets = calculateDailyTargets(profile, yExercise);
  const yTotal = sumNutrients(yLogs.map((l) => l.nutrients));

  const calories = Math.round(yTotal.calories);
  const targetCalories = yTargets.nutrients.calories;
  const caloriePct = targetCalories > 0 ? Math.round((calories / targetCalories) * 100) : 0;
  const protein = yTotal.protein;
  const targetProtein = yTargets.nutrients.protein;
  const exerciseMinutes = yExercise?.exercised ? yExercise.durationMinutes : 0;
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
      headline: `昨日（${yesterday.slice(5)}）暂无饮食与运动记录`,
      detail: '新的一天开始啦，记得按餐记录，趋势图会越来越准。'
    };
  }

  const diff = calories - targetCalories;
  let calComment = '';
  if (diff > 100) {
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
  profile: UserProfile
): MonthStatsSummary {
  const [y, m] = monthStr.split('-').map(Number);
  const year = y || new Date().getFullYear();
  const month = m || new Date().getMonth() + 1;
  const daysInMonth = getDaysInMonth(year, month);
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

  const dailyRows = buildDailySeries(endDate, daysInMonth, logs, dailyExercises, profile);
  const monthLogs = logs.filter((item) => item.date.startsWith(monthStr));
  const loggedRows = dailyRows.filter((r) => r.hasLogs);
  const loggedDays = loggedRows.length;
  const divisor = Math.max(1, loggedDays);

  const monthTotals = sumNutrients(monthLogs.map((l) => l.nutrients));
  const avgTargetCalories = Math.round(
    dailyRows.reduce((acc, r) => acc + r.targetCalories, 0) / daysInMonth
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
