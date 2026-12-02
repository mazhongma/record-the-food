export type CalorieStatusLevel = 'green' | 'yellow' | 'red';

/**
 * 30 条正常状态（<= 70% 目标热量）的随机鼓励语，每次打开 App 随机抽取一条
 */
export const GREEN_ENCOURAGEMENTS: string[] = [
  '今天节奏很稳，按计划吃每一顿就很好。',
  '热量空间还很充足，记得把蛋白质安排够。',
  '坚持记录本身就已经超过大多数人了，继续保持。',
  '慢慢来最靠谱，今天也好好照顾自己的身体。',
  '每一顿认真吃、认真记，变化会悄悄发生。',
  '现在的热量进度很轻松，可以放心搭配一顿营养餐。',
  '别忘了多喝点水，饱腹感和代谢都会更舒服。',
  '稳扎稳打的一天，蛋白质和蔬菜一起配起来更均衡。',
  '你正在养成很棒的饮食习惯，今天也加油。',
  '目前状态刚刚好，不饿肚子也能稳步达成目标。',
  '好好吃饭不是限制自己，是更了解身体需要什么。',
  '今天开局不错，记得细嚼慢咽，吃得踏实。',
  '余量还很充裕，正餐可以安心吃点优质碳水和瘦肉。',
  '健身和饮食都是长期事，今天做好当下这一餐就够了。',
  '进度很健康，保持规律作息效果会更好。',
  '把每一口都记录清楚，掌控感会越来越强。',
  '今天也在认真生活，给自己点个赞。',
  '热量控制得很从容，营养均衡比单纯少吃更重要。',
  '还留着不少预算，别忘了补充一点膳食纤维和水果。',
  '状态在线，继续保持你自己的节奏就行。',
  '每一天的微小自律，都会变成之后的底气。',
  '目前非常安全，不用焦虑，按正常食量吃就好。',
  '吃得干净、练得开心，今天也是进步的一天。',
  '营养进度很平稳，训练前后记得合理补充能量。',
  '认真记录每一餐的你，已经在变好的路上了。',
  '热量还很宽裕，晚一点加点优质蛋白也没压力。',
  '不急不躁，稳稳吃好每一餐就是最好的计划。',
  '今天的状态很棒，继续留意蛋白质和蔬菜摄入吧。',
  '一切都在掌控中，轻松享受今天的食物。',
  '日积月累的力量很大，今天继续稳步打卡。'
];

/**
 * 黄色提醒（摄入 > 70% 且 <= 100%）：亲切提醒注意控制后续餐次
 */
export const YELLOW_WARNINGS: string[] = [
  '今天热量已经超过 70% 啦，接下来的餐次选清淡、高蛋白的会更稳哦。',
  '热量进度过 7 成啦，后面吃东西稍微留点心，多配点蔬菜更抗饿。',
  '快接近今日目标啦，剩下的额度留给蛋白质和蔬菜，今晚会很轻松。',
  '已经吃掉七成多预算啦，零食和高油食物先缓一缓，喝杯水歇一下吧。',
  '离今日上限不远咯，下一顿控制一下主食和油脂分量就完美收尾啦。'
];

/**
 * 红色提醒（摄入 > 100%）：温和提醒已超标，不制造焦虑
 */
export const RED_ALERTS: string[] = [
  '今天热量已经超过目标啦，先别再加餐咯，多喝水、饭后散散步消化一下。',
  '今日预算稍微超了一点，没关系不用自责，今晚早点休息，明天再稳回来。',
  '已经超出今日目标热量啦，接下来尽量只喝白水或无糖茶，明天微调就好。',
  '今天吃得有点丰盛超标啦，有精力的话可以快走 20 分钟帮身体分担一下。',
  '热量进度变红啦，今天先收口吧，一两天的波动不影响整体进步。'
];

export function getCalorieStatusLevel(consumed: number, target: number): CalorieStatusLevel {
  if (target <= 0) return 'green';
  const ratio = consumed / target;
  if (ratio > 1) return 'red';
  if (ratio > 0.7) return 'yellow';
  return 'green';
}

export function pickStatusMessage(
  level: CalorieStatusLevel,
  seed: number
): { title: string; text: string } {
  const safeSeed = Math.abs(Math.floor(seed));
  if (level === 'red') {
    return {
      title: '热量已超目标',
      text: RED_ALERTS[safeSeed % RED_ALERTS.length]
    };
  }
  if (level === 'yellow') {
    return {
      title: '已超过目标 70%',
      text: YELLOW_WARNINGS[safeSeed % YELLOW_WARNINGS.length]
    };
  }
  return {
    title: '状态良好',
    text: GREEN_ENCOURAGEMENTS[safeSeed % GREEN_ENCOURAGEMENTS.length]
  };
}
