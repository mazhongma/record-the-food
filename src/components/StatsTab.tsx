import { useEffect, useMemo, useState } from 'react';
import { PieChart as PieChartIcon } from 'lucide-react';
import type {
  DailyExercise,
  FoodItem,
  FoodLogEntry,
  NutrientKey,
  UserProfile
} from '../types/nutrition';
import { NUTRIENT_METADATA, formatNutrientValue } from '../utils/nutrition';
import { buildNutrientPieStats } from '../utils/trends';

interface StatsTabProps {
  selectedDate: string;
  logs: FoodLogEntry[];
  dailyExercises: Record<string, DailyExercise>;
  cheatDays?: Record<string, boolean>;
  profile: UserProfile;
  allFoods: FoodItem[];
  presetNutrientKey?: NutrientKey;
  presetDaysCount?: 1 | 7 | 30;
  presetSeq?: number;
}

interface PieSlice {
  id: string;
  label: string;
  value: number;
  percent: number;
  color: string;
  isGap?: boolean;
}

const SLICE_COLORS = [
  '#1f8f5f',
  '#5876f2',
  '#e9a23b',
  '#ec6a58',
  '#9278e6',
  '#2ea3a3',
  '#c97b63',
  '#7c9a3e',
  '#64748b'
];

const GAP_COLOR = '#e4e7e0';

const RANGE_OPTIONS: { value: 1 | 7 | 30; label: string }[] = [
  { value: 1, label: '当天' },
  { value: 7, label: '近 7 天' },
  { value: 30, label: '近 30 天' }
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const span = Math.min(359.99, Math.max(0.01, endAngle - startAngle));
  const safeEnd = startAngle + span;
  const startOuter = polarToCartesian(cx, cy, outerR, safeEnd);
  const endOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const startInner = polarToCartesian(cx, cy, innerR, safeEnd);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = span > 180 ? 1 : 0;

  return [
    `M ${startOuter.x.toFixed(2)} ${startOuter.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 0 ${endOuter.x.toFixed(2)} ${endOuter.y.toFixed(2)}`,
    `L ${endInner.x.toFixed(2)} ${endInner.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 1 ${startInner.x.toFixed(2)} ${startInner.y.toFixed(2)}`,
    'Z'
  ].join(' ');
}

