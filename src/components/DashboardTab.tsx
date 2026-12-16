import { useMemo, useState } from 'react';
import {
  BellRing,
  Calendar,
  CalendarClock,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  Edit3,
  PartyPopper,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import type { CalorieStatusLevel, CheatDayCountdown } from '../data/statusMessages';
import type {
  DailyExercise,
  DailyTargets,
  ExerciseEntry,
  FoodItem,
  FoodLogEntry,
  LogInputMode,
  MealType,
  NutrientKey,
  NutrientMode,
  NutrientValues
} from '../types/nutrition';
import {
  EXERCISE_OPTIONS,
  MEAL_OPTIONS,
  MINERAL_NUTRIENT_KEYS,
  NUTRIENT_METADATA,
  SIMPLE_NUTRIENT_KEYS,
  VITAMIN_NUTRIENT_KEYS,
  calculateEntryAutoBurn,
  calculateEntryBurn,
  convertPerServingToPer100g,
  createEmptyNutrients,
  formatNutrientValue,
  getTodayDateStr,
  getVisibleNutrientKeys,
  normalizeExerciseEntries,
  scaleNutrients,
  shiftDateStr,
  sumNutrients,
  summarizeDailyExercise,
  updateFoodLogEntryPortion
} from '../utils/nutrition';
import type { MonthlyReminderInfo, YesterdayRecap } from '../utils/trends';
import { NumericInput } from './NumericInput';

interface DashboardTabProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  weightKg: number;
  exercise: DailyExercise;
  onUpdateExercise: (next: DailyExercise) => void;
  cheatDays: Record<string, boolean>;
  cheatCountdown: CheatDayCountdown;
  onToggleCheatDay: (enabled: boolean) => void;
  logs: FoodLogEntry[];
  targets: DailyTargets;
  calorieStatus: CalorieStatusLevel;
  statusBanner: { title: string; text: string };
  nutrientMode: NutrientMode;
  yesterdayRecap: YesterdayRecap;
  yesterdayDismissed: boolean;
  onDismissYesterday: () => void;
  monthlyReminder: MonthlyReminderInfo;
  reminderDismissed: boolean;
  onDismissReminder: () => void;
  onGoToTrends: () => void;
  onInspectNutrient: (key: NutrientKey) => void;
  allFoods: FoodItem[];
  onEditFoodInLibrary: (foodId: string) => void;
  onUpdateLog: (updated: FoodLogEntry) => void;
  onDeleteLog: (id: string) => void;
  onGoToLog: () => void;
  onEditMicroTargets: () => void;
}

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getWeekDates(dateStr: string): string[] {
  const dow = (parseDate(dateStr).getDay() + 6) % 7;
  const monday = shiftDateStr(dateStr, -dow);
  return Array.from({ length: 7 }, (_, i) => shiftDateStr(monday, i));
}

function formatDateTitle(dateStr: string): { title: string; week: string } {
  const dt = parseDate(dateStr);
  const dow = (dt.getDay() + 6) % 7;
  return { title: `${dt.getMonth() + 1}月${dt.getDate()}日`, week: `周${WEEK_LABELS[dow]}` };
}

function ProgressBar({
  value,
  max,
  color,
  isUpperLimit
}: {
  value: number;
  max: number;
  color: string;
  isUpperLimit?: boolean;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const barColor = isUpperLimit && value > max ? 'var(--danger)' : color;
  return (
    <div className="progress-track">
      <div className="progress-fill" style={{ width: `${pct}%`, background: barColor }} />
    </div>
  );
}

function CalorieRing({ value, max }: { value: number; max: number }) {
  const size = 132;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eceee8" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dashoffset 0.4s ease, stroke 0.25s ease' }}
      />
    </svg>
  );
}

