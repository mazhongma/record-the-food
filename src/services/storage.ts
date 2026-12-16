import {
  DEFAULT_FOOD_CATEGORIES,
  type AISettings,
  type DailyExercise,
  type FoodCategory,
  type FoodItem,
  type FoodLogEntry,
  type MealCombo,
  type UserProfile
} from '../types/nutrition';
import type { ConsultMessage } from './aiConsult';

const KEYS = {
  profile: 'fitbite_v1_profile',
  customFoods: 'fitbite_v1_custom_foods',
  mealCombos: 'fitbite_v1_meal_combos',
  foodCategories: 'fitbite_v1_food_categories',
  presetOverrides: 'fitbite_v1_preset_overrides',
  hiddenPresets: 'fitbite_v1_hidden_presets',
  foodLastUsed: 'fitbite_v1_food_last_used',
  dailyExercises: 'fitbite_v1_daily_exercises',
  cheatDays: 'fitbite_v1_cheat_days',
  logs: 'fitbite_v1_logs',
  aiSettings: 'fitbite_v1_ai_settings',
  consultMessages: 'fitbite_v1_consult_messages',
  summaryPromptTemplate: 'fitbite_v1_summary_prompt_template'
} as const;

export const DEFAULT_SUMMARY_PROMPT_TEMPLATE =
  '请帮我总结今天（{date}）的摄食情况：1）热量和蛋白质/碳水/脂肪/纤维/钠是否合理；2）点评今天的食物搭配；3）结合今日运动和我手头食物库，给出今天剩余时间或明天的具体调整建议（标明克数）。';

export const DEFAULT_PROFILE: UserProfile = {
  gender: 'male',
  age: 26,
  heightCm: 175,
  weightKg: 70,
  activityLevel: 'light',
  goal: 'cut',
  nutrientMode: 'simple',
  cheatDayIntervalDays: 7
};

