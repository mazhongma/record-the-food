import { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Loader2,
  Sparkles,
  TrendingUp
} from 'lucide-react';
import type {
  AISettings,
  DailyExercise,
  FoodLogEntry,
  NutrientKey,
  UserProfile
} from '../types/nutrition';
import {
  buildLocalFallbackMarkdown,
  generateMonthlyMarkdownWithAI
} from '../services/aiSummary';
import { exportTextFile } from '../utils/fileExport';
import {
  MINERAL_NUTRIENT_KEYS,
  NUTRIENT_METADATA,
  VITAMIN_NUTRIENT_KEYS,
  formatNutrientValue
} from '../utils/nutrition';
import {
  buildDailySeries,
  buildMonthStats,
  computeTrendMetricAverage,
  getMonthlyReminderInfo,
  type TrendChartMetric
} from '../utils/trends';
import { MarkdownView } from './MarkdownView';

interface TrendsTabProps {
  selectedDate: string;
  todayDate: string;
  logs: FoodLogEntry[];
  dailyExercises: Record<string, DailyExercise>;
  cheatDays?: Record<string, boolean>;
  profile: UserProfile;
  aiSettings: AISettings;
  onGoToSettings: () => void;
}

const METRIC_OPTIONS: {
  value: TrendChartMetric;
  label: string;
  shortLabel: string;
  unit: string;
  color: string;
  decimals: number;
}[] = [
  { value: 'calories', label: '热量摄入 vs 消耗', shortLabel: '热量', unit: 'kcal', color: '#1f8f5f', decimals: 0 },
  { value: 'protein', label: '蛋白质', shortLabel: '蛋白质', unit: 'g', color: '#5876f2', decimals: 1 },
  { value: 'carbs', label: '碳水', shortLabel: '碳水', unit: 'g', color: '#e9a23b', decimals: 1 },
  { value: 'fat', label: '脂肪', shortLabel: '脂肪', unit: 'g', color: '#ec6a58', decimals: 1 },
  { value: 'fiber', label: '膳食纤维', shortLabel: '膳食纤维', unit: 'g', color: '#2ea3a3', decimals: 1 },
  { value: 'sodium', label: '钠', shortLabel: '钠', unit: 'mg', color: '#d97706', decimals: 0 },
  { value: 'exerciseBurn', label: '运动消耗', shortLabel: '运动消耗', unit: 'kcal', color: '#9278e6', decimals: 0 }
];

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function formatMetricValue(val: number, decimals: number): string {
  if (!Number.isFinite(val)) return '0';
  return decimals === 0 ? String(Math.round(val)) : String(Number(val.toFixed(decimals)));
}

function getWeekdayLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return `周${WEEK_LABELS[dt.getDay()]}`;
}

