import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Camera,
  CheckCircle2,
  LayoutDashboard,
  Leaf,
  Loader2,
  PieChart,
  Sparkles,
  TrendingUp,
  UserCog
} from 'lucide-react';
import { AIConsultTab } from './components/AIConsultTab';
import { DashboardTab } from './components/DashboardTab';
import { FoodLibraryTab } from './components/FoodLibraryTab';
import { LogMealTab, type LogAIActivityState } from './components/LogMealTab';
import { ProfileSettingsTab } from './components/ProfileSettingsTab';
import { StatsTab } from './components/StatsTab';
import { TrendsTab } from './components/TrendsTab';
import { PRESET_FOODS } from './data/presetFoods';
import {
  getCalorieStatusLevel,
  getCheatDayCountdown,
  pickStatusMessage
} from './data/statusMessages';
import type { ConsultMessage } from './services/aiConsult';
import {
  loadAISettings,
  loadCheatDays,
  loadConsultMessages,
  loadCustomFoods,
  loadDailyExercises,
  loadFoodCategories,
  loadFoodLastUsed,
  loadHiddenPresets,
  loadLogs,
  loadMealCombos,
  loadPresetOverrides,
  loadProfile,
  saveAISettings,
  saveCheatDays,
  saveConsultMessages,
  saveCustomFoods,
  saveDailyExercises,
  saveFoodCategories,
  saveFoodLastUsed,
  saveHiddenPresets,
  saveLogs,
  saveMealCombos,
  savePresetOverrides,
  saveProfile
} from './services/storage';
import type {
  AISettings,
  DailyExercise,
  FoodCategory,
  FoodItem,
  FoodLogEntry,
  MealCombo,
  NutrientKey,
  NutrientMode,
  UserProfile
} from './types/nutrition';
import {
  calculateDailyTargets,
  getTodayDateStr,
  sortFoodsByLastUsed,
  sumNutrients
} from './utils/nutrition';
import { buildYesterdayRecap, getMonthlyReminderInfo } from './utils/trends';

type TabKey = 'dashboard' | 'log' | 'stats' | 'trends' | 'library' | 'settings' | 'consult';

const DEFAULT_EXERCISE: DailyExercise = {
  exercised: false,
  exerciseType: 'strength',
  durationMinutes: 45
};

const REMINDER_DISMISS_KEY = 'fitbite_v1_dismissed_reminder_date';
const YESTERDAY_DISMISS_KEY = 'fitbite_v1_dismissed_yesterday_date';

const TAB_KEYS: TabKey[] = [
  'dashboard',
  'log',
  'stats',
  'trends',
  'library',
  'settings',
  'consult'
];

function getInitialTab(): TabKey {
  const fromUrl = new URLSearchParams(window.location.search).get('tab') as TabKey | null;
  return fromUrl && TAB_KEYS.includes(fromUrl) ? fromUrl : 'dashboard';
}