export const DEFAULT_AI_SETTINGS: AISettings = {
  providerPreset: 'zhipu',
  baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
  apiKey: '',
  model: 'glm-4v-flash',
  chatModel: 'glm-4-flash'
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadProfile(): UserProfile {
  return { ...DEFAULT_PROFILE, ...readJson<Partial<UserProfile>>(KEYS.profile, {}) };
}

export function saveProfile(profile: UserProfile): boolean {
  return writeJson(KEYS.profile, profile);
}

export function loadCustomFoods(): FoodItem[] {
  return readJson<FoodItem[]>(KEYS.customFoods, []);
}

export function saveCustomFoods(foods: FoodItem[]): boolean {
  return writeJson(KEYS.customFoods, foods);
}

export function loadMealCombos(): MealCombo[] {
  const saved = readJson<MealCombo[]>(KEYS.mealCombos, []);
  return Array.isArray(saved) ? saved : [];
}

export function saveMealCombos(combos: MealCombo[]): boolean {
  return writeJson(KEYS.mealCombos, combos);
}

export function loadFoodCategories(): FoodCategory[] {
  const saved = readJson<FoodCategory[]>(KEYS.foodCategories, []);
  if (!Array.isArray(saved) || saved.length === 0) {
    return [...DEFAULT_FOOD_CATEGORIES];
  }
  const cleaned = saved.map((c) => String(c).trim()).filter(Boolean);
  return cleaned.length > 0 ? Array.from(new Set(cleaned)) : [...DEFAULT_FOOD_CATEGORIES];
}

export function saveFoodCategories(categories: FoodCategory[]): boolean {
  const cleaned = categories.map((c) => String(c).trim()).filter(Boolean);
  return writeJson(
    KEYS.foodCategories,
    cleaned.length > 0 ? Array.from(new Set(cleaned)) : [...DEFAULT_FOOD_CATEGORIES]
  );
}

export function loadPresetOverrides(): Record<string, FoodItem> {
  return readJson<Record<string, FoodItem>>(KEYS.presetOverrides, {});
}

export function savePresetOverrides(overrides: Record<string, FoodItem>): boolean {
  return writeJson(KEYS.presetOverrides, overrides);
}

export function loadHiddenPresets(): string[] {
  return readJson<string[]>(KEYS.hiddenPresets, []);
}

export function saveHiddenPresets(ids: string[]): boolean {
  return writeJson(KEYS.hiddenPresets, ids);
}

export function loadFoodLastUsed(): Record<string, number> {
  return readJson<Record<string, number>>(KEYS.foodLastUsed, {});
}

export function saveFoodLastUsed(map: Record<string, number>): boolean {
  return writeJson(KEYS.foodLastUsed, map);
}

export function loadDailyExercises(): Record<string, DailyExercise> {
  return readJson<Record<string, DailyExercise>>(KEYS.dailyExercises, {});
}

export function saveDailyExercises(map: Record<string, DailyExercise>): boolean {
  return writeJson(KEYS.dailyExercises, map);
}

export function loadCheatDays(): Record<string, boolean> {
  return readJson<Record<string, boolean>>(KEYS.cheatDays, {});
}

export function saveCheatDays(map: Record<string, boolean>): boolean {
  return writeJson(KEYS.cheatDays, map);
}

export function loadLogs(): FoodLogEntry[] {
  return readJson<FoodLogEntry[]>(KEYS.logs, []);
}

export function saveLogs(logs: FoodLogEntry[]): boolean {
  return writeJson(KEYS.logs, logs);
}

export function loadAISettings(): AISettings {
  const saved = readJson<Partial<AISettings>>(KEYS.aiSettings, {});
  const merged: AISettings = { ...DEFAULT_AI_SETTINGS, ...saved };
  // 兼容旧版未配置 chatModel 的本地数据：自动按服务商匹配极速纯文本模型，避免问诊走慢速视觉模型
  if (saved.chatModel === undefined) {
    if (merged.providerPreset === 'zhipu') merged.chatModel = 'glm-4-flash';
    else if (merged.providerPreset === 'deepseek') merged.chatModel = 'deepseek-chat';
    else if (merged.providerPreset === 'qwen') merged.chatModel = 'qwen-turbo';
    else if (merged.providerPreset === 'siliconflow') merged.chatModel = 'Qwen/Qwen2.5-7B-Instruct';
    else merged.chatModel = merged.model;
  }
  return merged;
}

export function saveAISettings(settings: AISettings): boolean {
  return writeJson(KEYS.aiSettings, settings);
}

export function loadConsultMessages(): ConsultMessage[] {
  return readJson<ConsultMessage[]>(KEYS.consultMessages, []);
}

export function saveConsultMessages(messages: ConsultMessage[]): boolean {
  return writeJson(KEYS.consultMessages, messages.slice(-40));
}

export function loadSummaryPromptTemplate(): string {
  try {
    const raw = localStorage.getItem(KEYS.summaryPromptTemplate);
    return raw && raw.trim() ? raw : DEFAULT_SUMMARY_PROMPT_TEMPLATE;
  } catch {
    return DEFAULT_SUMMARY_PROMPT_TEMPLATE;
  }
}

export function saveSummaryPromptTemplate(template: string): boolean {
  try {
    const clean = template.trim();
    if (!clean) {
      localStorage.removeItem(KEYS.summaryPromptTemplate);
    } else {
      localStorage.setItem(KEYS.summaryPromptTemplate, clean);
    }
    return true;
  } catch {
    return false;
  }
}

export interface BackupPayload {
  version: 1 | 2;
  exportedAt: string;
  profile: UserProfile;
  customFoods: FoodItem[];
  mealCombos?: MealCombo[];
  foodCategories?: FoodCategory[];
  presetOverrides?: Record<string, FoodItem>;
  hiddenPresets?: string[];
  foodLastUsed?: Record<string, number>;
  dailyExercises?: Record<string, DailyExercise>;
  cheatDays?: Record<string, boolean>;
  logs: FoodLogEntry[];
}

export function exportAllData(): string {
  const payload: BackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    profile: loadProfile(),
    customFoods: loadCustomFoods(),
    mealCombos: loadMealCombos(),
    foodCategories: loadFoodCategories(),
    presetOverrides: loadPresetOverrides(),
    hiddenPresets: loadHiddenPresets(),
    foodLastUsed: loadFoodLastUsed(),
    dailyExercises: loadDailyExercises(),
    cheatDays: loadCheatDays(),
    logs: loadLogs()
  };
  return JSON.stringify(payload, null, 2);
}

export function importAllData(jsonStr: string): BackupPayload {
  const parsed = JSON.parse(jsonStr) as Partial<BackupPayload>;
  if (
    !parsed ||
    (parsed.version !== 1 && parsed.version !== 2) ||
    !parsed.profile ||
    !Array.isArray(parsed.customFoods) ||
    !Array.isArray(parsed.logs)
  ) {
    throw new Error('备份文件格式不正确');
  }
  saveProfile({ ...DEFAULT_PROFILE, ...parsed.profile });
  saveCustomFoods(parsed.customFoods);
  saveLogs(parsed.logs);
  if (Array.isArray(parsed.mealCombos)) {
    saveMealCombos(parsed.mealCombos);
  }
  if (Array.isArray(parsed.foodCategories) && parsed.foodCategories.length > 0) {
    saveFoodCategories(parsed.foodCategories);
  }
  if (parsed.presetOverrides && typeof parsed.presetOverrides === 'object') {
    savePresetOverrides(parsed.presetOverrides);
  }
  if (Array.isArray(parsed.hiddenPresets)) {
    saveHiddenPresets(parsed.hiddenPresets);
  }
  if (parsed.foodLastUsed && typeof parsed.foodLastUsed === 'object') {
    saveFoodLastUsed(parsed.foodLastUsed);
  }
  if (parsed.dailyExercises && typeof parsed.dailyExercises === 'object') {
    saveDailyExercises(parsed.dailyExercises);
  }
  if (parsed.cheatDays && typeof parsed.cheatDays === 'object') {
    saveCheatDays(parsed.cheatDays);
  }
  return parsed as BackupPayload;
}