export function StatsTab({
  selectedDate,
  logs,
  dailyExercises,
  cheatDays = {},
  profile,
  allFoods,
  presetNutrientKey,
  presetDaysCount,
  presetSeq = 0
}: StatsTabProps) {
  const [daysCount, setDaysCount] = useState<1 | 7 | 30>(presetDaysCount ?? 7);
  const [nutrientKey, setNutrientKey] = useState<NutrientKey>(presetNutrientKey ?? 'protein');
  const [excludeCheatDays, setExcludeCheatDays] = useState<boolean>(false);
  const [activeSliceId, setActiveSliceId] = useState<string | null>(null);

  useEffect(() => {
    if (presetSeq > 0) {
      if (presetNutrientKey) setNutrientKey(presetNutrientKey);
      if (presetDaysCount) setDaysCount(presetDaysCount);
      setActiveSliceId(null);
    }
  }, [presetSeq, presetNutrientKey, presetDaysCount]);

  const stats = useMemo(
    () =>
      buildNutrientPieStats({
        endDateStr: selectedDate,
        daysCount,
        nutrientKey,
        logs,
        dailyExercises,
        profile,
        allFoods,
        cheatDays,
        excludeCheatDays
      }),
    [
      selectedDate,
      daysCount,
      nutrientKey,
      logs,
      dailyExercises,
      profile,
      allFoods,
      cheatDays,
      excludeCheatDays
    ]
  );

  // 生成圆盘切片（最多 8 个独立食物切片 + 超出合并为“其他食物”；若未达推荐量则补灰色的剩余缺口切片）
  const { slices, colorMap } = useMemo(() => {
    const out: PieSlice[] = [];
    const cMap = new Map<string, string>();
    const maxNamed = 8;

    const topItems = stats.items.slice(0, maxNamed);
    const tailItems = stats.items.slice(maxNamed);

    topItems.forEach((item, idx) => {
      const color = SLICE_COLORS[idx % SLICE_COLORS.length];
      cMap.set(item.foodName, color);
      out.push({
        id: item.foodName,
        label: item.foodName,
        value: item.value,
        percent: item.percentOfPie,
        color
      });
    });

    if (tailItems.length > 0) {
      const tailVal = tailItems.reduce((acc, i) => acc + i.value, 0);
      const tailPct =
        stats.pieTotal > 0 ? Math.round((tailVal / stats.pieTotal) * 1000) / 10 : 0;
      const otherColor = SLICE_COLORS[SLICE_COLORS.length - 1];
      tailItems.forEach((item) => cMap.set(item.foodName, otherColor));
      out.push({
        id: '__other__',
        label: `其他 ${tailItems.length} 种食物`,
        value: Number(tailVal.toFixed(2)),
        percent: tailPct,
        color: otherColor
      });
    }

    if (!stats.isExceeded && stats.remainingGap > 0) {
      out.push({
        id: '__gap__',
        label: '距推荐量还差',
        value: stats.remainingGap,
        percent: stats.remainingPercent,
        color: GAP_COLOR,
        isGap: true
      });
    }

    return { slices: out, colorMap: cMap };
  }, [stats]);

  const activeSlice = slices.find((s) => s.id === activeSliceId) ?? null;

  const arcPaths = useMemo(() => {
    if (stats.pieTotal <= 0 || slices.length === 0) return [];
    let currentAngle = 0;
    return slices.map((slice) => {
      const sweep = (slice.value / stats.pieTotal) * 360;
      const start = currentAngle;
      const end = currentAngle + sweep;
      currentAngle = end;
      return { slice, start, end };
    });
  }, [slices, stats.pieTotal]);

  const coreNutrients = NUTRIENT_METADATA.filter((m) => m.group === 'simple');
  const mineralNutrients = NUTRIENT_METADATA.filter((m) => m.group === 'mineral');
  const vitaminNutrients = NUTRIENT_METADATA.filter((m) => m.group === 'vitamin');

  return (
    <>
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <PieChartIcon size={17} color="var(--accent)" />
            营养来源占比统计
          </h2>
          <span className="muted-text">
            {daysCount === 1 ? selectedDate : `${stats.startDate.slice(5)} ~ ${stats.endDate.slice(5)}`}
          </span>
        </div>

        {/* 时间范围切换：当天 / 近7天 / 近30天 */}
        <div className="seg-tabs seg-tabs-3">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`seg-btn ${daysCount === opt.value ? 'active' : ''}`}
              onClick={() => {
                setDaysCount(opt.value);
                setActiveSliceId(null);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="cheat-filter-toggle">
          <span>剔除放纵日（只统计平时饮食与推荐量）</span>
          <input
            type="checkbox"
            checked={excludeCheatDays}
            onChange={(e) => {
              setExcludeCheatDays(e.target.checked);
              setActiveSliceId(null);
            }}
          />
        </label>

        {/* 营养素选择：常用快选 + 全部 18 种下拉切换 */}
        <div className="chip-scroll">
          {coreNutrients.map((m) => (
            <button
              key={m.key}
              type="button"
              className={`chip ${nutrientKey === m.key ? 'active' : ''}`}
              onClick={() => {
                setNutrientKey(m.key);
                setActiveSliceId(null);
              }}
            >
              {m.label.replace('（建议上限）', '')}
            </button>
          ))}
        </div>

        <div className="field">
          <label className="field-label">全部营养素（含矿物质与维生素）</label>
          <select
            className="select"
            value={nutrientKey}
            onChange={(e) => {
              setNutrientKey(e.target.value as NutrientKey);
              setActiveSliceId(null);
            }}
          >
            <optgroup label="基础与三大营养素">
              {coreNutrients.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} ({m.unit})
                </option>
              ))}
            </optgroup>
            <optgroup label="矿物质">
              {mineralNutrients.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} ({m.unit})
                </option>
              ))}
            </optgroup>
            <optgroup label="维生素">
              {vitaminNutrients.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} ({m.unit})
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </section>

      {/* 圆盘图主卡 */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="row-between">
          <div>
            <div className="card-title">{stats.label} 食物占比圆盘</div>
            <div className="muted-text">
              {stats.isExceeded
                ? `已超出推荐量，当前圆盘总量 = 实际总摄入 (${formatNutrientValue(nutrientKey, stats.pieTotal)} ${stats.unit})`
                : `未超推荐量，当前圆盘总量 = 推荐摄入量 (${formatNutrientValue(nutrientKey, stats.pieTotal)} ${stats.unit})`}
            </div>
          </div>
          <span className={`tag ${stats.isExceeded ? 'tag-over' : 'tag-ai'}`}>
            {stats.completionPercent}%
          </span>
        </div>

        <div className="pie-stage">
          <svg
            viewBox="0 0 220 220"
            className="pie-svg"
            role="img"
            aria-label={`${stats.label}食物占比圆盘图`}
          >
            {arcPaths.length === 0 ? (
              <circle cx="110" cy="110" r="82" fill="none" stroke={GAP_COLOR} strokeWidth="32" />
            ) : (
              arcPaths.map(({ slice, start, end }) => {
                const isSelected = activeSliceId === slice.id;
                const outerR = isSelected ? 102 : 96;
                const innerR = 60;
                return (
                  <path
                    key={slice.id}
                    d={describeDonutArc(110, 110, outerR, innerR, start, end)}
                    fill={slice.color}
                    stroke="#ffffff"
                    strokeWidth={slices.length > 1 ? 1.5 : 0}
                    style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
                    onClick={() =>
                      setActiveSliceId((prev) => (prev === slice.id ? null : slice.id))
                    }
                  />
                );
              })
            )}
          </svg>

          <div className="pie-center" onClick={() => setActiveSliceId(null)}>
            {activeSlice ? (
              <>
                <span className="pie-center-label">{activeSlice.label}</span>
                <span className="pie-center-val">
                  {formatNutrientValue(nutrientKey, activeSlice.value)}
                  <small>{stats.unit}</small>
                </span>
                <span className="pie-center-sub">占圆盘 {activeSlice.percent}%</span>
              </>
            ) : (
              <>
                <span className="pie-center-label">
                  {stats.isExceeded ? '实际总摄入' : '已摄入 / 推荐'}
                </span>
                <span className="pie-center-val">
                  {formatNutrientValue(nutrientKey, stats.totalIntake)}
                  <small>{stats.unit}</small>
                </span>
                <span className="pie-center-sub">
                  推荐 {formatNutrientValue(nutrientKey, stats.totalRecommended)} {stats.unit}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="row-2">
          <div className="macro-box">
            <span className="macro-name">周期实际摄入</span>
            <span className="macro-val">
              {formatNutrientValue(nutrientKey, stats.totalIntake)}
              <small> {stats.unit}</small>
            </span>
          </div>
          <div className="macro-box">
            <span className="macro-name">周期推荐总量（{daysCount}天）</span>
            <span className="macro-val">
              {formatNutrientValue(nutrientKey, stats.totalRecommended)}
              <small> {stats.unit}</small>
            </span>
          </div>
        </div>
      </section>

      {/* 各食物贡献排行列表（同名/同卡片合并） */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h3 className="card-title">各食物贡献明细</h3>
          <span className="muted-text">同食物不同克数已自动合并</span>
        </div>

        {stats.items.length === 0 ? (
          <div className="empty-state">
            <p>该时间段内没有含「{stats.label}」的饮食记录</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {stats.items.map((item) => {
              const color = colorMap.get(item.foodName) ?? SLICE_COLORS[0];
              const isSelected = activeSliceId === item.foodName;
              return (
                <div
                  key={item.foodName}
                  className={`stat-food-row ${isSelected ? 'active' : ''}`}
                  onClick={() =>
                    setActiveSliceId((prev) => (prev === item.foodName ? null : item.foodName))
                  }
                >
                  <span className="legend-dot" style={{ background: color, width: 10, height: 10, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="log-name">{item.foodName}</div>
                    <div className="log-meta">
                      共 {item.count} 次 · 累计 {item.totalGrams}g
                    </div>
                  </div>
                  <div className="log-kcal">
                    {formatNutrientValue(nutrientKey, item.value)} {stats.unit}
                    <small>占圆盘 {item.percentOfPie}%</small>
                  </div>
                </div>
              );
            })}

            {!stats.isExceeded && stats.remainingGap > 0 && (
              <div
                className={`stat-food-row ${activeSliceId === '__gap__' ? 'active' : ''}`}
                onClick={() =>
                  setActiveSliceId((prev) => (prev === '__gap__' ? null : '__gap__'))
                }
              >
                <span
                  className="legend-dot"
                  style={{ background: GAP_COLOR, width: 10, height: 10, flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="log-name" style={{ color: 'var(--muted)' }}>
                    距离推荐量还差
                  </div>
                  <div className="log-meta">
                    {daysCount === 1 ? '今日剩余推荐额度' : `近 ${daysCount} 天剩余推荐额度`}
                  </div>
                </div>
                <div className="log-kcal" style={{ color: 'var(--muted)' }}>
                  {formatNutrientValue(nutrientKey, stats.remainingGap)} {stats.unit}
                  <small>占圆盘 {stats.remainingPercent}%</small>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}
