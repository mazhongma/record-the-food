import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  PlusCircle,
  Trash2
} from 'lucide-react';
import type {
  DailyExercise,
  DailyTargets,
  ExerciseType,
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
import type { MonthlyReminderInfo } from '../utils/trends';

interface DashboardTabProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  exercise: DailyExercise;
  onUpdateExercise: (next: DailyExercise) => void;
  logs: FoodLogEntry[];
  targets: DailyTargets;
  nutrientMode: NutrientMode;
  monthlyReminder: MonthlyReminderInfo;
  reminderDismissed: boolean;
  onDismissReminder: () => void;
  onGoToTrends: () => void;
  onDeleteLog: (id: string) => void;
  onGoToLog: () => void;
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
  const barColor = isUpperLimit && value > max ? '#dc2626' : color;
  return (
    <div className="progress-track">
      <div className="progress-fill" style={{ width: `${pct}%`, background: barColor }} />
    </div>
  );
}

export function DashboardTab({
  selectedDate,
  onChangeDate,
  exercise,
  onUpdateExercise,
  logs,
  targets,
  nutrientMode,
  monthlyReminder,
  reminderDismissed,
  onDismissReminder,
  onGoToTrends,
  onDeleteLog,
  onGoToLog
}: DashboardTabProps) {
  const dayLogs = logs.filter((item) => item.date === selectedDate);
  const total = sumNutrients(dayLogs.map((item) => item.nutrients));
  const isToday = selectedDate === getTodayDateStr();

  const calRemaining = Math.round(targets.nutrients.calories - total.calories);
  const calColor = calRemaining < 0 ? '#ef4444' : '#10b981';

  const mineralMeta = NUTRIENT_METADATA.filter((item) => item.group === 'mineral');
  const vitaminMeta = NUTRIENT_METADATA.filter((item) => item.group === 'vitamin');

  const renderNutrientCell = (key: NutrientKey, color: string) => {
    const meta = NUTRIENT_METADATA.find((item) => item.key === key)!;
    const current = total[key];
    const target = targets.nutrients[key];
    return (
      <div key={key} className="nutrient-row">
        <div className="nutrient-row-head">
          <span>{meta.label}</span>
          <span className="nutrient-row-val">
            {formatNutrientValue(key, current)} / {formatNutrientValue(key, target)} {meta.unit}
          </span>
        </div>
        <ProgressBar
          value={current}
          max={target}
          color={color}
          isUpperLimit={meta.isUpperLimit}
        />
      </div>
    );
  };

  return (
    <>
      <div className="date-bar">
        <button
          type="button"
          className="icon-btn"
          aria-label="前一天"
          onClick={() => onChangeDate(shiftDateStr(selectedDate, -1))}
        >
          <ChevronLeft size={18} />
        </button>
        <div className="date-label">
          <span>{selectedDate}</span>
          {isToday && <span className="today-tag">今天</span>}
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="后一天"
          onClick={() => onChangeDate(shiftDateStr(selectedDate, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {monthlyReminder.shouldRemind && !reminderDismissed && (
        <section className="alert alert-warn" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <BellRing size={16} />
            {monthlyReminder.title}
          </div>
          <div style={{ fontSize: 13 }}>{monthlyReminder.description}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={onGoToTrends}>
              去生成并导出 Markdown
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onDismissReminder}>
              今日不再提示
            </button>
          </div>
        </section>
      )}

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <Dumbbell size={16} color="#10b981" />
            今日运动记录
          </h2>
          <span className="muted-text">
            {exercise.exercised
              ? `额外消耗 +${targets.exerciseBurn} kcal`
              : '未计入专门运动消耗'}
          </span>
        </div>

        <div className="seg-tabs">
          <button
            type="button"
            className={`seg-btn ${!exercise.exercised ? 'active' : ''}`}
            onClick={() => onUpdateExercise({ ...exercise, exercised: false })}
          >
            今天没运动
          </button>
          <button
            type="button"
            className={`seg-btn ${exercise.exercised ? 'active' : ''}`}
            onClick={() =>
              onUpdateExercise({
                ...exercise,
                exercised: true,
                durationMinutes: exercise.durationMinutes > 0 ? exercise.durationMinutes : 45
              })
            }
          >
            今天有运动
          </button>
        </div>

        {exercise.exercised && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="row-2">
              <div className="field">
                <label className="field-label">运动类型</label>
                <select
                  className="select"
                  value={exercise.exerciseType}
                  onChange={(e) =>
                    onUpdateExercise({
                      ...exercise,
                      exerciseType: e.target.value as ExerciseType
                    })
                  }
                >
                  {EXERCISE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">运动时长（分钟）</label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  className="input"
                  value={exercise.durationMinutes}
                  onChange={(e) =>
                    onUpdateExercise({
                      ...exercise,
                      durationMinutes: Math.max(0, Number(e.target.value) || 0)
                    })
                  }
                />
              </div>
            </div>
            <div className="chip-scroll">
              {[20, 30, 45, 60, 90].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  className={`chip ${exercise.durationMinutes === mins ? 'active' : ''}`}
                  onClick={() => onUpdateExercise({ ...exercise, durationMinutes: mins })}
                >
                  {mins} 分钟
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="card calorie-hero">
        <div className="card-header" style={{ marginBottom: 2 }}>
          <h2 className="card-title">
            <Flame size={17} color="#10b981" />
            今日热量预算
          </h2>
          {targets.isCustomOverride && <span className="tag tag-custom">已按微调目标</span>}
        </div>

        <div className="muted-text">
          基础代谢 {targets.bmr} + 日常活动/消化 {Math.max(0, targets.baseBurn - targets.bmr)} + 运动{' '}
          {targets.exerciseBurn} = 今日总消耗 <strong>{targets.tdee}</strong> kcal
        </div>

        <div className="calorie-numbers">
          <div>
            <span className="calorie-big">{Math.round(total.calories)}</span>
            <span className="calorie-unit">/ {targets.nutrients.calories} kcal</span>
          </div>
          <div
            className="calorie-sub"
            style={{ color: calRemaining < 0 ? '#dc2626' : '#059669', fontWeight: 700 }}
          >
            {calRemaining >= 0
              ? `还可吃 ${calRemaining} kcal`
              : `超出 ${Math.abs(calRemaining)} kcal`}
          </div>
        </div>

        <ProgressBar value={total.calories} max={targets.nutrients.calories} color={calColor} />

        <div className="macro-grid">
          <div className="macro-box">
            <span className="macro-name">蛋白质</span>
            <span className="macro-val">
              {formatNutrientValue('protein', total.protein)} / {targets.nutrients.protein}g
            </span>
            <ProgressBar
              value={total.protein}
              max={targets.nutrients.protein}
              color="var(--protein)"
            />
          </div>
          <div className="macro-box">
            <span className="macro-name">碳水化合物</span>
            <span className="macro-val">
              {formatNutrientValue('carbs', total.carbs)} / {targets.nutrients.carbs}g
            </span>
            <ProgressBar value={total.carbs} max={targets.nutrients.carbs} color="var(--carbs)" />
          </div>
          <div className="macro-box">
            <span className="macro-name">脂肪</span>
            <span className="macro-val">
              {formatNutrientValue('fat', total.fat)} / {targets.nutrients.fat}g
            </span>
            <ProgressBar value={total.fat} max={targets.nutrients.fat} color="var(--fat)" />
          </div>
        </div>

        <div className="row-2">
          {renderNutrientCell('fiber', 'var(--fiber)')}
          {renderNutrientCell('sodium', 'var(--sodium)')}
        </div>
      </section>

      {nutrientMode === 'full' && (
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">微量营养素达标情况</h2>
            <span className="muted-text">参考成年人每日推荐摄入量</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div className="field-label" style={{ marginBottom: 6 }}>
                矿物质
              </div>
              <div className="nutrient-grid-2">
                {mineralMeta.map((meta) => renderNutrientCell(meta.key, '#0ea5e9'))}
              </div>
            </div>

            <div className="divider" />

            <div>
              <div className="field-label" style={{ marginBottom: 6 }}>
                维生素
              </div>
              <div className="nutrient-grid-2">
                {vitaminMeta.map((meta) => renderNutrientCell(meta.key, '#f59e0b'))}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">今日饮食明细</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={onGoToLog}>
            <PlusCircle size={15} />
            记一餐
          </button>
        </div>

        {dayLogs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '18px 8px' }}>
            <p className="muted-text" style={{ margin: '0 0 10px' }}>
              这一天还没有饮食记录，拍照识别或从食物库选一份吧。
            </p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onGoToLog}>
              立即添加第一餐
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                    <span>{mealCal} kcal</span>
                  </div>
                  {mealLogs.map((entry) => (
                    <div key={entry.id} className="log-item">
                      {entry.imageThumb && (
                        <img
                          src={entry.imageThumb}
                          alt={entry.foodName}
                          className="log-thumb"
                        />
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
                            ? `${entry.quantity} ${entry.servingLabel}（约 ${entry.totalGrams}g）`
                            : `${entry.totalGrams}g`}
                          {' · '}
                          {Math.round(entry.nutrients.calories)} kcal · 蛋{' '}
                          {entry.nutrients.protein}g / 碳 {entry.nutrients.carbs}g / 脂{' '}
                          {entry.nutrients.fat}g
                        </div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`删除${entry.foodName}`}
                        onClick={() => onDeleteLog(entry.id)}
                      >
                        <Trash2 size={15} color="#dc2626" />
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
