import type {
  AISettings,
  DailyExercise,
  FoodItem,
  FoodLogEntry,
  UserProfile
} from '../types/nutrition';
import type { ConsultMessage } from './aiConsult';

const KEYS = {
  profile: 'fitbite_v1_profile',
  customFoods: 'fitbite_v1_custom_foods',
  presetOverrides: 'fitbite_v1_preset_overrides',
  hiddenPresets: 'fitbite_v1_hidden_presets',
  foodLastUsed: 'fitbite_v1_food_last_used',
  dailyExercises: 'fitbite_v1_daily_exercises',
  logs: 'fitbite_v1_logs',
  aiSettings: 'fitbite_v1_ai_settings',
  consultMessages: 'fitbite_v1_consult_messages'
} as const;

export const DEFAULT_PROFILE: UserProfile = {
  gender: 'male',
  age: 26,
  heightCm: 175,
  weightKg: 70,
  activityLevel: 'light',
  goal: 'cut',
  nutrientMode: 'simple'
};

export const DEFAULT_AI_SETTINGS: AISettings = {
  providerPreset: 'zhipu',
  baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
  apiKey: '',
  model: 'glm-4v-flash'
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

export function loadLogs(): FoodLogEntry[] {
  return readJson<FoodLogEntry[]>(KEYS.logs, []);
}

export function saveLogs(logs: FoodLogEntry[]): boolean {
  return writeJson(KEYS.logs, logs);
}

export function loadAISettings(): AISettings {
  return { ...DEFAULT_AI_SETTINGS, ...readJson<Partial<AISettings>>(KEYS.aiSettings, {}) };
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

export interface BackupPayload {
  version: 1 | 2;
  exportedAt: string;
  profile: UserProfile;
  customFoods: FoodItem[];
  presetOverrides?: Record<string, FoodItem>;
  hiddenPresets?: string[];
  foodLastUsed?: Record<string, number>;
  dailyExercises?: Record<string, DailyExercise>;
  logs: FoodLogEntry[];
}

export function exportAllData(): string {
  const payload: BackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    profile: loadProfile(),
    customFoods: loadCustomFoods(),
    presetOverrides: loadPresetOverrides(),
    hiddenPresets: loadHiddenPresets(),
    foodLastUsed: loadFoodLastUsed(),
    dailyExercises: loadDailyExercises(),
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
  return parsed as BackupPayload;
}
