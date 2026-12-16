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
  sumNutrients,
  summarizeDailyExercise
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
  isTodayCheatDay: boolean;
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
    isCheatDay: boolean;
  }[];
  availableFoods: string[];
}

export function buildConsultContext(params: {
  selectedDate: string;
  profile: UserProfile;
  dailyExercises: Record<string, DailyExercise>;
  cheatDays?: Record<string, boolean>;
  logs: FoodLogEntry[];
  allFoods: FoodItem[];
}): ConsultContextSnapshot {
  const { selectedDate, profile, dailyExercises, cheatDays = {}, logs, allFoods } = params;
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

  const series7 = buildDailySeries(selectedDate, 7, logs, dailyExercises, profile, cheatDays);
  const todayExSummary = summarizeDailyExercise(profile.weightKg, todayExercise);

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
      exercised: todayExSummary.exercised,
      exerciseType: todayExSummary.exercised ? todayExSummary.summaryLabel : undefined,
      durationMinutes: todayExSummary.totalMinutes
    },
    isTodayCheatDay: Boolean(cheatDays[selectedDate]),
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
      hasLogs: p.hasLogs,
      isCheatDay: p.isCheatDay
    })),
    availableFoods: allFoods.map((f) => `${f.name}(1${f.servingLabel}=${f.gramsPerServing}g)`)
  };
}

/**
 * 将上下文压缩为极简中文文本，大幅减少 Token 输入量，显著加快大模型首字和生成速度
 */
export function formatCompactConsultContext(ctx: ConsultContextSnapshot): string {
  const { profile, todayTargets, todayExercise, todayIntake, last7Days, availableFoods } = ctx;

  const nutrientParts = Object.entries(todayIntake.nutrients).map(
    ([label, v]) => `${label.replace('（建议上限）', '')}${v.value}/${v.target}${v.unit}`
  );

  const mealParts =
    todayIntake.meals.length > 0
      ? todayIntake.meals
          .map((m) => `${m.foodName}${m.grams}g(${m.calories}kcal,蛋${m.protein}g)`)
          .join('、')
      : '无记录';

  const active7 = last7Days.filter((d) => d.hasLogs || d.exerciseBurn > 0 || d.isCheatDay);
  const days7Text =
    active7.length > 0
      ? active7
          .map(
            (d) =>
              `${d.date.slice(5)}${d.isCheatDay ? '[放纵餐]' : ''}:入${d.calories}/标${d.targetCalories}/耗${d.tdee}kcal(蛋${d.protein}碳${d.carbs}脂${d.fat}${d.exerciseMinutes > 0 ? `,动${d.exerciseMinutes}分` : ''})`
          )
          .join('；')
      : '近7天暂无记录';

  const exText = todayExercise.exercised
    ? `有运动(${todayExercise.exerciseType || '训练'} ${todayExercise.durationMinutes}分钟,消耗${todayTargets.exerciseBurn}kcal)`
    : '未运动';

  return [
    `日期:${ctx.selectedDate}${ctx.isTodayCheatDay ? '(放纵餐日)' : ''} | 资料:${profile.gender} ${profile.age}岁 ${profile.heightCm}cm ${profile.weightKg}kg 目标:${profile.goal}`,
    `今日预算:目标${todayTargets.targetCalories}kcal(BMR ${todayTargets.bmr},TDEE ${todayTargets.tdee}) | 运动:${exText}`,
    `今日营养:${nutrientParts.join('，')}`,
    `今日已吃:${mealParts}`,
    `近7天活跃日:${days7Text}`,
    `手头食物库:${availableFoods.slice(0, 20).join('、')}`
  ].join('\n');
}

export function getActiveChatModel(settings: AISettings): string {
  return (settings.chatModel?.trim() || settings.model.trim());
}

export async function askAIConsultant(params: {
  history: ConsultMessage[];
  question: string;
  includeUserData: boolean;
  contextSnapshot: ConsultContextSnapshot;
  settings: AISettings;
  onChunk?: (accumulatedText: string) => void;
  signal?: AbortSignal;
}): Promise<string> {
  const { history, question, includeUserData, contextSnapshot, settings, onChunk, signal } = params;

  if (!settings.apiKey.trim()) {
    throw new Error('尚未填写大模型 API Key，请先到「我的」页面配置后使用 AI 问诊');
  }
  const activeModel = getActiveChatModel(settings);
  if (!settings.baseUrl.trim() || !activeModel) {
    throw new Error('模型接口地址或模型名称不能为空');
  }

  const systemPrompt = includeUserData
    ? `你是务实、通俗易懂的健身营养顾问。以下是用户真实数据：
${formatCompactConsultContext(contextSnapshot)}

要求：
1. 严格依据上述真实数据，不编造未记录的数字。
2. 回答简洁高效（控制在 300~500 字左右），善用 Markdown 小标题、加粗和分点列表，直接给结论与可执行建议。
3. 提建议时优先使用用户“手头食物库”里的食材并标明克数/份数。
4. 涉及疾病诊断或用药时提醒就医。`
    : `你是务实、通俗易懂的健身营养顾问。回答简洁清晰（300~500字左右），使用 Markdown 分点作答；涉及疾病诊疗提醒就医。`;

  // 只携带最近 4 条历史，减少上下文膨胀带来的延迟
  const recentHistory = history.slice(-4).map((m) => ({
    role: m.role,
    content: m.content.slice(0, 600)
  }));

  const endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const response = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: activeModel,
      temperature: 0.4,
      max_tokens: 900,
      stream: Boolean(onChunk),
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

  const contentType = response.headers.get('content-type') || '';

  // 优先走 SSE 流式读取，首字 1~3 秒即可显示
  if (onChunk && response.body && contentType.includes('text/event-stream')) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulated = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === '[DONE]') continue;
        try {
          const chunk = JSON.parse(dataStr) as {
            choices?: { delta?: { content?: string }; message?: { content?: string } }[];
          };
          const delta =
            chunk?.choices?.[0]?.delta?.content ?? chunk?.choices?.[0]?.message?.content ?? '';
          if (delta) {
            accumulated += delta;
            onChunk(accumulated);
          }
        } catch {
          // 忽略偶发分片不完整行
        }
      }
    }

    const finalReply = accumulated.trim();
    if (!finalReply) {
      throw new Error('AI 未返回有效回复，请重试');
    }
    return finalReply;
  }

  // 兼容不支持 SSE 的中转/接口，自动降级为标准 JSON 读取
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error('AI 未返回有效回复，请重试');
  }
  onChunk?.(reply);
  return reply;
}