export function DashboardTab({
  selectedDate,
  onChangeDate,
  weightKg,
  exercise,
  onUpdateExercise,
  cheatDays,
  cheatCountdown,
  onToggleCheatDay,
  logs,
  targets,
  calorieStatus,
  statusBanner,
  nutrientMode,
  yesterdayRecap,
  yesterdayDismissed,
  onDismissYesterday,
  monthlyReminder,
  reminderDismissed,
  onDismissReminder,
  onGoToTrends,
  onInspectNutrient,
  allFoods,
  onEditFoodInLibrary,
  onUpdateLog,
  onDeleteLog,
  onGoToLog,
  onEditMicroTargets
}: DashboardTabProps) {
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const [inspectDetail, setInspectDetail] = useState<{
    entry: FoodLogEntry;
    food: FoodItem | null;
  } | null>(null);
  const [detailBasis, setDetailBasis] = useState<'entry' | 'serving' | '100g'>('entry');
  const [editingEntry, setEditingEntry] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftMealType, setDraftMealType] = useState<MealType>('lunch');
  const [draftInputMode, setDraftInputMode] = useState<LogInputMode>('grams');
  const [draftQuantity, setDraftQuantity] = useState<number>(100);
  const [draftTotalGrams, setDraftTotalGrams] = useState<number>(100);
  const [draftNutrients, setDraftNutrients] = useState<NutrientValues>(() => createEmptyNutrients());
  const [draftPer100gRef, setDraftPer100gRef] = useState<NutrientValues>(() => createEmptyNutrients());
  const [showAllDraftMicro, setShowAllDraftMicro] = useState(false);

  const findMatchedFood = (entry: FoodLogEntry): FoodItem | undefined => {
    if (entry.foodItemId) {
      const byId = allFoods.find((f) => f.id === entry.foodItemId);
      if (byId) return byId;
    }
    const cleanName = entry.foodName.trim();
    return allFoods.find((f) => f.name.trim() === cleanName);
  };

  const openEntryDetail = (entry: FoodLogEntry, food: FoodItem | null) => {
    const per100gRef =
      entry.totalGrams > 0
        ? convertPerServingToPer100g(entry.nutrients, entry.totalGrams)
        : (food?.per100g ?? createEmptyNutrients());
    setDetailBasis('entry');
    setEditingEntry(false);
    setShowAllDraftMicro(false);
    setInspectDetail({ entry, food });
    setDraftName(entry.foodName);
    setDraftMealType(entry.mealType);
    setDraftInputMode(entry.inputMode);
    setDraftQuantity(entry.inputMode === 'servings' ? entry.quantity : entry.totalGrams);
    setDraftTotalGrams(entry.totalGrams);
    setDraftNutrients({ ...entry.nutrients });
    setDraftPer100gRef(per100gRef);
  };

  const handleChangeDraftPortion = (nextMode: LogInputMode, nextVal: number) => {
    if (!inspectDetail) return;
    const res = updateFoodLogEntryPortion(inspectDetail.entry, nextMode, nextVal, draftPer100gRef);
    setDraftInputMode(res.inputMode);
    setDraftQuantity(res.quantity);
    setDraftTotalGrams(res.totalGrams);
    setDraftNutrients(res.nutrients);
  };

  const handleSaveEditedEntry = () => {
    if (!inspectDetail) return;
    const cleanName = draftName.trim() || inspectDetail.entry.foodName;
    const updatedEntry: FoodLogEntry = {
      ...inspectDetail.entry,
      foodName: cleanName,
      mealType: draftMealType,
      inputMode: draftInputMode,
      quantity: draftQuantity,
      totalGrams: draftTotalGrams,
      nutrients: draftNutrients
    };
    onUpdateLog(updatedEntry);
    setInspectDetail({ entry: updatedEntry, food: inspectDetail.food });
    setEditingEntry(false);
    setDetailBasis('entry');
  };

  const detailNutrients = useMemo(() => {
    if (!inspectDetail) return null;
    if (detailBasis === 'entry') return inspectDetail.entry.nutrients;
    const base100g =
      inspectDetail.food?.per100g ??
      convertPerServingToPer100g(inspectDetail.entry.nutrients, inspectDetail.entry.totalGrams);
    if (detailBasis === '100g') return base100g;
    return scaleNutrients(base100g, inspectDetail.entry.gramsPerServing || inspectDetail.entry.totalGrams);
  }, [inspectDetail, detailBasis]);

  const detailVisibleKeys = useMemo(
    () => getVisibleNutrientKeys(nutrientMode),
    [nutrientMode]
  );

  const todayStr = getTodayDateStr();
  const isToday = selectedDate === todayStr;
  const { title: dateTitle, week: dateWeek } = formatDateTitle(selectedDate);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const datesWithLogs = useMemo(() => new Set(logs.map((l) => l.date)), [logs]);

  const dayLogs = logs.filter((item) => item.date === selectedDate);
  const total = sumNutrients(dayLogs.map((item) => item.nutrients));

  const target = targets.nutrients.calories;
  const remaining = Math.round(target - total.calories);
  const pct = target > 0 ? Math.round((total.calories / target) * 100) : 0;
  const dailyActivity = Math.max(0, targets.baseBurn - targets.bmr);

  const exerciseEntries = useMemo(() => normalizeExerciseEntries(exercise), [exercise]);
  const exSummary = useMemo(
    () => summarizeDailyExercise(weightKg, exercise),
    [weightKg, exercise]
  );

  const commitExerciseEntries = (nextEntries: ExerciseEntry[]) => {
    if (nextEntries.length === 0) {
      onUpdateExercise({
        ...exercise,
        exercised: false,
        items: []
      });
      return;
    }
    const first = nextEntries[0];
    const totalMins = nextEntries.reduce((sum, e) => sum + Math.max(0, e.durationMinutes || 0), 0);
    onUpdateExercise({
      exercised: true,
      exerciseType: first.exerciseType,
      durationMinutes: totalMins,
      customCalories: nextEntries.length === 1 ? first.customCalories : undefined,
      items: nextEntries
    });
  };

  const mineralMeta = NUTRIENT_METADATA.filter((item) => item.group === 'mineral');
  const vitaminMeta = NUTRIENT_METADATA.filter((item) => item.group === 'vitamin');

  const renderNutrientCell = (key: NutrientKey, color: string) => {
    const meta = NUTRIENT_METADATA.find((item) => item.key === key)!;
    const current = total[key];
    const goal = targets.nutrients[key];
    return (
      <button
        key={key}
        type="button"
        className="nutrient-row clickable-row"
        onClick={() => onInspectNutrient(key)}
      >
        <div className="nutrient-row-head">
          <span>{meta.label.replace('（建议上限）', '')}</span>
          <span className="nutrient-row-val">
            {formatNutrientValue(key, current)}
            <span style={{ color: 'var(--muted)', fontWeight: 500 }}>
              {' '}
              / {formatNutrientValue(key, goal)}
              {meta.unit}
            </span>
          </span>
        </div>
        <ProgressBar value={current} max={goal} color={color} isUpperLimit={meta.isUpperLimit} />
      </button>
    );
  };

  const macros: { key: 'protein' | 'carbs' | 'fat'; label: string; color: string }[] = [
    { key: 'protein', label: '蛋白质', color: 'var(--protein)' },
    { key: 'carbs', label: '碳水', color: 'var(--carbs)' },
    { key: 'fat', label: '脂肪', color: 'var(--fat)' }
  ];

  return (
    <>
      {/* 紧凑单行日历条（点击日期可展开/收起本周日历） */}
      <section className="card compact-date-card">
        <div className="compact-date-row">
          <button
            type="button"
            className="icon-btn compact-icon-btn"
            aria-label="前一天"
            onClick={() => onChangeDate(shiftDateStr(selectedDate, -1))}
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            className="compact-date-trigger"
            onClick={() => setCalendarExpanded((v) => !v)}
          >
            <Calendar size={14} color="var(--accent-ink)" />
            <span className="compact-date-text">
              {dateTitle} {dateWeek}
            </span>
            {isToday && <span className="today-tag">今天</span>}
            {calendarExpanded ? <ChevronUp size={14} color="var(--muted)" /> : <ChevronDown size={14} color="var(--muted)" />}
          </button>

          <button
            type="button"
            className="icon-btn compact-icon-btn"
            aria-label="后一天"
            onClick={() => onChangeDate(shiftDateStr(selectedDate, 1))}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {calendarExpanded && (
          <div className="week-strip" style={{ marginTop: 10 }}>
            {weekDates.map((d, i) => {
              const cls = [
                'day-cell',
                d === selectedDate ? 'selected' : '',
                d === todayStr ? 'is-today' : '',
                datesWithLogs.has(d) ? 'has-log' : '',
                cheatDays[d] ? 'is-cheat' : '',
                d > todayStr ? 'is-future' : ''
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={d}
                  type="button"
                  className={cls}
                  onClick={() => {
                    onChangeDate(d);
                    setCalendarExpanded(false);
                  }}
                >
                  <span className="day-week">{WEEK_LABELS[i]}</span>
                  <span className="day-num">{Number(d.slice(8))}</span>
                  <span className="day-dot" />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 首屏核心 1：热量预算（总热量 + 三大营养素） */}
      <section className="card" style={{ padding: '14px 15px' }}>
        <div className="card-header" style={{ marginBottom: 8 }}>
          <span className="section-label">今日热量预算 · 已达 {pct}%</span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {cheatCountdown.isCheatDay && <span className="tag tag-cheat">放纵餐日</span>}
            {targets.isCustomOverride && <span className="tag tag-custom">已按微调目标</span>}
          </div>
        </div>

        <div className={`status-banner status-${calorieStatus}`} style={{ padding: '8px 10px', fontSize: 12.5 }}>
          <Sparkles size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>{statusBanner.title}：</strong>
            {statusBanner.text}
          </div>
        </div>

        {cheatCountdown.enabled && !cheatCountdown.isCheatDay && (
          <div className="cheat-countdown-bar">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <PartyPopper size={14} color="#6b4ec7" />
              <span>{cheatCountdown.message}</span>
            </span>
            {cheatCountdown.canCheatToday && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ minHeight: 28, padding: '2px 10px', fontSize: 11.5 }}
                onClick={() => onToggleCheatDay(true)}
              >
                设为放纵日
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          className="hero-top clickable-hero"
          aria-label="查看今日热量来源统计"
          onClick={() => onInspectNutrient('calories')}
        >
          <div className="ring-wrap">
            <CalorieRing value={total.calories} max={target} />
            <div className="ring-center">
              <span
                className="ring-num"
                style={{ fontSize: 27, color: remaining < 0 ? 'var(--danger)' : 'var(--ink)' }}
              >
                {Math.abs(remaining)}
              </span>
              <span className="ring-cap">{remaining >= 0 ? '还可摄入 kcal' : '已超出 kcal'}</span>
              <span className="ring-tap-hint">点击看占比 ›</span>
            </div>
          </div>

          <div className="stat-list">
            <div className="stat">
              <span className="stat-label">目标</span>
              <span className="stat-val">
                {target}
                <small>kcal</small>
              </span>
            </div>
            <div className="stat">
              <span className="stat-label">已摄入</span>
              <span className="stat-val">
                {Math.round(total.calories)}
                <small>kcal</small>
              </span>
            </div>
            <div className="stat">
              <span className="stat-label">运动消耗</span>
              <span className="stat-val" style={{ color: 'var(--accent-ink)' }}>
                +{targets.exerciseBurn}
                <small>kcal</small>
              </span>
            </div>
          </div>
        </button>

        <div className="macro-grid" style={{ marginTop: 10 }}>
          {macros.map((m) => (
            <button
              key={m.key}
              type="button"
              className="macro-box clickable-macro"
              aria-label={`查看今日${m.label}统计`}
              onClick={() => onInspectNutrient(m.key)}
            >
              <span className="macro-name">
                <span className="dot" style={{ background: m.color }} />
                {m.label}
                <span className="macro-arrow">›</span>
              </span>
              <span className="macro-val">
                {formatNutrientValue(m.key, total[m.key])}
                <small> / {targets.nutrients[m.key]}g</small>
              </span>
              <ProgressBar value={total[m.key]} max={targets.nutrients[m.key]} color={m.color} />
            </button>
          ))}
        </div>

        <div className="nutrient-grid-2" style={{ marginTop: 10 }}>
          {renderNutrientCell('fiber', 'var(--fiber)')}
          {renderNutrientCell('sodium', 'var(--sodium)')}
        </div>

        <div className="formula" style={{ marginTop: 10 }}>
          <span>总消耗</span>
          <span className="f-item">基础代谢 {targets.bmr}</span>+
          <span className="f-item">日常 {dailyActivity}</span>+
          <span className="f-item">运动 {targets.exerciseBurn}</span>=
          <span className="f-total">{targets.tdee} kcal</span>
        </div>
      </section>

      {/* 首屏核心 2：独立「记一餐」快捷跳转卡片 */}
      <button type="button" className="card quick-log-card" onClick={onGoToLog}>
        <div className="quick-log-left">
          <span className="quick-log-icon">
            <Camera size={21} />
          </span>
          <div>
            <div className="quick-log-title">记一餐</div>
            <div className="quick-log-sub">
              选餐别 · 拍照 AI 估重或从食物库记份量（今日已记 {dayLogs.length} 项）
            </div>
          </div>
        </div>
        <span className="quick-log-cta">
          <Plus size={15} />
          去记录
        </span>
      </button>

      {/* 昨日饮食回顾（当天首次打开提示，点不再提醒当天隐藏） */}
      {!yesterdayDismissed && (
        <section className="card yesterday-card">
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', gap: 10, minWidth: 0, flex: 1 }}>
              <span className="icon-chip accent">
                <CalendarClock size={17} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{yesterdayRecap.headline}</div>
                <div className="muted-text" style={{ marginTop: 3, color: 'var(--ink-2)' }}>
                  {yesterdayRecap.detail}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ flexShrink: 0 }}
              onClick={onDismissYesterday}
            >
              不再提醒
            </button>
          </div>
        </section>
      )}

      {monthlyReminder.shouldRemind && !reminderDismissed && (
        <section className="alert alert-warn" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <BellRing size={15} />
            {monthlyReminder.title}
          </div>
          <div>{monthlyReminder.description}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={onGoToTrends}>
              去导出月报
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onDismissReminder}>
              今日不再提示
            </button>
          </div>
        </section>
      )}

      {/* 今日运动（支持同一天添加多条运动，消耗自动累加） */}
      <section className="card">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
            <span className={`icon-chip ${exercise.exercised ? 'accent' : ''}`}>
              <Dumbbell size={17} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="card-title">今日运动</div>
              <div className="muted-text">
                {exSummary.exercised
                  ? `${
                      exSummary.entries.length > 1
                        ? `共 ${exSummary.entries.length} 项（${exSummary.summaryLabel}）`
                        : exSummary.summaryLabel
                    } · ${exSummary.totalMinutes} 分钟 · 消耗 ${targets.exerciseBurn} kcal`
                  : '开启后计入今日总消耗（可记多项）'}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={exercise.exercised}
            aria-label="今天是否运动"
            className={`switch ${exercise.exercised ? 'on' : ''}`}
            onClick={() => {
              if (exercise.exercised) {
                onUpdateExercise({ ...exercise, exercised: false });
              } else if (Array.isArray(exercise.items) && exercise.items.length > 0) {
                commitExerciseEntries(exercise.items);
              } else {
                commitExerciseEntries([
                  {
                    id: `ex-${Date.now()}-0`,
                    exerciseType: exercise.exerciseType || 'strength',
                    durationMinutes: exercise.durationMinutes > 0 ? exercise.durationMinutes : 45,
                    customCalories: exercise.customCalories
                  }
                ]);
              }
            }}
          >
            <span className="switch-knob" />
          </button>
        </div>

        {exercise.exercised && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
            {exerciseEntries.map((entry, idx) => {
              const entryAutoBurn = calculateEntryAutoBurn(weightKg, entry);
              const entryEffectiveBurn = calculateEntryBurn(weightKg, entry);
              const entryLabel =
                EXERCISE_OPTIONS.find((o) => o.value === entry.exerciseType)?.label ?? '运动';
              const updateThisEntry = (patch: Partial<ExerciseEntry>) => {
                const next = exerciseEntries.map((item, i) =>
                  i === idx ? { ...item, ...patch } : item
                );
                commitExerciseEntries(next);
              };

              return (
                <div
                  key={entry.id || idx}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    padding: exerciseEntries.length > 1 ? '10px 12px' : 0,
                    borderRadius: exerciseEntries.length > 1 ? 12 : 0,
                    border: exerciseEntries.length > 1 ? '1px solid var(--line)' : 'none',
                    background: exerciseEntries.length > 1 ? '#fafbf9' : 'transparent'
                  }}
                >
                  {exerciseEntries.length > 1 && (
                    <div className="row-between">
                      <span className="field-label" style={{ color: 'var(--ink)' }}>
                        项目 {idx + 1}：{entryLabel}（{entryEffectiveBurn} kcal）
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 6px', fontSize: 12, color: 'var(--danger)' }}
                        onClick={() =>
                          commitExerciseEntries(exerciseEntries.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 size={13} />
                        移除
                      </button>
                    </div>
                  )}

                  <div className="chip-scroll">
                    {EXERCISE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`chip ${entry.exerciseType === opt.value ? 'active' : ''}`}
                        onClick={() => updateThisEntry({ exerciseType: opt.value })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="field-label" style={{ flexShrink: 0 }}>
                      时长
                    </span>
                    <NumericInput
                      min={1}
                      max={600}
                      emptyFallback={30}
                      ariaLabel={`运动项目${idx + 1}时长`}
                      style={{ width: 84, textAlign: 'center', fontWeight: 700, padding: '8px 6px' }}
                      value={entry.durationMinutes}
                      onValueChange={(v) =>
                        updateThisEntry({ durationMinutes: Math.round(v ?? 0) })
                      }
                    />
                    <span className="muted-text" style={{ flexShrink: 0 }}>
                      分钟
                    </span>
                    <div className="chip-scroll" style={{ flex: 1 }}>
                      {[20, 30, 45, 60].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          className={`chip ${entry.durationMinutes === mins ? 'active' : ''}`}
                          onClick={() => updateThisEntry({ durationMinutes: mins })}
                        >
                          {mins}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div className="row-between">
                      <span className="field-label">
                        指定该项消耗热量（kcal，留空按体重与时长自动算）
                      </span>
                      {entry.customCalories !== undefined && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '4px 8px', fontSize: 12 }}
                          onClick={() => updateThisEntry({ customCalories: undefined })}
                        >
                          恢复自动 ({entryAutoBurn} kcal)
                        </button>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <NumericInput
                        allowEmpty
                        min={0}
                        max={5000}
                        ariaLabel={`指定运动项目${idx + 1}消耗热量`}
                        placeholder={`留空自动计算（约 ${entryAutoBurn} kcal）`}
                        style={{ fontWeight: 700 }}
                        value={entry.customCalories}
                        onValueChange={(v) =>
                          updateThisEntry({
                            customCalories:
                              v === undefined ? undefined : Math.max(0, Math.round(v))
                          })
                        }
                      />
                      <span className="muted-text" style={{ flexShrink: 0 }}>
                        kcal
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              className="btn btn-outline btn-sm btn-block"
              onClick={() => {
                const lastType = exerciseEntries[exerciseEntries.length - 1]?.exerciseType;
                const nextType = lastType === 'strength' ? 'jogging' : 'strength';
                commitExerciseEntries([
                  ...exerciseEntries,
                  {
                    id: `ex-${Date.now()}-${exerciseEntries.length}`,
                    exerciseType: nextType,
                    durationMinutes: 30
                  }
                ]);
              }}
            >
              <Plus size={14} />
              添加另一项运动
            </button>
          </div>
        )}
      </section>

      {/* 今日放纵餐开关卡片 */}
      <section className="card">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
            <span className={`icon-chip ${cheatCountdown.isCheatDay ? 'cheat' : ''}`}>
              <PartyPopper size={17} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="card-title">今日放纵餐</div>
              <div className="muted-text">{cheatCountdown.message}</div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cheatCountdown.isCheatDay}
            aria-label="今天是否设为放纵餐"
            className={`switch ${cheatCountdown.isCheatDay ? 'on' : ''}`}
            onClick={() => onToggleCheatDay(!cheatCountdown.isCheatDay)}
          >
            <span className="switch-knob" />
          </button>
        </div>
      </section>

      {/* 完整模式微营养素 */}
      {nutrientMode === 'full' && (
        <section className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="section-label">微量营养素</span>
              {targets.isMicroOverride && <span className="tag tag-custom">已改建议量</span>}
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ minHeight: 28, padding: '2px 10px', fontSize: 12 }}
              onClick={onEditMicroTargets}
            >
              <SlidersHorizontal size={12} />
              改建议量
            </button>
          </div>
          <div className="muted-text" style={{ marginTop: -4, marginBottom: 10 }}>
            点击单项可查看来源占比与推荐缺口
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div className="field-label" style={{ marginBottom: 8 }}>
                矿物质
              </div>
              <div className="nutrient-grid-2">
                {mineralMeta.map((meta) => renderNutrientCell(meta.key, '#3d8fd1'))}
              </div>
            </div>
            <div className="divider" />
            <div>
              <div className="field-label" style={{ marginBottom: 8 }}>
                维生素
              </div>
              <div className="nutrient-grid-2">
                {vitaminMeta.map((meta) => renderNutrientCell(meta.key, 'var(--carbs)'))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 饮食记录 */}
      <section className="card">
        <div className="card-header">
          <span className="section-label">今日饮食明细</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={onGoToLog}>
            <Plus size={15} />
            记一餐
          </button>
        </div>

        {dayLogs.length === 0 ? (
          <div className="empty-state">
            <p>这一天还没有记录，点击上方「记一餐」开始吧</p>
          </div>
        ) : (
          <div>
            {MEAL_OPTIONS.map((meal) => {
              const mealLogs = dayLogs.filter((item) => item.mealType === meal.value);
              if (mealLogs.length === 0) return null;
              const mealCal = Math.round(
                mealLogs.reduce((acc, item) => acc + item.nutrients.calories, 0)
              );
              return (
                <div key={meal.value} className="meal-group">
                  <div className="meal-header">
                    <span>{meal.label}</span>
                    <span className="meal-kcal">{mealCal} kcal</span>
                  </div>
                  {mealLogs.map((entry) => {
                    const matchedFood = findMatchedFood(entry);
                    return (
                      <div
                        key={entry.id}
                        className="log-item log-item-clickable"
                        onClick={() => openEntryDetail(entry, matchedFood ?? null)}
                      >
                        {entry.imageThumb ? (
                          <img src={entry.imageThumb} alt={entry.foodName} className="log-thumb" />
                        ) : (
                          <span className="log-avatar">{entry.foodName.slice(0, 1)}</span>
                        )}
                        <div className="log-info">
                          <div className="log-name">
                            {entry.foodName}{' '}
                            {entry.source === 'ai' && <span className="tag tag-ai">AI</span>}
                            {entry.source === 'custom' && (
                              <span className="tag tag-custom">自定义</span>
                            )}
                          </div>
                          <div className="log-meta">
                            {entry.inputMode === 'servings'
                              ? `${entry.quantity}${entry.servingLabel} · ${entry.totalGrams}g`
                              : `${entry.totalGrams}g`}
                            {'  ·  '}蛋 {entry.nutrients.protein} · 碳 {entry.nutrients.carbs} · 脂{' '}
                            {entry.nutrients.fat}
                          </div>
                        </div>
                        <div className="log-kcal">
                          {Math.round(entry.nutrients.calories)}
                          <small>kcal</small>
                        </div>
                        <button
                          type="button"
                          className="ghost-btn"
                          aria-label={`删除${entry.foodName}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteLog(entry.id);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 食物记录详情 / 就地编辑弹窗（点击今日饮食明细任意条目展示） */}
      {inspectDetail && detailNutrients && (
        <div
          className="detail-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${inspectDetail.entry.foodName}详情`}
          onClick={() => {
            setInspectDetail(null);
            setEditingEntry(false);
          }}
        >
          <section
            className="card detail-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header" style={{ marginBottom: 4 }}>
              <div style={{ minWidth: 0 }}>
                <h3 className="card-title">
                  {editingEntry ? `编辑记录：${inspectDetail.entry.foodName}` : inspectDetail.entry.foodName}
                  {inspectDetail.entry.source === 'ai' ? (
                    <span className="tag tag-ai">AI</span>
                  ) : inspectDetail.food?.isCustom ? (
                    <span className="tag tag-custom">自定义</span>
                  ) : inspectDetail.food ? (
                    <span className="tag">内置</span>
                  ) : null}
                </h3>
                <div className="muted-text" style={{ marginTop: 2 }}>
                  {inspectDetail.food ? `${inspectDetail.food.category} · ` : '本次独立记录 · '}
                  1{inspectDetail.entry.servingLabel}={inspectDetail.entry.gramsPerServing}g ·{' '}
                  {nutrientMode === 'full' ? '完整营养' : '精简健身'}模式
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="关闭详情"
                onClick={() => {
                  setInspectDetail(null);
                  setEditingEntry(false);
                }}
              >
                <X size={16} />
              </button>
            </div>

            {editingEntry ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div className="alert alert-info" style={{ padding: '8px 10px', fontSize: 12 }}>
                  只修改<strong>这一条记录</strong>，不会改动食物库中的预设。
                </div>

                <div className="field">
                  <label className="field-label">食物名称</label>
                  <input
                    className="input"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="输入食物名称"
                  />
                </div>

                <div className="field">
                  <label className="field-label">所属餐别</label>
                  <div className="chip-scroll">
                    {MEAL_OPTIONS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        className={`chip ${draftMealType === m.value ? 'active' : ''}`}
                        onClick={() => setDraftMealType(m.value)}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="seg-tabs">
                  <button
                    type="button"
                    className={`seg-btn ${draftInputMode === 'servings' ? 'active' : ''}`}
                    onClick={() => {
                      const perSrv = inspectDetail.entry.gramsPerServing > 0
                        ? inspectDetail.entry.gramsPerServing
                        : 100;
                      const nextServings = Math.max(
                        0.1,
                        Math.round((draftTotalGrams / perSrv) * 100) / 100
                      );
                      handleChangeDraftPortion('servings', nextServings);
                    }}
                  >
                    按数量（{inspectDetail.entry.servingLabel}）
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${draftInputMode === 'grams' ? 'active' : ''}`}
                    onClick={() => handleChangeDraftPortion('grams', draftTotalGrams)}
                  >
                    按克数（g）
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="row-between">
                    <span className="field-label">
                      {draftInputMode === 'servings'
                        ? `数量（${inspectDetail.entry.servingLabel}），折合 ${draftTotalGrams}g`
                        : '总重量（g）'}
                    </span>
                    <span className="muted-text">改分量会按原密度重算营养</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {draftInputMode === 'servings' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          handleChangeDraftPortion('servings', Math.max(0.5, Number((draftQuantity - 0.5).toFixed(2))))
                        }
                      >
                        -0.5
                      </button>
                    )}
                    <NumericInput
                      min={0.1}
                      emptyFallback={draftInputMode === 'servings' ? 1 : 100}
                      ariaLabel="编辑记录分量"
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      value={draftQuantity}
                      onValueChange={(v) => {
                        if (typeof v === 'number' && v > 0) {
                          handleChangeDraftPortion(draftInputMode, v);
                        }
                      }}
                    />
                    <span style={{ fontWeight: 700, minWidth: 24 }}>
                      {draftInputMode === 'servings' ? inspectDetail.entry.servingLabel : 'g'}
                    </span>
                    {draftInputMode === 'servings' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          handleChangeDraftPortion('servings', Number((draftQuantity + 0.5).toFixed(2)))
                        }
                      >
                        +0.5
                      </button>
                    )}
                  </div>
                </div>

                <div className="divider" />

                <div className="row-between">
                  <span className="field-label">本次实际营养素（可直接微调）</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '2px 6px', fontSize: 11.5 }}
                    onClick={() => setShowAllDraftMicro((v) => !v)}
                  >
                    {showAllDraftMicro ? '收起微元素' : '展开 12 项微元素'}
                  </button>
                </div>

                <div className="row-2">
                  {(showAllDraftMicro
                    ? [
                        ...SIMPLE_NUTRIENT_KEYS,
                        ...MINERAL_NUTRIENT_KEYS,
                        ...VITAMIN_NUTRIENT_KEYS
                      ]
                    : SIMPLE_NUTRIENT_KEYS
                  ).map((key) => {
                    const meta = NUTRIENT_METADATA.find((item) => item.key === key)!;
                    return (
                      <div className="field" key={key}>
                        <label className="field-label">
                          {meta.label.replace('（建议上限）', '')} ({meta.unit})
                        </label>
                        <NumericInput
                          min={0}
                          emptyFallback={0}
                          ariaLabel={`编辑${meta.label}`}
                          value={draftNutrients[key]}
                          onValueChange={(v) => {
                            const nextVal = Math.max(0, v ?? 0);
                            const nextNutrients = { ...draftNutrients, [key]: nextVal };
                            setDraftNutrients(nextNutrients);
                            if (draftTotalGrams > 0) {
                              setDraftPer100gRef(
                                convertPerServingToPer100g(nextNutrients, draftTotalGrams)
                              );
                            }
                          }}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="row-2" style={{ marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSaveEditedEntry}
                  >
                    保存这条记录
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setEditingEntry(false)}
                  >
                    取消
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="seg-tabs seg-tabs-3">
                  <button
                    type="button"
                    className={`seg-btn ${detailBasis === 'entry' ? 'active' : ''}`}
                    onClick={() => setDetailBasis('entry')}
                  >
                    本次 ({inspectDetail.entry.totalGrams}g)
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${detailBasis === 'serving' ? 'active' : ''}`}
                    onClick={() => setDetailBasis('serving')}
                  >
                    每1{inspectDetail.entry.servingLabel} ({inspectDetail.entry.gramsPerServing}g)
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${detailBasis === '100g' ? 'active' : ''}`}
                    onClick={() => setDetailBasis('100g')}
                  >
                    每 100g
                  </button>
                </div>

                <div className="detail-nutrient-grid">
                  {detailVisibleKeys.map((key) => {
                    const meta = NUTRIENT_METADATA.find((item) => item.key === key)!;
                    return (
                      <div key={key} className="detail-nutrient-cell">
                        <span className="muted-text">{meta.label.replace('（建议上限）', '')}</span>
                        <strong>
                          {formatNutrientValue(key, detailNutrients[key])} {meta.unit}
                        </strong>
                      </div>
                    );
                  })}
                </div>

                {inspectDetail.food?.note && (
                  <div className="muted-text">预设备注：{inspectDetail.food.note}</div>
                )}
                {inspectDetail.entry.aiNotes && (
                  <div className="muted-text">估重说明：{inspectDetail.entry.aiNotes}</div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={() => {
                      openEntryDetail(inspectDetail.entry, inspectDetail.food);
                      setEditingEntry(true);
                    }}
                  >
                    <Edit3 size={15} />
                    编辑这条记录（仅改这次）
                  </button>
                  <div className={inspectDetail.food ? 'row-2' : undefined}>
                    {inspectDetail.food && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => {
                          const targetId = inspectDetail.food!.id;
                          setInspectDetail(null);
                          onEditFoodInLibrary(targetId);
                        }}
                      >
                        去食物库改预设
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary btn-block"
                      onClick={() => setInspectDetail(null)}
                    >
                      关闭
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
