export type CalorieStatusLevel = 'green' | 'yellow' | 'red' | 'cheat';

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

/**
 * 放纵餐日专属文案（免除红色超标焦虑）
 */
export const CHEAT_DAY_MESSAGES: string[] = [
  '今天是放纵餐日，开心享受喜欢的美食，明天恢复正常节奏就好。',
  '适当放松也是长期坚持的一部分，今天吃得满足最重要。',
  '放纵餐日不触发超标红灯，照常记个大概方便复盘，别有心理负担。',
  '好好吃一顿犒劳自律的自己，喝足水、明天继续稳步推进。'
];

export function getCalorieStatusLevel(
  consumed: number,
  target: number,
  isCheatDay = false
): CalorieStatusLevel {
  if (isCheatDay) return 'cheat';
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
  if (level === 'cheat') {
    return {
      title: '今日放纵餐',
      text: CHEAT_DAY_MESSAGES[safeSeed % CHEAT_DAY_MESSAGES.length]
    };
  }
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

export interface CheatDayCountdown {
  enabled: boolean;
  intervalDays: number;
  isCheatDay: boolean;
  lastCheatDate: string | null;
  daysSinceLastCheat: number | null;
  daysRemaining: number;
  canCheatToday: boolean;
  message: string;
}

function diffDaysBetween(earlierStr: string, laterStr: string): number {
  const [y1, m1, d1] = earlierStr.split('-').map(Number);
  const [y2, m2, d2] = laterStr.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

/**
 * 计算距离下一次可吃放纵餐还剩几天（基于 selectedDate 之前的最近一次放纵餐）
 */
export function getCheatDayCountdown(
  selectedDate: string,
  cheatDays: Record<string, boolean>,
  intervalDays = 7
): CheatDayCountdown {
  const safeInterval = Math.max(0, Math.round(intervalDays));
  const isCheatDay = Boolean(cheatDays[selectedDate]);

  // 找 selectedDate 之前最近一次放纵餐（如果今天本身不是放纵餐，看历史；如果今天也是放纵餐，记录今天之前最近一次方便展示）
  const previousCheatDates = Object.keys(cheatDays)
    .filter((d) => cheatDays[d] && d < selectedDate)
    .sort();
  const lastCheatDate =
    previousCheatDates.length > 0 ? previousCheatDates[previousCheatDates.length - 1] : null;

  if (safeInterval === 0) {
    return {
      enabled: false,
      intervalDays: 0,
      isCheatDay,
      lastCheatDate,
      daysSinceLastCheat: lastCheatDate ? diffDaysBetween(lastCheatDate, selectedDate) : null,
      daysRemaining: 0,
      canCheatToday: false,
      message: isCheatDay ? '今日已设为放纵餐日' : '放纵餐倒计时已关闭'
    };
  }

  if (isCheatDay) {
    return {
      enabled: true,
      intervalDays: safeInterval,
      isCheatDay: true,
      lastCheatDate,
      daysSinceLastCheat: 0,
      daysRemaining: 0,
      canCheatToday: true,
      message: `今日为放纵餐日，放心享受美食（周期：每 ${safeInterval} 天 1 次）`
    };
  }

  if (!lastCheatDate) {
    return {
      enabled: true,
      intervalDays: safeInterval,
      isCheatDay: false,
      lastCheatDate: null,
      daysSinceLastCheat: null,
      daysRemaining: 0,
      canCheatToday: true,
      message: `还没有记录过放纵餐，按每 ${safeInterval} 天一次的节奏，需要放松时可随时开启`
    };
  }

  const daysSince = Math.max(0, diffDaysBetween(lastCheatDate, selectedDate));
  const daysRemaining = Math.max(0, safeInterval - daysSince);
  const canCheatToday = daysRemaining === 0;

  return {
    enabled: true,
    intervalDays: safeInterval,
    isCheatDay: false,
    lastCheatDate,
    daysSinceLastCheat: daysSince,
    daysRemaining,
    canCheatToday,
    message: canCheatToday
      ? `距离上次放纵餐已满 ${daysSince} 天，今天可以安排一顿放纵餐啦`
      : `距下次放纵餐还有 ${daysRemaining} 天，再坚持坚持（上次 ${lastCheatDate.slice(5)}）`
  };
}
