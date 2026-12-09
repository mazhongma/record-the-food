import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Tag,
  Upload,
  X
} from 'lucide-react';
import {
  DEFAULT_FOOD_CATEGORIES,
  type AIProviderPreset,
  type AISettings,
  type ActivityLevel,
  type DailyTargets,
  type FitnessGoal,
  type FoodCategory,
  type Gender,
  type NutrientKey,
  type UserProfile
} from '../types/nutrition';
import { AI_PROVIDER_PRESETS } from '../services/aiVision';
import { exportAllData, importAllData } from '../services/storage';
import { exportTextFile } from '../utils/fileExport';
import {
  ACTIVITY_OPTIONS,
  CUSTOMIZABLE_MICRO_KEYS,
  GOAL_OPTIONS,
  MICRO_BASE_KEYS,
  MINERAL_NUTRIENT_KEYS,
  NUTRIENT_METADATA,
  VITAMIN_NUTRIENT_KEYS,
  formatNutrientValue
} from '../utils/nutrition';
import { NumericInput } from './NumericInput';

interface ProfileSettingsTabProps {
  profile: UserProfile;
  targets: DailyTargets;
  aiSettings: AISettings;
  categories: FoodCategory[];
  focusMicroSignal?: number;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdateAISettings: (next: AISettings) => void;
  onUpdateCategories: (next: FoodCategory[]) => void;
  onDataImported: () => void;
}

