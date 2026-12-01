import type {
  AISettings,
  DailyExercise,
  FoodItem,
  FoodLogEntry,
  UserProfile
} from '../types/nutrition';
import {
  ALL_NUTRIENT_KEYS,
  NUTRIENT_METADATA,
  calculateDailyTargets,
  getVisibleNutrientKeys,
  sumNutrients
} from '../utils/nutrition.ts';
import { buildDailySeries } from '../utils/trends.ts';

export interface ConsultMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

export interface ConsultContextSnapshot {
  selectedDate: string;
  profile: {
    gender: string;
    age: number;
    heightCm: number;
    weightKg: number;
    goal: string;
    nutrientMode: string;
  };
  todayTargets: {
    bmr: number;
    baseBurn: number;
    exerciseBurn: number;
    tdee: number;
    targetCalories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sodiumLimit: number;
  };
  todayExercise: {
    exercised: boolean;
    exerciseType?: string;
    durationMinutes: number;
  };
  todayIntake: {
    entryCount: number;
    nutrients: Record<string, { value: number; target: number; unit: string }>;
    meals: { mealType: string; foodName: string; grams: number; calories: number; protein: number }[];
  };
  last7Days: {
    date: string;
    calories: number;
    tdee: number;
    targetCalories: number;
    protein: number;
    carbs: number;
    fat: number;
    exerciseMinutes: number;
    exerciseBurn: number;
    hasLogs: boolean;
  }[];
  availableFoods: string[];
}

export function buildConsultContext(params: {
  selectedDate: string;
  profile: UserProfile;
  dailyExercises: Record<string, DailyExercise>;
  logs: FoodLogEntry[];
  allFoods: FoodItem[];
}): ConsultContextSnapshot {
  const { selectedDate, profile, dailyExercises, logs, allFoods } = params;
  const todayExercise = dailyExercises[selectedDate];
  const targets = calculateDailyTargets(profile, todayExercise);
  const todayLogs = logs.filter((l) => l.date === selectedDate);
  const todayTotal = sumNutrients(todayLogs.map((l) => l.nutrients));

  const visibleKeys =
    profile.nutrientMode === 'full' ? ALL_NUTRIENT_KEYS : getVisibleNutrientKeys('simple');
  const nutrientsSummary: Record<string, { value: number; target: number; unit: string }> = {};
  for (const key of visibleKeys) {
    const meta = NUTRIENT_METADATA.find((m) => m.key === key)!;
    nutrientsSummary[meta.label] = {
      value: todayTotal[key],
      target: targets.nutrients[key],
      unit: meta.unit
    };
  }

  const series7 = buildDailySeries(selectedDate, 7, logs, dailyExercises, profile);

  return {
    selectedDate,
    profile: {
      gender: profile.gender === 'male' ? '男' : '女',
      age: profile.age,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      goal:
        profile.goal === 'cut' ? '减脂塑形' : profile.goal === 'bulk' ? '增肌增重' : '健康维持',
      nutrientMode: profile.nutrientMode === 'full' ? '完整营养版' : '精简健身版'
    },
    todayTargets: {
      bmr: targets.bmr,
      baseBurn: targets.baseBurn,
      exerciseBurn: targets.exerciseBurn,
      tdee: targets.tdee,
      targetCalories: targets.nutrients.calories,
      protein: targets.nutrients.protein,
      carbs: targets.nutrients.carbs,
      fat: targets.nutrients.fat,
      fiber: targets.nutrients.fiber,
      sodiumLimit: targets.nutrients.sodium
    },
    todayExercise: {
      exercised: Boolean(todayExercise?.exercised),
      exerciseType: todayExercise?.exercised ? todayExercise.exerciseType : undefined,
      durationMinutes: todayExercise?.exercised ? todayExercise.durationMinutes : 0
    },
    todayIntake: {
      entryCount: todayLogs.length,
      nutrients: nutrientsSummary,
      meals: todayLogs.map((l) => ({
        mealType: l.mealType,
        foodName: l.foodName,
        grams: l.totalGrams,
        calories: Math.round(l.nutrients.calories),
        protein: l.nutrients.protein
      }))
    },
    last7Days: series7.map((p) => ({
      date: p.date,
      calories: p.calories,
      tdee: p.tdee,
      targetCalories: p.targetCalories,
      protein: p.protein,
      carbs: p.carbs,
      fat: p.fat,
      exerciseMinutes: p.exerciseMinutes,
      exerciseBurn: p.exerciseBurn,
      hasLogs: p.hasLogs
    })),
    availableFoods: allFoods.map((f) => `${f.name}(1${f.servingLabel}=${f.gramsPerServing}g)`)
  };
}

export async function askAIConsultant(params: {
  history: ConsultMessage[];
  question: string;
  includeUserData: boolean;
  contextSnapshot: ConsultContextSnapshot;
  settings: AISettings;
}): Promise<string> {
  const { history, question, includeUserData, contextSnapshot, settings } = params;

  if (!settings.apiKey.trim()) {
    throw new Error('尚未填写大模型 API Key，请先到「我的」页面配置后使用 AI 问诊');
  }
  if (!settings.baseUrl.trim() || !settings.model.trim()) {
    throw new Error('模型接口地址或模型名称不能为空');
  }

  const systemPrompt = includeUserData
    ? `你是一位专业、严谨且说话通俗易懂的运动营养师与健身饮食顾问。
下面附带了用户当前软件中的真实身体参数、目标热量、今日饮食明细、今日运动、近 7 天记录以及用户手头食物库清单（JSON）：
${JSON.stringify(contextSnapshot)}

请遵循以下原则回答用户的提问：
1. 分析个人饮食时，严格基于上面 JSON 中的真实数字（若某天无记录请明确指出，不要编造数据）。
2. 给改进建议时尽量结合用户「availableFoods（手头食物库）」里的现有食材，给出具体克数或份数，方便直接操作。
3. 回答营养科普或健身饮食问题时，尽量用大白话分点作答，重点清晰。
4. 若问题涉及疾病诊断、用药或临床病理症状，请提醒用户及时就医，本功能仅提供日常营养与健身饮食参考。`
    : `你是一位专业、说话通俗易懂的运动营养师与健身饮食顾问。请用简洁清晰的中文分点解答用户的营养与健身饮食问题；涉及疾病诊疗或用药时提醒及时就医。`;

  const recentHistory = history.slice(-10).map((m) => ({
    role: m.role,
    content: m.content
  }));

  const endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: settings.model.trim(),
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemPrompt },
        ...recentHistory,
        { role: 'user', content: question.trim() }
      ]
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`AI 问诊请求失败 (${response.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error('AI 未返回有效回复，请重试');
  }
  return reply;
}
