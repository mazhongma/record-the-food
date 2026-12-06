import type { AISettings, UserProfile } from '../types/nutrition';
import { GOAL_OPTIONS } from '../utils/nutrition.ts';
import type { MonthStatsSummary } from '../utils/trends.ts';

export function buildLocalFallbackMarkdown(
  stats: MonthStatsSummary,
  profile: UserProfile
): string {
  const goalLabel = GOAL_OPTIONS.find((g) => g.value === profile.goal)?.label ?? profile.goal;
  const topFoodLines =
    stats.topFoods.length > 0
      ? stats.topFoods
          .map((f, i) => `${i + 1}. **${f.name}**：共 ${f.count} 次（累计 ${f.totalGrams}g）`)
          .join('\n')
      : '- 本月暂无饮食记录';

  const activeRows = stats.dailyRows.filter((r) => r.hasLogs || r.exerciseBurn > 0);
  const dailyTable =
    activeRows.length > 0
      ? [
          '| 日期 | 摄入(kcal) | 目标(kcal) | 蛋白(g) | 碳水(g) | 脂肪(g) | 运动(分钟/消耗) | 备注 |',
          '| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |',
          ...activeRows.map(
            (r) =>
              `| ${r.date} | ${r.calories} | ${r.targetCalories} | ${r.protein} | ${r.carbs} | ${r.fat} | ${r.exerciseMinutes}分 / ${r.exerciseBurn} kcal | ${r.isCheatDay ? '放纵餐日' : '-'} |`
          )
        ].join('\n')
      : '本月暂无记录明细。';

  return `# ${stats.month} 月度饮食与健身总结

## 1. 基本概况
- 健身目标：${goalLabel}（体重 ${profile.weightKg}kg / 身高 ${profile.heightCm}cm）
- 有效记录天数：${stats.loggedDays} / ${stats.daysInMonth} 天（其中放纵餐日 ${stats.cheatDaysCount} 天，共 ${stats.totalEntries} 条饮食记录）
- 日均参考目标热量：${stats.avgTargetCalories} kcal

## 2. 营养与运动统计
- 日均热量摄入：**${stats.avgCalories} kcal**
- 日均三大营养素：蛋白质 **${stats.avgProtein}g** / 碳水 **${stats.avgCarbs}g** / 脂肪 **${stats.avgFat}g**
- 日均膳食纤维：**${stats.avgFiber}g** · 日均钠：**${stats.avgSodium}mg**
- 运动打卡：**${stats.exerciseDays} 天**，累计 **${stats.totalExerciseMinutes} 分钟**，额外消耗 **${stats.totalExerciseBurn} kcal**

## 3. 高频食物 TOP 榜
${topFoodLines}

## 4. 每日明细
${dailyTable}
`;
}

export async function generateMonthlyMarkdownWithAI(
  stats: MonthStatsSummary,
  profile: UserProfile,
  settings: AISettings
): Promise<string> {
  if (!settings.apiKey.trim()) {
    throw new Error('尚未填写大模型 API Key，请先到「我的」页面配置后使用 AI 总结');
  }
  const activeModel = (settings.chatModel?.trim() || settings.model.trim());
  if (!settings.baseUrl.trim() || !activeModel) {
    throw new Error('模型接口地址或模型名称不能为空');
  }

  const goalLabel = GOAL_OPTIONS.find((g) => g.value === profile.goal)?.label ?? profile.goal;
  const compactRows = stats.dailyRows
    .filter((r) => r.hasLogs || r.exerciseBurn > 0)
    .map((r) => ({
      date: r.date,
      calories: r.calories,
      targetCalories: r.targetCalories,
      tdee: r.tdee,
      protein: r.protein,
      carbs: r.carbs,
      fat: r.fat,
      exerciseMinutes: r.exerciseMinutes,
      exerciseBurn: r.exerciseBurn,
      isCheatDay: r.isCheatDay
    }));

  const payload = {
    month: stats.month,
    profile: {
      gender: profile.gender === 'male' ? '男' : '女',
      age: profile.age,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      goal: goalLabel
    },
    summary: {
      daysInMonth: stats.daysInMonth,
      loggedDays: stats.loggedDays,
      cheatDaysCount: stats.cheatDaysCount,
      totalEntries: stats.totalEntries,
      avgCalories: stats.avgCalories,
      avgTargetCalories: stats.avgTargetCalories,
      avgProtein: stats.avgProtein,
      avgCarbs: stats.avgCarbs,
      avgFat: stats.avgFat,
      avgFiber: stats.avgFiber,
      avgSodium: stats.avgSodium,
      exerciseDays: stats.exerciseDays,
      totalExerciseMinutes: stats.totalExerciseMinutes,
      totalExerciseBurn: stats.totalExerciseBurn
    },
    topFoods: stats.topFoods,
    activeDailyRows: compactRows
  };

  const systemPrompt = `你是一位专业的健身营养顾问。请根据提供的真实月度饮食与运动统计数据，撰写一份结构清晰、语言通俗直接、可直接保存归档的中文 Markdown 月度总结报告。
要求：
1. 严格使用提供的数据，不要编造不存在的数字或日期。
2. 输出纯 Markdown 文档，包含：
   - # ${stats.month} 月度饮食与健身总结
   - ## 1. 本月核心数据概览（表格或要点列出天数、日均热量对比目标、三大营养素、运动次数与消耗）
   - ## 2. 饮食结构与达标分析（结合用户的健身目标分析热量缺口/盈余、蛋白质是否足够、钠和膳食纤维情况、高频食物评价）
   - ## 3. 运动消耗配合情况
   - ## 4. 下个月的 3～5 条具体改进建议
   - ## 5. 本月活跃日明细表（Markdown 表格）`;

  const endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: activeModel,
      temperature: 0.3,
      max_tokens: 1500,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `请根据以下 JSON 数据生成 ${stats.month} 的 Markdown 月度总结：\n${JSON.stringify(payload)}`
        }
      ]
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`AI 总结生成失败 (${response.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('模型未返回有效 Markdown 内容');
  }

  // 如果模型外层套了 ```markdown ... ```，自动剥离外层围栏，方便直接保存为 .md 文件
  const fenced = content.match(/^```(?:markdown|md)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : content;
}