export function ProfileSettingsTab({
  profile,
  targets,
  aiSettings,
  categories,
  focusMicroSignal = 0,
  onUpdateProfile,
  onUpdateAISettings,
  onUpdateCategories,
  onDataImported
}: ProfileSettingsTabProps) {
  const [showKey, setShowKey] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [microExpanded, setMicroExpanded] = useState(() => focusMicroSignal > 0);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [catNotice, setCatNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const microSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusMicroSignal > 0) {
      setMicroExpanded(true);
      const timer = window.setTimeout(() => {
        microSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [focusMicroSignal]);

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

  const updateCustomNutrient = (key: NutrientKey, value: number | undefined) => {
    const prev = { ...(profile.customNutrients ?? {}) };
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      prev[key] = value;
    } else {
      delete prev[key];
    }
    const hasAny = Object.keys(prev).length > 0;
    onUpdateProfile({
      ...profile,
      customNutrients: hasAny ? prev : undefined
    });
  };

  const clearCustomMicronutrients = () => {
    onUpdateProfile({
      ...profile,
      customNutrients: undefined
    });
  };

  const customMicroCount = CUSTOMIZABLE_MICRO_KEYS.filter((key) => {
    const val = profile.customNutrients?.[key];
    return typeof val === 'number' && Number.isFinite(val) && val > 0;
  }).length;

  const renderMicroGroup = (title: string, keys: NutrientKey[]) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="field-label" style={{ color: '#474d55' }}>
        {title}
      </div>
      <div className="row-2">
        {keys.map((key) => {
          const meta = NUTRIENT_METADATA.find((m) => m.key === key)!;
          const customVal = profile.customNutrients?.[key];
          const isEdited = typeof customVal === 'number' && customVal > 0;
          const autoVal = formatNutrientValue(key, targets.autoNutrients[key]);
          return (
            <div className="field" key={key}>
              <label
                className="field-label"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                <span>
                  {meta.label} ({meta.unit})
                </span>
                {isEdited && (
                  <button
                    type="button"
                    onClick={() => updateCustomNutrient(key, undefined)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      padding: 0,
                      fontSize: 11,
                      color: 'var(--accent-ink)',
                      cursor: 'pointer'
                    }}
                  >
                    恢复
                  </button>
                )}
              </label>
              <NumericInput
                min={meta.decimals === 0 ? 1 : 0.01}
                allowEmpty
                ariaLabel={`${meta.label}建议量`}
                placeholder={`自动 ${autoVal}${meta.unit}`}
                style={
                  isEdited
                    ? { borderColor: 'var(--accent)', background: '#f5fbf8', fontWeight: 700 }
                    : undefined
                }
                value={customVal}
                onValueChange={(v) => updateCustomNutrient(key, v)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  const handleAddCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCatNotice({ type: 'err', text: '请输入分类名称' });
      return;
    }
    if (trimmed === '全部' || trimmed === '我的自定义') {
      setCatNotice({ type: 'err', text: '「全部」和「我的自定义」为系统内置筛选项，请换一个名称' });
      return;
    }
    if (categories.includes(trimmed)) {
      setCatNotice({ type: 'err', text: `分类「${trimmed}」已经存在` });
      return;
    }
    onUpdateCategories([...categories, trimmed]);
    setNewCategoryName('');
    setCatNotice({ type: 'ok', text: `已新增食物分类「${trimmed}」，记一餐与 AI 识别已同步可用` });
  };

  const handleDeleteCategory = (cat: FoodCategory) => {
    if (categories.length <= 1) {
      setCatNotice({ type: 'err', text: '至少保留 1 个食物分类' });
      return;
    }
    onUpdateCategories(categories.filter((c) => c !== cat));
    setCatNotice({ type: 'ok', text: `已删除分类「${cat}」（原有食物卡片会保留，可随时重新归类）` });
  };

  const handleResetCategories = () => {
    onUpdateCategories([...DEFAULT_FOOD_CATEGORIES]);
    setCatNotice({ type: 'ok', text: '已恢复默认食物分类列表' });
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
              placeholder={`自动 ${targets.autoNutrients.calories}`}
              value={profile.customCalories}
              onValueChange={(v) => onUpdateProfile({ ...profile, customCalories: v })}
            />
          </div>
          <div className="field">
            <label className="field-label">目标蛋白 (g)</label>
            <NumericInput
              min={1}
              allowEmpty
              placeholder={`自动 ${targets.autoNutrients.protein}g`}
              value={profile.customProtein}
              onValueChange={(v) => onUpdateProfile({ ...profile, customProtein: v })}
            />
          </div>
          <div className="field">
            <label className="field-label">目标碳水 (g)</label>
            <NumericInput
              min={1}
              allowEmpty
              placeholder={`自动 ${targets.autoNutrients.carbs}g`}
              value={profile.customCarbs}
              onValueChange={(v) => onUpdateProfile({ ...profile, customCarbs: v })}
            />
          </div>
          <div className="field">
            <label className="field-label">目标脂肪 (g)</label>
            <NumericInput
              min={1}
              allowEmpty
              placeholder={`自动 ${targets.autoNutrients.fat}g`}
              value={profile.customFat}
              onValueChange={(v) => onUpdateProfile({ ...profile, customFat: v })}
            />
          </div>
        </div>

        <div
          ref={microSectionRef}
          style={{
            marginTop: 4,
            padding: '10px 12px',
            borderRadius: 12,
            border: '1px solid var(--border)',
            background: '#fafbf9',
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}
        >
          <div className="row-between" style={{ gap: 8 }}>
            <button
              type="button"
              onClick={() => setMicroExpanded((v) => !v)}
              style={{
                flex: 1,
                border: 'none',
                background: 'transparent',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                textAlign: 'left',
                cursor: 'pointer',
                color: 'var(--ink)',
                fontWeight: 600,
                fontSize: 13
              }}
            >
              <SlidersHorizontal size={14} color="var(--accent-ink)" />
              <span>微调微量元素与纤维/钠建议量（14 项）</span>
              {customMicroCount > 0 && (
                <span className="tag tag-custom">已改 {customMicroCount} 项</span>
              )}
              <span style={{ marginLeft: 'auto', color: 'var(--muted)', display: 'inline-flex' }}>
                {microExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
            </button>
            {customMicroCount > 0 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ padding: '4px 8px', fontSize: 11.5, minHeight: 28 }}
                onClick={clearCustomMicronutrients}
              >
                <RotateCcw size={12} />
                恢复推荐值
              </button>
            )}
          </div>

          {microExpanded && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="muted-text">
                留空即使用按性别/年龄计算的参考值；修改后首页进度条、统计缺口和 AI 问诊会同步生效。
              </div>
              {renderMicroGroup('膳食纤维与钠', MICRO_BASE_KEYS)}
              <div className="divider" />
              {renderMicroGroup('矿物质', MINERAL_NUTRIENT_KEYS)}
              <div className="divider" />
              {renderMicroGroup('维生素', VITAMIN_NUTRIENT_KEYS)}
            </div>
          )}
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
          <h2 className="card-title">
            <Tag size={17} color="#16191d" />
            食物分类管理
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleResetCategories}>
            <RotateCcw size={13} />
            恢复默认
          </button>
        </div>
        <div className="muted-text">
          新增或删除后，「记一餐」「食物库」筛选栏以及 AI 拍照识图的自动分类列表都会同步更新。
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            placeholder="输入新分类名称（如：烘焙甜点、川湘菜、便当）"
            maxLength={16}
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCategory();
              }
            }}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ flexShrink: 0 }}
            onClick={handleAddCategory}
          >
            <Plus size={14} />
            新增
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {categories.map((cat) => (
            <span
              key={cat}
              className="chip"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                paddingRight: 6,
                background: '#f5f6f8',
                color: '#16191d'
              }}
            >
              <span>{cat}</span>
              <button
                type="button"
                aria-label={`删除分类 ${cat}`}
                title={categories.length <= 1 ? '至少保留 1 个分类' : `删除分类 ${cat}`}
                disabled={categories.length <= 1}
                onClick={() => handleDeleteCategory(cat)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 2,
                  display: 'inline-flex',
                  alignItems: 'center',
                  cursor: categories.length <= 1 ? 'not-allowed' : 'pointer',
                  color: categories.length <= 1 ? '#c5c9cf' : '#6c727b'
                }}
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>

        {catNotice && (
          <div className={`alert ${catNotice.type === 'err' ? 'alert-error' : 'alert-success'}`}>
            {catNotice.text}
          </div>
        )}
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
