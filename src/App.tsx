import { useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  Camera,
  LayoutDashboard,
  TrendingUp,
  UserCog
} from 'lucide-react';
import { AIConsultTab } from './components/AIConsultTab';
import { DashboardTab } from './components/DashboardTab';
import { FoodLibraryTab } from './components/FoodLibraryTab';
import { LogMealTab } from './components/LogMealTab';
import { ProfileSettingsTab } from './components/ProfileSettingsTab';
import { TrendsTab } from './components/TrendsTab';
import { PRESET_FOODS } from './data/presetFoods';
import type { ConsultMessage } from './services/aiConsult';
import {
  loadAISettings,
  loadConsultMessages,
  loadCustomFoods,
  loadDailyExercises,
  loadFoodLastUsed,
  loadHiddenPresets,
  loadLogs,
  loadProfile,
  saveAISettings,
  saveConsultMessages,
  saveCustomFoods,
  saveDailyExercises,
  saveFoodLastUsed,
  saveHiddenPresets,
  saveLogs,
  saveProfile
} from './services/storage';
import type {
  AISettings,
  DailyExercise,
  FoodItem,
  FoodLogEntry,
  NutrientMode,
  UserProfile
} from './types/nutrition';
import {
  calculateDailyTargets,
  getTodayDateStr,
  sortFoodsByLastUsed
} from './utils/nutrition';
import { getMonthlyReminderInfo } from './utils/trends';

type TabKey = 'dashboard' | 'log' | 'trends' | 'library' | 'settings' | 'consult';

const DEFAULT_EXERCISE: DailyExercise = {
  exercised: false,
  exerciseType: 'strength',
  durationMinutes: 45
};

const REMINDER_DISMISS_KEY = 'fitbite_v1_dismissed_reminder_date';