export function TrendsTab({
  selectedDate,
  todayDate,
  logs,
  dailyExercises,
  cheatDays = {},
  profile,
  aiSettings,
  onGoToSettings
}: TrendsTabProps) {
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [metric, setMetric] = useState<TrendChartMetric>('calories');
  const [excludeCheatDays, setExcludeCheatDays] = useState<boolean>(true);
  const [activeIdx, setActiveIdx] = useState<number>(6);
  const [showMicroDetail, setShowMicroDetail] = useState<boolean>(
    () => profile.nutrientMode === 'full'
  );

  const reminder = useMemo(() => getMonthlyReminderInfo(todayDate), [todayDate]);
  const [summaryMonth, setSummaryMonth] = useState<string>(reminder.targetMonth);
  const [mdContent, setMdContent] = useState<string>('');
  const [mdViewMode, setMdViewMode] = useState<'rendered' | 'raw'>('rendered');
  const [mdLoading, setMdLoading] = useState(false);
  const [mdError, setMdError] = useState('');
  const [mdToast, setMdToast] = useState('');

  const rawSeries = useMemo(
    () => buildDailySeries(selectedDate, rangeDays, logs, dailyExercises, profile, cheatDays),
    [selectedDate, rangeDays, logs, dailyExercises, profile, cheatDays]
  );

  const cheatCountInRange = useMemo(
    () => rawSeries.filter((p) => p.isCheatDay).length,
    [rawSeries]
  );

  const series = useMemo(
    () => (excludeCheatDays ? rawSeries.filter((p) => !p.isCheatDay) : rawSeries),
    [rawSeries, excludeCheatDays]
  );

  useEffect(() => {
    setActiveIdx(Math.max(0, series.length - 1));
  }, [rangeDays, selectedDate, excludeCheatDays, series.length]);

  const monthStats = useMemo(
    () =>
      buildMonthStats(summaryMonth, logs, dailyExercises, profile, cheatDays, excludeCheatDays),
    [summaryMonth, logs, dailyExercises, profile, cheatDays, excludeCheatDays]
  );

  const periodStats = useMemo(() => {
    const active = series.filter((p) => p.hasLogs);
    const count = Math.max(1, active.length);
    const avgCal = active.length
      ? Math.round(active.reduce((a, b) => a + b.calories, 0) / count)
      : 0;
    const avgProtein = active.length
      ? Math.round((active.reduce((a, b) => a + b.protein, 0) / count) * 10) / 10
      : 0;
    const exerciseDays = series.filter((p) => p.exerciseBurn > 0 || p.exerciseMinutes > 0).length;
    const totalExerciseBurn = series.reduce((a, b) => a + b.exerciseBurn, 0);
    return {
      loggedDays: active.length,
      avgCal,
      avgProtein,
      exerciseDays,
      totalExerciseBurn
    };
  }, [series]);

  const metricMeta = METRIC_OPTIONS.find((m) => m.value === metric)!;
  const activeMetricAvg = useMemo(
    () => computeTrendMetricAverage(series, metric),
    [series, metric]
  );
  const activePoint =
    series.length > 0
      ? (series[Math.min(activeIdx, series.length - 1)] ?? series[series.length - 1])
      : undefined;

  // SVG 坐标计算
  const svgW = 420;
  const svgH = 204;
  const padL = 40;
  const padR = 18;
  const padT = 24;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const { primaryPoints, secondaryPoints, yTicks, avgLineY } = useMemo(() => {
    const vals = series.map((p) => p[metric]);
    const refVals = metric === 'calories' ? series.map((p) => p.tdee) : [];
    const rawMax = Math.max(10, ...vals, ...refVals, activeMetricAvg);
    const maxV = Math.ceil((rawMax * 1.15) / 10) * 10;

    const toX = (i: number) =>
      series.length <= 1 ? padL + plotW / 2 : padL + (i / (series.length - 1)) * plotW;
    const toY = (v: number) => padT + plotH - (Math.max(0, v) / maxV) * plotH;

    const p1 = series.map((p, i) => ({ x: toX(i), y: toY(p[metric]), val: p[metric] }));
    const p2 =
      metric === 'calories'
        ? series.map((p, i) => ({ x: toX(i), y: toY(p.tdee), val: p.tdee }))
        : [];

    const ticks = [0, 0.5, 1].map((ratio) => ({
      val: Math.round(maxV * ratio),
      y: toY(maxV * ratio)
    }));

    return {
      primaryPoints: p1,
      secondaryPoints: p2,
      yTicks: ticks,
      avgLineY: activeMetricAvg > 0 && series.length > 0 ? toY(activeMetricAvg) : null
    };
  }, [series, metric, activeMetricAvg, plotW, plotH]);

  const toPolylineStr = (pts: { x: number; y: number }[]) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const areaPathStr =
    primaryPoints.length > 0
      ? `M ${primaryPoints[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} ` +
        primaryPoints.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
        ` L ${primaryPoints[primaryPoints.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  const handleGenerateAIReport = async () => {
    setMdLoading(true);
    setMdError('');
    setMdToast('');
    try {
      const md = await generateMonthlyMarkdownWithAI(monthStats, profile, aiSettings);
      setMdContent(md);
      setMdToast(`已由 ${aiSettings.model} 生成 ${summaryMonth} 月度总结`);
    } catch (err) {
      setMdError(err instanceof Error ? err.message : '生成月度总结失败');
    } finally {
      setMdLoading(false);
    }
  };

  const handleGenerateLocalReport = () => {
    setMdError('');
    setMdContent(buildLocalFallbackMarkdown(monthStats, profile));
    setMdToast(`已生成 ${summaryMonth} 基础数据版 Markdown`);
  };

  const handleDownloadMd = async () => {
    if (!mdContent) return;
    const filename = `饮食健身总结-${summaryMonth}.md`;
    const res = await exportTextFile(filename, mdContent, 'text/markdown;charset=utf-8');
    setMdToast(res.message);
  };

  const handleCopyMd = async () => {
    if (!mdContent) return;
    try {
      await navigator.clipboard.writeText(mdContent);
      setMdToast('已复制 Markdown 全文到剪贴板');
    } catch {
      setMdError('剪贴板复制失败，请使用下载或长按预览文本复制');
    }
  };

  return (
    <>
      {reminder.shouldRemind && (
        <section className="alert alert-warn" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <BellRing size={16} />
            {reminder.title}
          </div>
          <div style={{ fontSize: 13 }}>{reminder.description}</div>
        </section>
      )}

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <TrendingUp size={17} color="#1f8f5f" />
            趋势曲线图
          </h2>
          <span className="muted-text">截止 {selectedDate}</span>
        </div>

        <div className="seg-tabs">
          <button
            type="button"
            className={`seg-btn ${rangeDays === 7 ? 'active' : ''}`}
            onClick={() => setRangeDays(7)}
          >
            近 7 天
          </button>
          <button
            type="button"
            className={`seg-btn ${rangeDays === 30 ? 'active' : ''}`}
            onClick={() => setRangeDays(30)}
          >
            近 30 天
          </button>
        </div>

        <div className="chip-scroll">
          {METRIC_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`chip ${metric === opt.value ? 'active' : ''}`}
              onClick={() => setMetric(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="chart-legend">
          <span>
            <span className="legend-dot" style={{ background: metricMeta.color }} />
            {metric === 'calories' ? '实际摄入 (kcal)' : `${metricMeta.shortLabel} (${metricMeta.unit})`}
          </span>
          {metric === 'calories' && (
            <span>
              <span className="legend-dot" style={{ background: '#9aa0a8' }} />
              每日总消耗 TDEE (kcal)
            </span>
          )}
          <span>
            <span
              style={{
                display: 'inline-block',
                width: 14,
                borderTop: '2px dashed #374151',
                verticalAlign: 'middle'
              }}
            />
            周期平均{metricMeta.shortLabel}：{formatMetricValue(activeMetricAvg, metricMeta.decimals)}{' '}
            {metricMeta.unit}
          </span>
          {cheatCountInRange > 0 && !excludeCheatDays && (
            <span>
              <span className="legend-dot" style={{ background: '#7c62c9' }} />
              放纵餐日
            </span>
          )}
        </div>

        <label className="cheat-filter-toggle">
          <span>
            剔除放纵日（只看平时自律期曲线、均值与月报
            {cheatCountInRange > 0 ? `，当前区间含 ${cheatCountInRange} 个放纵日` : ''}）
          </span>
          <input
            type="checkbox"
            checked={excludeCheatDays}
            onChange={(e) => setExcludeCheatDays(e.target.checked)}
          />
        </label>

        {series.length === 0 ? (
          <div className="empty-state" style={{ padding: '20px 12px' }}>
            当前周期内所有天数均已标为放纵日，取消上方「剔除放纵日」勾选即可查看完整曲线。
          </div>
        ) : (
          <div className="chart-wrap">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {yTicks.map((tick) => (
                <g key={tick.val}>
                  <line
                    x1={padL}
                    y1={tick.y}
                    x2={svgW - padR}
                    y2={tick.y}
                    stroke="#e5e7eb"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 5}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#6b7280"
                  >
                    {tick.val}
                  </text>
                </g>
              ))}

              {areaPathStr && (
                <path d={areaPathStr} fill={metricMeta.color} fillOpacity="0.12" />
              )}

              {secondaryPoints.length > 0 && (
                <polyline
                  fill="none"
                  stroke="#9aa0a8"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  points={toPolylineStr(secondaryPoints)}
                />
              )}

              {avgLineY !== null && (
                <g>
                  <line
                    x1={padL}
                    y1={avgLineY}
                    x2={svgW - padR}
                    y2={avgLineY}
                    stroke="#374151"
                    strokeOpacity="0.85"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <text
                    x={svgW - padR}
                    y={avgLineY > padT + 14 ? avgLineY - 5 : avgLineY + 12}
                    textAnchor="end"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#374151"
                    style={{
                      paintOrder: 'stroke',
                      stroke: '#ffffff',
                      strokeWidth: 3,
                      strokeLinejoin: 'round'
                    }}
                  >
                    均值 {formatMetricValue(activeMetricAvg, metricMeta.decimals)}
                    {metricMeta.unit}
                  </text>
                </g>
              )}

              <polyline
                fill="none"
                stroke={metricMeta.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={toPolylineStr(primaryPoints)}
              />

              {primaryPoints.map((pt, idx) => {
                const isSelected = idx === activeIdx;
                const showLabel =
                  rangeDays === 7 || idx === 0 || idx === series.length - 1 || idx % 7 === 0;
                const valueAnchor =
                  idx === 0 ? 'start' : idx === primaryPoints.length - 1 ? 'end' : 'middle';
                return (
                  <g key={series[idx].date}>
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={svgH - 7}
                        textAnchor="middle"
                        fontSize="9.5"
                        fill="#6b7280"
                      >
                        {series[idx].shortLabel}
                      </text>
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 5.4 : series[idx].isCheatDay ? 4.4 : rangeDays === 7 ? 3.8 : 2.6}
                      fill={
                        isSelected
                          ? '#ffffff'
                          : series[idx].isCheatDay
                            ? '#7c62c9'
                            : metricMeta.color
                      }
                      stroke={series[idx].isCheatDay ? '#7c62c9' : metricMeta.color}
                      strokeWidth={isSelected || series[idx].isCheatDay ? 2.4 : 1}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setActiveIdx(idx)}
                    />
                    {rangeDays === 7 && (
                      <text
                        x={pt.x}
                        y={Math.max(padT - 8, pt.y - 8)}
                        textAnchor={valueAnchor}
                        fontSize="9.5"
                        fontWeight={isSelected ? '700' : '600'}
                        fill={isSelected ? '#16191d' : '#4b5563'}
                        style={{
                          paintOrder: 'stroke',
                          stroke: '#ffffff',
                          strokeWidth: 3,
                          strokeLinejoin: 'round',
                          pointerEvents: 'none'
                        }}
                      >
                        {formatMetricValue(pt.val, metricMeta.decimals)}
                      </text>
                    )}
                    {/* 放大点击热区，方便手机触控点选 */}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={13}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                      onClick={() => setActiveIdx(idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {activePoint && (() => {
          const calPct =
            activePoint.targetCalories > 0
              ? Math.round((activePoint.calories / activePoint.targetCalories) * 100)
              : 0;
          const netBalance = activePoint.calories - activePoint.tdee;
          const coreKeys: NutrientKey[] = ['protein', 'carbs', 'fat', 'fiber', 'sodium'];
          return (
            <div
              style={{
                background: '#f6f7f3',
                border: '1px solid var(--line)',
                borderRadius: 14,
                padding: '11px 12px',
                fontSize: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 9
              }}
            >
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 13.5 }}>
                    {activePoint.date}（{getWeekdayLabel(activePoint.date)}）
                  </strong>
                  <span className="tag">
                    {activePoint.entryCount > 0 ? `共 ${activePoint.entryCount} 条记录` : '暂无饮食记录'}
                  </span>
                  {activePoint.isCheatDay && <span className="tag tag-cheat">放纵餐日</span>}
                </div>
                <span className="muted-text">点击曲线圆点切换日期</span>
              </div>

              <div className="row-2" style={{ gap: 8 }}>
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: 10,
                    padding: '7px 9px',
                    border: '1px solid var(--line)'
                  }}
                >
                  <div className="muted-text" style={{ fontSize: 11 }}>
                    当日热量摄入 / 目标
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 2 }}>
                    {activePoint.calories} / {activePoint.targetCalories} kcal
                    <span className="muted-text" style={{ fontWeight: 500, marginLeft: 4 }}>
                      （{calPct}%）
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: 10,
                    padding: '7px 9px',
                    border: '1px solid var(--line)'
                  }}
                >
                  <div className="muted-text" style={{ fontSize: 11 }}>
                    总消耗 TDEE / 净收支
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 2 }}>
                    {activePoint.tdee} kcal ·{' '}
                    <span style={{ color: netBalance <= 0 ? 'var(--accent-ink)' : 'var(--danger)' }}>
                      {netBalance <= 0 ? `缺口 ${Math.abs(netBalance)}` : `盈余 +${netBalance}`}
                    </span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: '#ffffff',
                  borderRadius: 10,
                  padding: '7px 9px',
                  border: '1px solid var(--line)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap'
                }}
              >
                <span className="muted-text">
                  基础代谢 {activePoint.bmr} + 日常 {Math.max(0, activePoint.baseBurn - activePoint.bmr)} + 运动{' '}
                  {activePoint.exerciseBurn} kcal
                </span>
                <span style={{ fontWeight: 600 }}>
                  {activePoint.exerciseMinutes > 0 || activePoint.exerciseBurn > 0
                    ? `${activePoint.exerciseLabel ?? '运动'} · ${activePoint.exerciseMinutes}分钟 · -${activePoint.exerciseBurn} kcal`
                    : '未记录运动'}
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 6
                }}
              >
                {coreKeys.map((key) => {
                  const meta = NUTRIENT_METADATA.find((m) => m.key === key)!;
                  const isActiveMetric = key === metric;
                  return (
                    <div
                      key={key}
                      style={{
                        background: '#ffffff',
                        borderRadius: 10,
                        padding: '6px 8px',
                        border: isActiveMetric ? `1.5px solid ${metricMeta.color}` : '1px solid var(--line)'
                      }}
                    >
                      <div className="muted-text" style={{ fontSize: 11 }}>
                        {meta.label.replace('（建议上限）', '')}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 12.5, marginTop: 1 }}>
                        {formatNutrientValue(key, activePoint.nutrients[key])}
                        <span className="muted-text" style={{ fontWeight: 400, fontSize: 11 }}>
                          /{formatNutrientValue(key, activePoint.targets[key])}
                          {meta.unit}
                        </span>
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowMicroDetail((v) => !v)}
                  style={{
                    background: '#ffffff',
                    borderRadius: 10,
                    padding: '6px 8px',
                    border: '1px solid var(--line)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'flex-start',
                    color: 'var(--accent-ink)',
                    fontWeight: 600,
                    fontSize: 11.5
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    12 项微元素
                    {showMicroDetail ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </span>
                  <span className="muted-text" style={{ fontSize: 10.5, fontWeight: 400 }}>
                    {showMicroDetail ? '点击收起' : '点击展开'}
                  </span>
                </button>
              </div>

              {showMicroDetail && (
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: 10,
                    padding: '8px 10px',
                    border: '1px solid var(--line)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '6px 10px'
                  }}
                >
                  {[...MINERAL_NUTRIENT_KEYS, ...VITAMIN_NUTRIENT_KEYS].map((key) => {
                    const meta = NUTRIENT_METADATA.find((m) => m.key === key)!;
                    return (
                      <div
                        key={key}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 11.5
                        }}
                      >
                        <span className="muted-text">{meta.label}</span>
                        <span>
                          <strong>{formatNutrientValue(key, activePoint.nutrients[key])}</strong>
                          <span className="muted-text">
                            /{formatNutrientValue(key, activePoint.targets[key])}
                            {meta.unit}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        <div className="row-2">
          <div className="macro-box">
            <span className="macro-name">
              近 {rangeDays} 天有效记录{excludeCheatDays ? '（已剔除放纵日）' : ''}
            </span>
            <span className="macro-val">
              {periodStats.loggedDays} / {series.length} 天
            </span>
          </div>
          <div className="macro-box" style={{ borderColor: metricMeta.color }}>
            <span className="macro-name">
              周期平均{metricMeta.shortLabel}（{metric === 'exerciseBurn' ? '有运动日' : '有记录日'}）
            </span>
            <span className="macro-val">
              {formatMetricValue(activeMetricAvg, metricMeta.decimals)} {metricMeta.unit}
            </span>
          </div>
          <div className="macro-box">
            <span className="macro-name">日均热量 / 蛋白质</span>
            <span className="macro-val">
              {periodStats.avgCal} kcal · {periodStats.avgProtein} g
            </span>
          </div>
          <div className="macro-box">
            <span className="macro-name">运动天数 / 累计消耗</span>
            <span className="macro-val">
              {periodStats.exerciseDays} 天 · {periodStats.totalExerciseBurn} kcal
            </span>
          </div>
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <FileText size={17} color="#16191d" />
            AI 月度总结导出（Markdown）
          </h2>
          <span className="tag">每月首尾日提醒</span>
        </div>

        <div className="muted-text">
          基于你配置的文字模型（当前：{aiSettings.chatModel || aiSettings.model || '未配置'}）汇总整月饮食与运动数据并生成
          <code>.md</code> 报告；每月 1 号与最后一天会自动弹窗提醒。
        </div>

        <div className="row-2" style={{ alignItems: 'end' }}>
          <div className="field">
            <label className="field-label">选择导出月份</label>
            <input
              type="month"
              className="input"
              value={summaryMonth}
              onChange={(e) => {
                if (e.target.value) setSummaryMonth(e.target.value);
              }}
            />
          </div>
          <div className="muted-text" style={{ paddingBottom: 8 }}>
            该月已有 {monthStats.loggedDays} 天饮食记录、{monthStats.exerciseDays} 天运动记录
          </div>
        </div>

        {!aiSettings.apiKey.trim() && (
          <div className="alert alert-info">
            <div>尚未填写大模型 API Key，无法调用 AI 撰写总结。</div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginTop: 8 }}
              onClick={onGoToSettings}
            >
              去“我的”填入 API Key
            </button>
          </div>
        )}

        <div className="row-2">
          <button
            type="button"
            className="btn btn-primary"
            disabled={mdLoading}
            onClick={handleGenerateAIReport}
          >
            {mdLoading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
            {mdLoading ? 'AI 正在写月报...' : 'AI 生成月度总结'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleGenerateLocalReport}>
            离线生成基础版
          </button>
        </div>

        {mdLoading && (
          <div className="ai-working-bar">
            <Loader2 size={16} className="spin" />
            <span>正在汇总整月数据并由 AI 撰写 Markdown 报告，请稍候...</span>
          </div>
        )}

        {mdError && <div className="alert alert-error">{mdError}</div>}
        {mdToast && <div className="alert alert-success">{mdToast}</div>}

        {mdContent && (
          <>
            <div className="seg-tabs">
              <button
                type="button"
                className={`seg-btn ${mdViewMode === 'rendered' ? 'active' : ''}`}
                onClick={() => setMdViewMode('rendered')}
              >
                排版预览
              </button>
              <button
                type="button"
                className={`seg-btn ${mdViewMode === 'raw' ? 'active' : ''}`}
                onClick={() => setMdViewMode('raw')}
              >
                Markdown 原文
              </button>
            </div>
            {mdViewMode === 'rendered' ? (
              <div className="md-rendered-box">
                <MarkdownView content={mdContent} />
              </div>
            ) : (
              <pre className="md-preview">{mdContent}</pre>
            )}
            <div className="row-2">
              <button type="button" className="btn btn-primary" onClick={handleDownloadMd}>
                <Download size={16} />
                导出 .md 文件
              </button>
              <button type="button" className="btn btn-outline" onClick={handleCopyMd}>
                <Copy size={16} />
                复制 Markdown
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
