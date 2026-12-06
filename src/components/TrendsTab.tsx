import { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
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
  UserProfile
} from '../types/nutrition';
import {
  buildLocalFallbackMarkdown,
  generateMonthlyMarkdownWithAI
} from '../services/aiSummary';
import { exportTextFile } from '../utils/fileExport';
import {
  buildDailySeries,
  buildMonthStats,
  getMonthlyReminderInfo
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

type ChartMetric = 'calories' | 'protein' | 'carbs' | 'fat' | 'exerciseBurn';

const METRIC_OPTIONS: { value: ChartMetric; label: string; unit: string; color: string }[] = [
  { value: 'calories', label: '热量摄入 vs 消耗', unit: 'kcal', color: '#1f8f5f' },
  { value: 'protein', label: '蛋白质', unit: 'g', color: '#5876f2' },
  { value: 'carbs', label: '碳水', unit: 'g', color: '#e9a23b' },
  { value: 'fat', label: '脂肪', unit: 'g', color: '#ec6a58' },
  { value: 'exerciseBurn', label: '运动消耗', unit: 'kcal', color: '#9278e6' }
];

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
  const [metric, setMetric] = useState<ChartMetric>('calories');
  const [excludeCheatDays, setExcludeCheatDays] = useState<boolean>(false);
  const [activeIdx, setActiveIdx] = useState<number>(6);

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
  const activePoint = series[Math.min(activeIdx, series.length - 1)] ?? series[series.length - 1];

  // SVG 坐标计算
  const svgW = 420;
  const svgH = 190;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const { primaryPoints, secondaryPoints, yTicks } = useMemo(() => {
    const vals = series.map((p) => p[metric]);
    const refVals = metric === 'calories' ? series.map((p) => p.tdee) : [];
    const rawMax = Math.max(10, ...vals, ...refVals);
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

    return { primaryPoints: p1, secondaryPoints: p2, yTicks: ticks };
  }, [series, metric, plotW, plotH]);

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
            {metric === 'calories' ? '实际摄入 (kcal)' : `${metricMeta.label} (${metricMeta.unit})`}
          </span>
          {metric === 'calories' && (
            <span>
              <span className="legend-dot" style={{ background: '#9aa0a8' }} />
              每日总消耗 TDEE (kcal)
            </span>
          )}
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
                  {/* 放大点击热区，方便手机触控点选 */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={12}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setActiveIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {activePoint && (
          <div
            style={{
              background: '#f6f7f3',
              borderRadius: 12,
              padding: '9px 12px',
              fontSize: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 3
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 13 }}>
              {activePoint.date}{' '}
              {activePoint.isCheatDay && <span className="tag tag-cheat">放纵餐日</span>}{' '}
              <span className="muted-text" style={{ fontWeight: 400 }}>
                （点曲线圆点可切换查看当天）
              </span>
            </div>
            <div>
              摄入 <strong>{activePoint.calories}</strong> kcal · 总消耗{' '}
              <strong>{activePoint.tdee}</strong> kcal · 运动{' '}
              <strong>{activePoint.exerciseMinutes}</strong> 分钟（{activePoint.exerciseBurn} kcal）
            </div>
            <div className="muted-text">
              蛋白 {activePoint.protein}g · 碳水 {activePoint.carbs}g · 脂肪 {activePoint.fat}g
            </div>
          </div>
        )}

        <div className="row-2">
          <div className="macro-box">
            <span className="macro-name">近 {rangeDays} 天记录天数</span>
            <span className="macro-val">
              {periodStats.loggedDays} / {rangeDays} 天
            </span>
          </div>
          <div className="macro-box">
            <span className="macro-name">日均摄入（有记录日）</span>
            <span className="macro-val">{periodStats.avgCal} kcal</span>
          </div>
          <div className="macro-box">
            <span className="macro-name">日均蛋白质</span>
            <span className="macro-val">{periodStats.avgProtein} g</span>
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
