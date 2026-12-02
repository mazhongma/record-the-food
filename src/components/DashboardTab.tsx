import { useMemo } from 'react';
import {
  BellRing,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Plus,
  Sparkles,
  Trash2
} from 'lucide-react';
import type { CalorieStatusLevel } from '../data/statusMessages';
import type {
  DailyExercise,
  DailyTargets,
  FoodLogEntry,
  NutrientKey,
  NutrientMode
} from '../types/nutrition';
import {
  EXERCISE_OPTIONS,
  MEAL_OPTIONS,
  NUTRIENT_METADATA,
  formatNutrientValue,
  getTodayDateStr,
  shiftDateStr,
  sumNutrients
} from '../utils/nutrition';
import type { MonthlyReminderInfo, YesterdayRecap } from '../utils/trends';
import { NumericInput } from './NumericInput';

interface DashboardTabProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  exercise: DailyExercise;
  onUpdateExercise: (next: DailyExercise) => void;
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
  onDeleteLog: (id: string) => void;
  onGoToLog: () => void;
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
  const size = 148;
  const stroke = 12;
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
  exercise,
  onUpdateExercise,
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
  onDeleteLog,
  onGoToLog
}: DashboardTabProps) {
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

  const exerciseLabel =
    EXERCISE_OPTIONS.find((o) => o.value === exercise.exerciseType)?.label ?? '运动';

  const mineralMeta = NUTRIENT_METADATA.filter((item) => item.group === 'mineral');
  const vitaminMeta = NUTRIENT_METADATA.filter((item) => item.group === 'vitamin');

  const renderNutrientCell = (key: NutrientKey, color: string) => {
    const meta = NUTRIENT_METADATA.find((item) => item.key === key)!;
    const current = total[key];
    const goal = targets.nutrients[key];
    return (
      <div key={key} className="nutrient-row">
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
      </div>
    );
  };

  const macros: { key: 'protein' | 'carbs' | 'fat'; label: string; color: string }[] = [
    { key: 'protein', label: '蛋白质', color: 'var(--protein)' },
    { key: 'carbs', label: '碳水', color: 'var(--carbs)' },
    { key: 'fat', label: '脂肪', color: 'var(--fat)' }
  ];

  return (
    <>
      {/* 日期 + 周视图 */}
      <section className="card">
        <div className="row-between">
          <div>
            <h2 className="date-title">
              {dateTitle}
              {isToday && <span className="today-tag">今天</span>}
            </h2>
            <div className="date-sub">
              {dateWeek} · 已记录 {dayLogs.length} 项
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="icon-btn"
              aria-label="上一周"
              onClick={() => onChangeDate(shiftDateStr(selectedDate, -7))}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="下一周"
              onClick={() => onChangeDate(shiftDateStr(selectedDate, 7))}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>

        <div className="week-strip">
          {weekDates.map((d, i) => {
            const cls = [
              'day-cell',
              d === selectedDate ? 'selected' : '',
              d === todayStr ? 'is-today' : '',
              datesWithLogs.has(d) ? 'has-log' : '',
              d > todayStr ? 'is-future' : ''
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <button key={d} type="button" className={cls} onClick={() => onChangeDate(d)}>
                <span className="day-week">{WEEK_LABELS[i]}</span>
                <span className="day-num">{Number(d.slice(8))}</span>
                <span className="day-dot" />
              </button>
            );
          })}
        </div>
      </section>

      {/* 当天首次打开提醒昨日饮食状况 */}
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

      {/* 热量主卡 */}
      <section className="card">
        <div className="card-header">
          <span className="section-label">热量预算 · 已达 {pct}%</span>
          {targets.isCustomOverride && <span className="tag tag-custom">已按微调目标</span>}
        </div>

        <div className={`status-banner status-${calorieStatus}`}>
          <Sparkles size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>{statusBanner.title}：</strong>
            {statusBanner.text}
          </div>
        </div>

        <div className="hero-top" style={{ marginTop: 14 }}>
          <div className="ring-wrap">
            <CalorieRing value={total.calories} max={target} />
            <div className="ring-center">
              <span
                className="ring-num"
                style={{ color: remaining < 0 ? 'var(--danger)' : 'var(--ink)' }}
              >
                {Math.abs(remaining)}
              </span>
              <span className="ring-cap">{remaining >= 0 ? '还可摄入 kcal' : '已超出 kcal'}</span>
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
        </div>

        <div className="macro-grid" style={{ marginTop: 16 }}>
          {macros.map((m) => (
            <div key={m.key} className="macro-box">
              <span className="macro-name">
                <span className="dot" style={{ background: m.color }} />
                {m.label}
              </span>
              <span className="macro-val">
                {formatNutrientValue(m.key, total[m.key])}
                <small> / {targets.nutrients[m.key]}g</small>
              </span>
              <ProgressBar value={total[m.key]} max={targets.nutrients[m.key]} color={m.color} />
            </div>
          ))}
        </div>

        <div className="nutrient-grid-2" style={{ marginTop: 14 }}>
          {renderNutrientCell('fiber', 'var(--fiber)')}
          {renderNutrientCell('sodium', 'var(--sodium)')}
        </div>

        <div className="formula">
          <span>总消耗</span>
          <span className="f-item">基础代谢 {targets.bmr}</span>+
          <span className="f-item">日常活动 {dailyActivity}</span>+
          <span className="f-item">运动 {targets.exerciseBurn}</span>=
          <span className="f-total">{targets.tdee} kcal</span>
        </div>
      </section>

      {/* 运动 */}
      <section className="card">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
            <span className={`icon-chip ${exercise.exercised ? 'accent' : ''}`}>
              <Dumbbell size={17} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="card-title">今日运动</div>
              <div className="muted-text">
                {exercise.exercised
                  ? `${exerciseLabel} · ${exercise.durationMinutes} 分钟 · 消耗 ${targets.exerciseBurn} kcal`
                  : '开启后计入今日总消耗'}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={exercise.exercised}
            aria-label="今天是否运动"
            className={`switch ${exercise.exercised ? 'on' : ''}`}
            onClick={() =>
              onUpdateExercise({
                ...exercise,
                exercised: !exercise.exercised,
                durationMinutes: exercise.durationMinutes > 0 ? exercise.durationMinutes : 45
              })
            }
          >
            <span className="switch-knob" />
          </button>
        </div>

        {exercise.exercised && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
            <div className="chip-scroll">
              {EXERCISE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip ${exercise.exerciseType === opt.value ? 'active' : ''}`}
                  onClick={() => onUpdateExercise({ ...exercise, exerciseType: opt.value })}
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
                ariaLabel="运动时长"
                style={{ width: 84, textAlign: 'center', fontWeight: 700, padding: '8px 6px' }}
                value={exercise.durationMinutes}
                onValueChange={(v) =>
                  onUpdateExercise({
                    ...exercise,
                    durationMinutes: Math.round(v ?? 0)
                  })
                }
              />
              <span className="muted-text" style={{ flexShrink: 0 }}>
                分钟
              </span>
              <div className="chip-scroll" style={{ flex: 1 }}>
                {[30, 45, 60, 90].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className={`chip ${exercise.durationMinutes === mins ? 'active' : ''}`}
                    onClick={() => onUpdateExercise({ ...exercise, durationMinutes: mins })}
                  >
                    {mins}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {nutrientMode === 'full' && (
        <section className="card">
          <div className="card-header">
            <span className="section-label">微量营养素</span>
            <span className="muted-text">参考成年人每日推荐量</span>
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
          <span className="section-label">饮食记录</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={onGoToLog}>
            <Plus size={15} />
            记一餐
          </button>
        </div>

        {dayLogs.length === 0 ? (
          <div className="empty-state">
            <p>这一天还没有记录，拍照或从食物库选一份吧</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onGoToLog}>
              添加第一餐
            </button>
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
                  {mealLogs.map((entry) => (
                    <div key={entry.id} className="log-item">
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
                        onClick={() => onDeleteLog(entry.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