export default function App() {
  const todayDate = getTodayDateStr();
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);
  const [sessionSeed] = useState(() => Math.floor(Math.random() * 10000));

  const [activeTab, setActiveTab] = useState<TabKey>(getInitialTab);
  const [logSessionKey, setLogSessionKey] = useState(0);
  const [statsNav, setStatsNav] = useState<{
    nutrientKey: NutrientKey;
    daysCount: 1 | 7 | 30;
    seq: number;
  }>({ nutrientKey: 'protein', daysCount: 7, seq: 0 });
  const [libraryEditNav, setLibraryEditNav] = useState<{ foodId: string; seq: number }>({
    foodId: '',
    seq: 0
  });
  const [librarySubTabNav, setLibrarySubTabNav] = useState<{
    subTab: 'foods' | 'combos';
    seq: number;
  }>({ subTab: 'foods', seq: 0 });
  const [microSettingsSeq, setMicroSettingsSeq] = useState(0);
  const [logAiStatus, setLogAiStatus] = useState<LogAIActivityState>({
    loading: false,
    ready: false,
    hasDraft: false,
    mode: 'photo',
    itemCount: 0,
    mealLabel: '午餐'
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [profile, setProfile] = useState<UserProfile>(loadProfile);
  const [customFoods, setCustomFoods] = useState<FoodItem[]>(loadCustomFoods);
  const [mealCombos, setMealCombos] = useState<MealCombo[]>(loadMealCombos);
  const [foodCategories, setFoodCategories] = useState<FoodCategory[]>(loadFoodCategories);
  const [presetOverrides, setPresetOverrides] =
    useState<Record<string, FoodItem>>(loadPresetOverrides);
  const [hiddenPresets, setHiddenPresets] = useState<string[]>(loadHiddenPresets);
  const [foodLastUsed, setFoodLastUsed] = useState<Record<string, number>>(loadFoodLastUsed);
  const [dailyExercises, setDailyExercises] =
    useState<Record<string, DailyExercise>>(loadDailyExercises);
  const [cheatDays, setCheatDays] = useState<Record<string, boolean>>(loadCheatDays);
  const [logs, setLogs] = useState<FoodLogEntry[]>(loadLogs);
  const [aiSettings, setAISettings] = useState<AISettings>(loadAISettings);
  const [consultMessages, setConsultMessages] = useState<ConsultMessage[]>(loadConsultMessages);
  const [dismissedReminderDate, setDismissedReminderDate] = useState<string>(
    () => localStorage.getItem(REMINDER_DISMISS_KEY) || ''
  );
  const [dismissedYesterdayDate, setDismissedYesterdayDate] = useState<string>(
    () => localStorage.getItem(YESTERDAY_DISMISS_KEY) || ''
  );

  // 开启 App 轻量欢迎动画（点击可立即跳过）
  useEffect(() => {
    const t1 = window.setTimeout(() => setSplashFading(true), 820);
    const t2 = window.setTimeout(() => setShowSplash(false), 1180);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  const todayExercise = dailyExercises[selectedDate] ?? DEFAULT_EXERCISE;
  const isTodayCheatDay = Boolean(cheatDays[selectedDate]);
  const cheatCountdown = useMemo(
    () => getCheatDayCountdown(selectedDate, cheatDays, profile.cheatDayIntervalDays ?? 7),
    [selectedDate, cheatDays, profile.cheatDayIntervalDays]
  );
  const monthlyReminder = useMemo(() => getMonthlyReminderInfo(todayDate), [todayDate]);
  const yesterdayRecap = useMemo(
    () => buildYesterdayRecap(todayDate, logs, dailyExercises, profile, cheatDays),
    [todayDate, logs, dailyExercises, profile, cheatDays]
  );

  const targets = useMemo(
    () => calculateDailyTargets(profile, todayExercise),
    [profile, todayExercise]
  );

  const selectedDayTotalCalories = useMemo(() => {
    const dayLogs = logs.filter((item) => item.date === selectedDate);
    return sumNutrients(dayLogs.map((item) => item.nutrients)).calories;
  }, [logs, selectedDate]);

  const calorieStatus = useMemo(
    () => getCalorieStatusLevel(selectedDayTotalCalories, targets.nutrients.calories, isTodayCheatDay),
    [selectedDayTotalCalories, targets.nutrients.calories, isTodayCheatDay]
  );

  const statusBanner = useMemo(
    () => pickStatusMessage(calorieStatus, sessionSeed),
    [calorieStatus, sessionSeed]
  );

  const allFoods = useMemo(() => {
    const visiblePresets = PRESET_FOODS.filter((item) => !hiddenPresets.includes(item.id)).map(
      (item) => (presetOverrides[item.id] ? { ...presetOverrides[item.id], isCustom: false } : item)
    );
    return sortFoodsByLastUsed([...customFoods, ...visiblePresets], foodLastUsed, true);
  }, [customFoods, presetOverrides, hiddenPresets, foodLastUsed]);

  const handleLogAIStatusChange = useCallback((next: LogAIActivityState) => {
    setLogAiStatus(next);
  }, []);

  const openLogTab = () => {
    if (!logAiStatus.loading && !logAiStatus.ready && !logAiStatus.hasDraft) {
      setLogSessionKey((k) => k + 1);
    }
    setActiveTab('log');
  };

  const handleInspectNutrient = (nutrientKey: NutrientKey) => {
    setStatsNav((prev) => ({
      nutrientKey,
      daysCount: 1,
      seq: prev.seq + 1
    }));
    setActiveTab('stats');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditFoodInLibrary = (foodId: string) => {
    setLibraryEditNav((prev) => ({
      foodId,
      seq: prev.seq + 1
    }));
    setActiveTab('library');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenComboLibrary = () => {
    setLibrarySubTabNav((prev) => ({
      subTab: 'combos',
      seq: prev.seq + 1
    }));
    setActiveTab('library');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMicroSettings = () => {
    setMicroSettingsSeq((prev) => prev + 1);
    setActiveTab('settings');
  };

  const handleUpdateProfile = (next: UserProfile) => {
    setProfile(next);
    saveProfile(next);
  };

  const handleUpdateCategories = (next: FoodCategory[]) => {
    setFoodCategories(next);
    saveFoodCategories(next);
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

  const handleToggleCheatDay = (enabled: boolean) => {
    setCheatDays((prev) => {
      const next = { ...prev };
      if (enabled) {
        next[selectedDate] = true;
      } else {
        delete next[selectedDate];
      }
      saveCheatDays(next);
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

  const handleUpdateLog = (updated: FoodLogEntry) => {
    setLogs((prev) => {
      const next = prev.map((item) => (item.id === updated.id ? updated : item));
      saveLogs(next);
      return next;
    });
  };

  const handleSaveFoodItem = (item: FoodItem) => {
    const isPresetId = PRESET_FOODS.some((p) => p.id === item.id);
    if (isPresetId) {
      setPresetOverrides((prev) => {
        const next = { ...prev, [item.id]: { ...item, isCustom: false } };
        savePresetOverrides(next);
        return next;
      });
    } else {
      setCustomFoods((prev) => {
        const exists = prev.some((f) => f.id === item.id);
        const cleanItem = { ...item, isCustom: true };
        const next = exists
          ? prev.map((f) => (f.id === item.id ? cleanItem : f))
          : [cleanItem, ...prev];
        saveCustomFoods(next);
        return next;
      });
    }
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

  const handleSaveMealCombo = (combo: MealCombo) => {
    setMealCombos((prev) => {
      const exists = prev.some((c) => c.id === combo.id);
      const next = exists ? prev.map((c) => (c.id === combo.id ? combo : c)) : [combo, ...prev];
      saveMealCombos(next);
      return next;
    });
  };

  const handleDeleteMealCombo = (comboId: string) => {
    setMealCombos((prev) => {
      const next = prev.filter((c) => c.id !== comboId);
      saveMealCombos(next);
      return next;
    });
  };

  const handleMarkComboUsed = (comboId: string) => {
    setMealCombos((prev) => {
      const now = Date.now();
      const next = prev.map((c) => (c.id === comboId ? { ...c, lastUsedAt: now } : c));
      saveMealCombos(next);
      return next;
    });
  };

  const handleDismissReminder = () => {
    setDismissedReminderDate(todayDate);
    try {
      localStorage.setItem(REMINDER_DISMISS_KEY, todayDate);
    } catch {
      // ignore storage errors
    }
  };

  const handleDismissYesterday = () => {
    setDismissedYesterdayDate(todayDate);
    try {
      localStorage.setItem(YESTERDAY_DISMISS_KEY, todayDate);
    } catch {
      // ignore storage errors
    }
  };

  const handleDataImported = () => {
    setProfile(loadProfile());
    setCustomFoods(loadCustomFoods());
    setMealCombos(loadMealCombos());
    setFoodCategories(loadFoodCategories());
    setPresetOverrides(loadPresetOverrides());
    setHiddenPresets(loadHiddenPresets());
    setFoodLastUsed(loadFoodLastUsed());
    setDailyExercises(loadDailyExercises());
    setCheatDays(loadCheatDays());
    setLogs(loadLogs());
  };

  return (
    <div className="app-shell" data-status={calorieStatus}>
      {showSplash && (
        <div
          className={`splash-screen ${splashFading ? 'fading' : ''}`}
          onClick={() => setShowSplash(false)}
          role="presentation"
        >
          <div className="splash-card">
            <div className="splash-logo">
              <Leaf size={30} />
            </div>
            <div className="splash-title">轻食算记</div>
            <div className="splash-sub">轻记三餐 · 科学控卡</div>
          </div>
        </div>
      )}

      <header className="top-header">
        <h1 className="brand-title">
          <span className="brand-badge">
            <Leaf size={16} />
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
        {activeTab !== 'log' && (logAiStatus.loading || logAiStatus.ready || logAiStatus.hasDraft) && (
          <button
            type="button"
            className={`ai-resume-banner ${logAiStatus.ready ? 'ready' : ''}`}
            onClick={() => setActiveTab('log')}
          >
            <span className="ai-resume-icon">
              {logAiStatus.loading ? (
                <Loader2 size={16} className="spin" />
              ) : logAiStatus.ready ? (
                <CheckCircle2 size={16} />
              ) : (
                <Sparkles size={16} />
              )}
            </span>
            <span className="ai-resume-text">
              {logAiStatus.loading
                ? `AI 正在${logAiStatus.mode === 'text' ? '文字' : '识图'}估算（${logAiStatus.mealLabel}）中…`
                : logAiStatus.ready
                  ? `AI 已估重完成（${logAiStatus.itemCount} 项食物），待确认写入`
                  : `记一餐（${logAiStatus.mealLabel}）有未保存的 AI 估重草稿`}
            </span>
            <span className="ai-resume-cta">
              {logAiStatus.loading ? '回到页面' : logAiStatus.ready ? '查看确认' : '继续编辑'}
            </span>
          </button>
        )}

        {activeTab === 'dashboard' && (
          <DashboardTab
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            weightKg={profile.weightKg}
            exercise={todayExercise}
            onUpdateExercise={handleUpdateExercise}
            cheatDays={cheatDays}
            cheatCountdown={cheatCountdown}
            onToggleCheatDay={handleToggleCheatDay}
            logs={logs}
            targets={targets}
            calorieStatus={calorieStatus}
            statusBanner={statusBanner}
            nutrientMode={profile.nutrientMode}
            yesterdayRecap={yesterdayRecap}
            yesterdayDismissed={dismissedYesterdayDate === todayDate}
            onDismissYesterday={handleDismissYesterday}
            monthlyReminder={monthlyReminder}
            reminderDismissed={dismissedReminderDate === todayDate}
            onDismissReminder={handleDismissReminder}
            onGoToTrends={() => setActiveTab('trends')}
            onInspectNutrient={handleInspectNutrient}
            allFoods={allFoods}
            onEditFoodInLibrary={handleEditFoodInLibrary}
            onUpdateLog={handleUpdateLog}
            onDeleteLog={handleDeleteLog}
            onGoToLog={openLogTab}
            onEditMicroTargets={handleOpenMicroSettings}
          />
        )}

        <div style={{ display: activeTab === 'log' ? 'contents' : 'none' }}>
          <LogMealTab
            key={logSessionKey}
            selectedDate={selectedDate}
            allFoods={allFoods}
            mealCombos={mealCombos}
            categories={foodCategories}
            foodLastUsed={foodLastUsed}
            nutrientMode={profile.nutrientMode}
            aiSettings={aiSettings}
            onAddLogs={handleAddLogs}
            onSaveFoodItem={handleSaveFoodItem}
            onMarkComboUsed={handleMarkComboUsed}
            onGoToComboLibrary={handleOpenComboLibrary}
            onAIStatusChange={handleLogAIStatusChange}
            onGoToSettings={() => setActiveTab('settings')}
            onGoToDashboard={() => setActiveTab('dashboard')}
          />
        </div>

        {activeTab === 'stats' && (
          <StatsTab
            selectedDate={selectedDate}
            logs={logs}
            dailyExercises={dailyExercises}
            cheatDays={cheatDays}
            profile={profile}
            allFoods={allFoods}
            presetNutrientKey={statsNav.nutrientKey}
            presetDaysCount={statsNav.daysCount}
            presetSeq={statsNav.seq}
          />
        )}

        {activeTab === 'trends' && (
          <TrendsTab
            selectedDate={selectedDate}
            todayDate={todayDate}
            logs={logs}
            dailyExercises={dailyExercises}
            cheatDays={cheatDays}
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
            cheatDays={cheatDays}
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
            mealCombos={mealCombos}
            categories={foodCategories}
            foodLastUsed={foodLastUsed}
            hiddenPresetCount={hiddenPresets.length}
            autoEditFoodId={libraryEditNav.foodId}
            autoEditSeq={libraryEditNav.seq}
            initialSubTab={librarySubTabNav.subTab}
            initialSubTabSeq={librarySubTabNav.seq}
            onSaveFoodItem={handleSaveFoodItem}
            onDeleteFood={handleDeleteFood}
            onRestoreHiddenPresets={handleRestoreHiddenPresets}
            onSaveMealCombo={handleSaveMealCombo}
            onDeleteMealCombo={handleDeleteMealCombo}
          />
        )}

        {activeTab === 'settings' && (
          <ProfileSettingsTab
            profile={profile}
            targets={targets}
            aiSettings={aiSettings}
            categories={foodCategories}
            focusMicroSignal={microSettingsSeq}
            onUpdateProfile={handleUpdateProfile}
            onUpdateAISettings={handleUpdateAISettings}
            onUpdateCategories={handleUpdateCategories}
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
          style={{ position: 'relative' }}
          onClick={openLogTab}
        >
          <Camera size={19} />
          <span>记一餐</span>
          {activeTab !== 'log' &&
            (logAiStatus.loading || logAiStatus.ready || logAiStatus.hasDraft) && (
              <span
                className={`nav-ai-dot ${logAiStatus.loading ? 'pulsing' : ''}`}
                aria-label="有进行中或未确认的 AI 估重"
              />
            )}
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'stats' ? 'active' : ''}`}
          onClick={() => setActiveTab('stats')}
        >
          <PieChart size={19} />
          <span>统计</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'trends' ? 'active' : ''}`}
          onClick={() => setActiveTab('trends')}
        >
          <TrendingUp size={19} />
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