export default function App() {
  const todayDate = getTodayDateStr();
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [profile, setProfile] = useState<UserProfile>(loadProfile);
  const [customFoods, setCustomFoods] = useState<FoodItem[]>(loadCustomFoods);
  const [hiddenPresets, setHiddenPresets] = useState<string[]>(loadHiddenPresets);
  const [foodLastUsed, setFoodLastUsed] = useState<Record<string, number>>(loadFoodLastUsed);
  const [dailyExercises, setDailyExercises] =
    useState<Record<string, DailyExercise>>(loadDailyExercises);
  const [logs, setLogs] = useState<FoodLogEntry[]>(loadLogs);
  const [aiSettings, setAISettings] = useState<AISettings>(loadAISettings);
  const [consultMessages, setConsultMessages] = useState<ConsultMessage[]>(loadConsultMessages);
  const [dismissedReminderDate, setDismissedReminderDate] = useState<string>(
    () => localStorage.getItem(REMINDER_DISMISS_KEY) || ''
  );

  const todayExercise = dailyExercises[selectedDate] ?? DEFAULT_EXERCISE;
  const monthlyReminder = useMemo(() => getMonthlyReminderInfo(todayDate), [todayDate]);

  const targets = useMemo(
    () => calculateDailyTargets(profile, todayExercise),
    [profile, todayExercise]
  );

  const allFoods = useMemo(() => {
    const visiblePresets = PRESET_FOODS.filter((item) => !hiddenPresets.includes(item.id));
    return sortFoodsByLastUsed([...customFoods, ...visiblePresets], foodLastUsed);
  }, [customFoods, hiddenPresets, foodLastUsed]);

  const handleUpdateProfile = (next: UserProfile) => {
    setProfile(next);
    saveProfile(next);
  };

  const handleSwitchMode = (mode: NutrientMode) => {
    handleUpdateProfile({ ...profile, nutrientMode: mode });
  };

  const handleUpdateExercise = (nextExercise: DailyExercise) => {
    setDailyExercises((prev) => {
      const next = { ...prev, [selectedDate]: nextExercise };
      saveDailyExercises(next);
      return next;
    });
  };

  const handleUpdateAISettings = (next: AISettings) => {
    setAISettings(next);
    saveAISettings(next);
  };

  const handleUpdateConsultMessages = (next: ConsultMessage[]) => {
    setConsultMessages(next);
    saveConsultMessages(next);
  };

  const markFoodUsed = (foodId?: string) => {
    if (!foodId) return;
    setFoodLastUsed((prev) => {
      const next = { ...prev, [foodId]: Date.now() };
      saveFoodLastUsed(next);
      return next;
    });
  };

  const handleAddLogs = (entries: FoodLogEntry[]) => {
    setLogs((prev) => {
      const next = [...entries, ...prev];
      saveLogs(next);
      return next;
    });
    const usedIds = entries.map((e) => e.foodItemId).filter((id): id is string => Boolean(id));
    if (usedIds.length > 0) {
      setFoodLastUsed((prev) => {
        const now = Date.now();
        const next = { ...prev };
        for (const id of usedIds) {
          next[id] = now;
        }
        saveFoodLastUsed(next);
        return next;
      });
    }
  };

  const handleDeleteLog = (id: string) => {
    setLogs((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveLogs(next);
      return next;
    });
  };

  const handleSaveCustomFood = (item: FoodItem) => {
    setCustomFoods((prev) => {
      const exists = prev.some((f) => f.id === item.id);
      const next = exists ? prev.map((f) => (f.id === item.id ? item : f)) : [item, ...prev];
      saveCustomFoods(next);
      return next;
    });
    markFoodUsed(item.id);
  };

  const handleDeleteFood = (item: FoodItem) => {
    if (item.isCustom) {
      setCustomFoods((prev) => {
        const next = prev.filter((f) => f.id !== item.id);
        saveCustomFoods(next);
        return next;
      });
    } else {
      setHiddenPresets((prev) => {
        if (prev.includes(item.id)) return prev;
        const next = [...prev, item.id];
        saveHiddenPresets(next);
        return next;
      });
    }
  };

  const handleRestoreHiddenPresets = () => {
    setHiddenPresets([]);
    saveHiddenPresets([]);
  };

  const handleDismissReminder = () => {
    setDismissedReminderDate(todayDate);
    try {
      localStorage.setItem(REMINDER_DISMISS_KEY, todayDate);
    } catch {
      // ignore storage errors
    }
  };

  const handleDataImported = () => {
    setProfile(loadProfile());
    setCustomFoods(loadCustomFoods());
    setHiddenPresets(loadHiddenPresets());
    setFoodLastUsed(loadFoodLastUsed());
    setDailyExercises(loadDailyExercises());
    setLogs(loadLogs());
  };

  return (
    <div className="app-shell">
      <header className="top-header">
        <h1 className="brand-title">
          <span className="brand-badge">
            <Activity size={17} />
          </span>
          轻食算记
        </h1>

        <div className="header-actions">
          <button
            type="button"
            className={`consult-pill ${activeTab === 'consult' ? 'active' : ''}`}
            onClick={() => setActiveTab('consult')}
          >
            <Bot size={14} />
            AI问诊
          </button>

          <div className="mode-switch" role="group" aria-label="营养显示模式">
            <button
              type="button"
              className={`mode-pill ${profile.nutrientMode === 'simple' ? 'active' : ''}`}
              onClick={() => handleSwitchMode('simple')}
            >
              精简
            </button>
            <button
              type="button"
              className={`mode-pill ${profile.nutrientMode === 'full' ? 'active' : ''}`}
              onClick={() => handleSwitchMode('full')}
            >
              完整
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'dashboard' && (
          <DashboardTab
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            exercise={todayExercise}
            onUpdateExercise={handleUpdateExercise}
            logs={logs}
            targets={targets}
            nutrientMode={profile.nutrientMode}
            monthlyReminder={monthlyReminder}
            reminderDismissed={dismissedReminderDate === todayDate}
            onDismissReminder={handleDismissReminder}
            onGoToTrends={() => setActiveTab('trends')}
            onDeleteLog={handleDeleteLog}
            onGoToLog={() => setActiveTab('log')}
          />
        )}

        {activeTab === 'log' && (
          <LogMealTab
            selectedDate={selectedDate}
            allFoods={allFoods}
            foodLastUsed={foodLastUsed}
            nutrientMode={profile.nutrientMode}
            aiSettings={aiSettings}
            onAddLogs={handleAddLogs}
            onSaveAsCustomFood={handleSaveCustomFood}
            onGoToSettings={() => setActiveTab('settings')}
            onGoToDashboard={() => setActiveTab('dashboard')}
          />
        )}

        {activeTab === 'trends' && (
          <TrendsTab
            selectedDate={selectedDate}
            todayDate={todayDate}
            logs={logs}
            dailyExercises={dailyExercises}
            profile={profile}
            aiSettings={aiSettings}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'consult' && (
          <AIConsultTab
            selectedDate={selectedDate}
            profile={profile}
            dailyExercises={dailyExercises}
            logs={logs}
            allFoods={allFoods}
            aiSettings={aiSettings}
            messages={consultMessages}
            onUpdateMessages={handleUpdateConsultMessages}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'library' && (
          <FoodLibraryTab
            allFoods={allFoods}
            foodLastUsed={foodLastUsed}
            hiddenPresetCount={hiddenPresets.length}
            onSaveCustomFood={handleSaveCustomFood}
            onDeleteFood={handleDeleteFood}
            onRestoreHiddenPresets={handleRestoreHiddenPresets}
          />
        )}

        {activeTab === 'settings' && (
          <ProfileSettingsTab
            profile={profile}
            targets={targets}
            aiSettings={aiSettings}
            onUpdateProfile={handleUpdateProfile}
            onUpdateAISettings={handleUpdateAISettings}
            onDataImported={handleDataImported}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="主导航">
        <button
          type="button"
          className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <LayoutDashboard size={20} />
          <span>今日</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'log' ? 'active' : ''}`}
          onClick={() => setActiveTab('log')}
        >
          <Camera size={20} />
          <span>记一餐</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'trends' ? 'active' : ''}`}
          onClick={() => setActiveTab('trends')}
        >
          <TrendingUp size={20} />
          <span>趋势</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'library' ? 'active' : ''}`}
          onClick={() => setActiveTab('library')}
        >
          <BookOpen size={20} />
          <span>食物库</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <UserCog size={20} />
          <span>我的</span>
        </button>
      </nav>
    </div>
  );
}
