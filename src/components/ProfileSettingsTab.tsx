import { useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
  Smartphone,
  Upload
} from 'lucide-react';
import type {
  AIProviderPreset,
  AISettings,
  ActivityLevel,
  DailyTargets,
  FitnessGoal,
  Gender,
  UserProfile
} from '../types/nutrition';
import { AI_PROVIDER_PRESETS } from '../services/aiVision';
import { exportAllData, importAllData } from '../services/storage';
import { exportTextFile } from '../utils/fileExport';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from '../utils/nutrition';
import { NumericInput } from './NumericInput';

interface ProfileSettingsTabProps {
  profile: UserProfile;
  targets: DailyTargets;
  aiSettings: AISettings;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdateAISettings: (next: AISettings) => void;
  onDataImported: () => void;
}

export function ProfileSettingsTab({
  profile,
  targets,
  aiSettings,
  onUpdateProfile,
  onUpdateAISettings,
  onDataImported
}: ProfileSettingsTabProps) {
  const [showKey, setShowKey] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePresetChange = (preset: AIProviderPreset) => {
    const info = AI_PROVIDER_PRESETS[preset];
    onUpdateAISettings({
      ...aiSettings,
      providerPreset: preset,
      baseUrl: info.baseUrl || aiSettings.baseUrl,
      model: info.defaultModel || aiSettings.model,
      chatModel: info.defaultChatModel || aiSettings.chatModel || info.defaultModel
    });
  };

  const handleExport = async () => {
    const json = exportAllData();
    const filename = `fitbite-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const res = await exportTextFile(filename, json, 'application/json;charset=utf-8');
    if (res.method === 'manual') {
      setPasteText(json);
      setPasteBoxOpen(true);
    }
    setStatusMsg(res.message);
    setErrorMsg('');
  };

  const handleCopyBackup = async () => {
    const json = exportAllData();
    try {
      await navigator.clipboard.writeText(json);
      setStatusMsg('已复制完整备份文本，可粘贴到手机备忘录保存');
      setErrorMsg('');
    } catch {
      setPasteText(json);
      setPasteBoxOpen(true);
      setStatusMsg('已在下方展开完整备份文本，长按全选复制即可');
      setErrorMsg('');
    }
  };

  const handleImportText = () => {
    if (!pasteText.trim()) return;
    try {
      importAllData(pasteText.trim());
      onDataImported();
      setPasteText('');
      setPasteBoxOpen(false);
      setStatusMsg('备份数据已恢复');
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '备份文本格式不正确');
    }
  };

  const handleImport = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      importAllData(text);
      onDataImported();
      setStatusMsg('备份数据导入成功');
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '导入失败');
    }
  };

  const clearCustomOverrides = () => {
    onUpdateProfile({
      ...profile,
      customCalories: undefined,
      customProtein: undefined,
      customCarbs: undefined,
      customFat: undefined
    });
  };

  return (
    <>
      {statusMsg && <div className="alert alert-success">{statusMsg}</div>}
      {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <Activity size={17} color="var(--accent)" />
            身体参数与每日营养算法
          </h2>
          <span className="tag">Mifflin-St Jeor + DRIs</span>
        </div>

        <div className="row-2">
          <div className="field">
            <label className="field-label">性别</label>
            <select
              className="select"
              value={profile.gender}
              onChange={(e) => onUpdateProfile({ ...profile, gender: e.target.value as Gender })}
            >
              <option value="male">男</option>
              <option value="female">女</option>
            </select>
          </div>
          <div className="field">
            <label className="field-label">年龄</label>
            <NumericInput
              min={14}
              max={95}
              emptyFallback={26}
              value={profile.age}
              onValueChange={(v) => onUpdateProfile({ ...profile, age: Math.round(v ?? 26) })}
            />
          </div>
        </div>

        <div className="row-2">
          <div className="field">
            <label className="field-label">身高 (cm)</label>
            <NumericInput
              min={120}
              max={230}
              emptyFallback={170}
              value={profile.heightCm}
              onValueChange={(v) => onUpdateProfile({ ...profile, heightCm: v ?? 170 })}
            />
          </div>
          <div className="field">
            <label className="field-label">体重 (kg)</label>
            <NumericInput
              min={30}
              max={250}
              emptyFallback={65}
              value={profile.weightKg}
              onValueChange={(v) => onUpdateProfile({ ...profile, weightKg: v ?? 65 })}
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label">日常基础活动（不含专门运动，运动请在首页勾选）</label>
          <select
            className="select"
            value={profile.activityLevel}
            onChange={(e) =>
              onUpdateProfile({ ...profile, activityLevel: e.target.value as ActivityLevel })
            }
          >
            {ACTIVITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}（{opt.desc}）
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label className="field-label">健身目标</label>
          <select
            className="select"
            value={profile.goal}
            onChange={(e) =>
              onUpdateProfile({ ...profile, goal: e.target.value as FitnessGoal })
            }
          >
            {GOAL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}（{opt.desc}）
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label className="field-label">放纵餐周期提醒</label>
          <select
            className="select"
            value={profile.cheatDayIntervalDays ?? 7}
            onChange={(e) =>
              onUpdateProfile({
                ...profile,
                cheatDayIntervalDays: Number(e.target.value)
              })
            }
          >
            <option value={5}>每 5 天 1 次（较宽松）</option>
            <option value={7}>每 7 天 1 次（推荐，每周 1 天）</option>
            <option value={10}>每 10 天 1 次（减脂冲刺）</option>
            <option value={14}>每 14 天 1 次（严格自律）</option>
            <option value={0}>关闭放纵餐倒计时提醒</option>
          </select>
        </div>

        <div className="alert alert-info">
          <div>
            <strong>当前生效每日目标：</strong>
            <strong>{targets.nutrients.calories} kcal</strong>（蛋白 {targets.nutrients.protein}g /
            碳水 {targets.nutrients.carbs}g / 脂肪 {targets.nutrients.fat}g）
          </div>
          <div style={{ marginTop: 4, fontSize: 12 }}>
            基础代谢 {targets.bmr} + 日常活动/消化 {Math.max(0, targets.baseBurn - targets.bmr)} + 今日运动{' '}
            {targets.exerciseBurn} = 总消耗 {targets.tdee} kcal
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span className="field-label">
            手动微调每日目标（修改后热量会按新目标同步生效）
          </span>
          {targets.isCustomOverride && (
            <button type="button" className="btn btn-outline btn-sm" onClick={clearCustomOverrides}>
              <RotateCcw size={13} />
              恢复自动
            </button>
          )}
        </div>

        <div className="row-2">
          <div className="field">
            <label className="field-label">目标热量 (kcal)</label>
            <NumericInput
              min={100}
              allowEmpty
              placeholder={`自动 ${targets.nutrients.calories}`}
              value={profile.customCalories}
              onValueChange={(v) => onUpdateProfile({ ...profile, customCalories: v })}
            />
          </div>
          <div className="field">
            <label className="field-label">目标蛋白 (g)</label>
            <NumericInput
              min={1}
              allowEmpty
              placeholder={`自动 ${targets.nutrients.protein}g`}
              value={profile.customProtein}
              onValueChange={(v) => onUpdateProfile({ ...profile, customProtein: v })}
            />
          </div>
          <div className="field">
            <label className="field-label">目标碳水 (g)</label>
            <NumericInput
              min={1}
              allowEmpty
              placeholder={`自动 ${targets.nutrients.carbs}g`}
              value={profile.customCarbs}
              onValueChange={(v) => onUpdateProfile({ ...profile, customCarbs: v })}
            />
          </div>
          <div className="field">
            <label className="field-label">目标脂肪 (g)</label>
            <NumericInput
              min={1}
              allowEmpty
              placeholder={`自动 ${targets.nutrients.fat}g`}
              value={profile.customFat}
              onValueChange={(v) => onUpdateProfile({ ...profile, customFat: v })}
            />
          </div>
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <Bot size={17} color="#16191d" />
            拍照 AI 识图接口设置
          </h2>
        </div>
        <div className="muted-text">
          Key 仅保存在你的手机本地，直接向所选大模型接口发起请求，不经过任何第三方中转。
        </div>

        <div className="field">
          <label className="field-label">模型服务商预设</label>
          <select
            className="select"
            value={aiSettings.providerPreset}
            onChange={(e) => handlePresetChange(e.target.value as AIProviderPreset)}
          >
            {Object.entries(AI_PROVIDER_PRESETS).map(([key, info]) => (
              <option key={key} value={key}>
                {info.label}
              </option>
            ))}
          </select>
          <span className="muted-text">{AI_PROVIDER_PRESETS[aiSettings.providerPreset].hint}</span>
        </div>

        <div className="field">
          <label className="field-label">API Key</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type={showKey ? 'text' : 'password'}
              className="input"
              placeholder="粘贴你的 API Key"
              value={aiSettings.apiKey}
              onChange={(e) => onUpdateAISettings({ ...aiSettings, apiKey: e.target.value })}
            />
            <button
              type="button"
              className="icon-btn"
              aria-label="切换密钥显示"
              onClick={() => setShowKey((v) => !v)}
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div className="field">
          <label className="field-label">接口 Base URL</label>
          <input
            className="input"
            value={aiSettings.baseUrl}
            onChange={(e) => onUpdateAISettings({ ...aiSettings, baseUrl: e.target.value })}
          />
        </div>

        <div className="row-2">
          <div className="field">
            <label className="field-label">拍照视觉模型</label>
            <input
              className="input"
              value={aiSettings.model}
              onChange={(e) => onUpdateAISettings({ ...aiSettings, model: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label">问诊/月报文字模型（更快）</label>
            <input
              className="input"
              placeholder="留空则复用视觉模型"
              value={aiSettings.chatModel ?? ''}
              onChange={(e) => onUpdateAISettings({ ...aiSettings, chatModel: e.target.value })}
            />
          </div>
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">本地数据备份与安卓端使用</h2>
        </div>

        <div className="row-2">
          <button type="button" className="btn btn-secondary" onClick={handleExport}>
            <Download size={16} />
            导出备份文件
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            从文件恢复
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleCopyBackup}>
            复制备份文本
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setPasteBoxOpen((v) => !v)}
          >
            {pasteBoxOpen ? '收起粘贴框' : '粘贴文本恢复'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => handleImport(e.target.files?.[0])}
          />
        </div>

        {pasteBoxOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <textarea
              className="textarea"
              rows={4}
              placeholder="把之前复制的备份 JSON 文本粘贴到这里"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={handleImportText}>
              确认恢复数据
            </button>
          </div>
        )}

        <div className="alert alert-info" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <Smartphone size={15} />
            安卓手机使用方式
          </div>
          <div>
            1. <strong>云端免费打包 APK</strong>：代码推送到 GitHub 后，在 Actions 页面下载生成的 <code>app-debug.apk</code> 直接安装。
          </div>
          <div>
            2. <strong>PWA 桌面应用</strong>：浏览器打开线上 HTTPS 地址后点击「添加到主屏幕」，即可离线运行。
          </div>
        </div>
      </section>
    </>
  );
}
