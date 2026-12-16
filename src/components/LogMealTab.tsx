import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  Camera,
  Check,
  ChevronRight,
  Coffee,
  ImagePlus,
  Layers,
  Loader2,
  MessageSquareText,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunrise,
  Trash2,
  Utensils,
  X
} from 'lucide-react';
import type {
  AISettings,
  FoodCategory,
  FoodItem,
  FoodLogEntry,
  LogInputMode,
  MealCombo,
  MealType,
  NutrientMode,
  NutrientValues
} from '../types/nutrition';
import {
  compressImageFile,
  recognizeFoodFromImage,
  recognizeFoodFromText,
  refineFoodRecognition
} from '../services/aiVision';
import {
  MEAL_OPTIONS,
  NUTRIENT_METADATA,
  buildLogsFromMealCombo,
  convertPerServingToPer100g,
  formatNutrientValue,
  getVisibleNutrientKeys,
  scaleNutrients,
  sumNutrients
} from '../utils/nutrition';
import { FoodEditorCard } from './FoodEditorCard';
import { NumericInput } from './NumericInput';

export interface LogAIActivityState {
  loading: boolean;
  ready: boolean;
  hasDraft: boolean;
  mode: 'photo' | 'text';
  itemCount: number;
  mealLabel: string;
}

interface LogMealTabProps {
  selectedDate: string;
  allFoods: FoodItem[];
  mealCombos: MealCombo[];
  categories: FoodCategory[];
  foodLastUsed: Record<string, number>;
  nutrientMode: NutrientMode;
  aiSettings: AISettings;
  onAddLogs: (entries: FoodLogEntry[]) => void;
  onSaveFoodItem: (item: FoodItem) => void;
  onMarkComboUsed: (comboId: string) => void;
  onGoToComboLibrary: () => void;
  onAIStatusChange?: (status: LogAIActivityState) => void;
  onGoToSettings: () => void;
  onGoToDashboard: () => void;
}

interface EditableAIItem {
  localId: string;
  checked: boolean;
  name: string;
  category: FoodCategory;
  baseGrams: number;
  currentGrams: number;
  baseNutrients: NutrientValues;
  servingLabel: string;
  confidenceNote?: string;
  savedFoodId?: string;
}

const MEAL_CARDS: { value: MealType; label: string; hint: string; icon: typeof Sun }[] = [
  { value: 'breakfast', label: '早餐', hint: '开启活力的一餐', icon: Sunrise },
  { value: 'lunch', label: '午餐', hint: '补充主食与蛋白质', icon: Sun },
  { value: 'dinner', label: '晚餐', hint: '控卡收尾、轻负担', icon: Moon },
  { value: 'snack', label: '加餐', hint: '练前练后或小零食', icon: Coffee }
];

export function formatLastUsed(ts?: number): string {
  if (!ts) return '';
  const dt = new Date(ts);
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}`;
}

export function LogMealTab({
  selectedDate,
  allFoods,
  mealCombos,
  categories,
  foodLastUsed,
  nutrientMode,
  aiSettings,
  onAddLogs,
  onSaveFoodItem,
  onMarkComboUsed,
  onGoToComboLibrary,
  onAIStatusChange,
  onGoToSettings,
  onGoToDashboard
}: LogMealTabProps) {
  // 每次进入「记一餐」先弹出大卡片让用户明确选择餐别
  const [mealChosen, setMealChosen] = useState(false);
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [subMode, setSubMode] = useState<'ai' | 'library'>('library');

  // AI 识图 / 文字估重状态
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [aiInputMode, setAiInputMode] = useState<'photo' | 'text'>('photo');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [thumbDataUrl, setThumbDataUrl] = useState('');
  const [aiHint, setAiHint] = useState('');
  const [textDescription, setTextDescription] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRefining, setAiRefining] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiItems, setAiItems] = useState<EditableAIItem[]>([]);
  const [alsoSaveToLibrary, setAlsoSaveToLibrary] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!onAIStatusChange) return;
    const loading = aiLoading || aiRefining;
    const ready = !loading && aiItems.length > 0;
    const hasDraft =
      loading ||
      ready ||
      Boolean(previewDataUrl) ||
      Boolean(textDescription.trim());
    const mealLabel = MEAL_OPTIONS.find((m) => m.value === mealType)?.label ?? '本餐';
    onAIStatusChange({
      loading,
      ready,
      hasDraft,
      mode: aiInputMode,
      itemCount: aiItems.length,
      mealLabel
    });
  }, [
    onAIStatusChange,
    aiLoading,
    aiRefining,
    aiItems.length,
    previewDataUrl,
    textDescription,
    aiInputMode,
    mealType
  ]);

  // 食物库选择状态（分两步：先选食物卡片 -> 再进入分量确认页添加到一餐）
  const filterCategories = useMemo<string[]>(
    () => ['全部', '常用套餐', '我的自定义', ...categories],
    [categories]
  );
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('全部');
  const [selectedFoodId, setSelectedFoodId] = useState<string>('');
  const [inputMode, setInputMode] = useState<LogInputMode>('servings');
  const [servingsValue, setServingsValue] = useState<number>(1);
  const [gramsValue, setGramsValue] = useState<number>(100);
  const [editingServingPreset, setEditingServingPreset] = useState(false);
  const [draftServingGrams, setDraftServingGrams] = useState<number>(100);
  const [editingPresetBox, setEditingPresetBox] = useState(false);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [expandedComboId, setExpandedComboId] = useState<string>('');
  const [comboOverrides, setComboOverrides] = useState<
    Record<string, { checked: boolean; totalGrams: number }>
  >({});

  const selectedFood = useMemo(
    () => (selectedFoodId ? allFoods.find((f) => f.id === selectedFoodId) ?? null : null),
    [allFoods, selectedFoodId]
  );

  useEffect(() => {
    if (selectedFoodId && !selectedFood) {
      setSelectedFoodId('');
      setEditingServingPreset(false);
      setEditingPresetBox(false);
    }
  }, [selectedFood, selectedFoodId]);

  useEffect(() => {
    if (!filterCategories.includes(activeCategory)) {
      setActiveCategory('全部');
    }
  }, [filterCategories, activeCategory]);

  const filteredFoods = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allFoods.filter((food) => {
      if (activeCategory === '我的自定义' && !food.isCustom) return false;
      if (
        activeCategory !== '全部' &&
        activeCategory !== '常用套餐' &&
        activeCategory !== '我的自定义' &&
        food.category !== activeCategory
      ) {
        return false;
      }
      if (q && !food.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allFoods, searchText, activeCategory]);

  const filteredCombos = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return [...mealCombos]
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.items.some((i) => i.foodName.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (b.lastUsedAt ?? b.createdAt) - (a.lastUsedAt ?? a.createdAt));
  }, [mealCombos, searchText]);

  const handleApplyMealCombo = (
    combo: MealCombo,
    overrides?: Record<string, { checked: boolean; totalGrams: number }>
  ) => {
    const entries = buildLogsFromMealCombo(combo, selectedDate, mealType, overrides);
    if (entries.length === 0) return;
    onAddLogs(entries);
    onMarkComboUsed(combo.id);
    const mealName = MEAL_OPTIONS.find((m) => m.value === mealType)?.label ?? '本餐';
    setSavedToast(`已将套餐「${combo.name}」（共 ${entries.length} 项）记入${mealName}`);
    setExpandedComboId('');
    setComboOverrides({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeTotalGrams = useMemo(() => {
    if (!selectedFood) return 0;
    if (inputMode === 'servings') {
      return Math.max(0, Math.round(servingsValue * selectedFood.gramsPerServing * 10) / 10);
    }
    return Math.max(0, Math.round(gramsValue * 10) / 10);
  }, [selectedFood, inputMode, servingsValue, gramsValue]);

  const activeScaledNutrients = useMemo(() => {
    if (!selectedFood) return null;
    return scaleNutrients(selectedFood.per100g, activeTotalGrams);
  }, [selectedFood, activeTotalGrams]);

  const handleImagePick = async (file?: File) => {
    if (!file) return;
    setAiError('');
    setAiSummary('');
    setAiItems([]);
    setSavedToast('');
    try {
      const { dataUrl, thumbUrl } = await compressImageFile(file);
      setPreviewDataUrl(dataUrl);
      setThumbDataUrl(thumbUrl);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '读取照片失败');
    }
  };

  const handleCancelAI = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setAiLoading(false);
    setAiRefining(false);
    setAiError('已取消本次 AI 估算');
  };

  const handleClearAIDraft = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setAiLoading(false);
    setAiRefining(false);
    setPreviewDataUrl('');
    setThumbDataUrl('');
    setAiHint('');
    setTextDescription('');
    setFollowUpNote('');
    setAiSummary('');
    setAiItems([]);
    setAiError('');
  };

  const handleRunAI = async () => {
    if (aiInputMode === 'photo' && !previewDataUrl) {
      setAiError('请先拍照或选择一张食物照片（或切换到“纯文字描述”）');
      return;
    }
    if (aiInputMode === 'text' && !textDescription.trim()) {
      setAiError('请先描述吃了什么食物及大概份量');
      return;
    }
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setAiLoading(true);
    setAiError('');
    setSavedToast('');
    try {
      const res =
        aiInputMode === 'photo'
          ? await recognizeFoodFromImage(
              previewDataUrl,
              aiSettings,
              aiHint,
              categories,
              controller.signal
            )
          : await recognizeFoodFromText(
              textDescription,
              aiSettings,
              categories,
              controller.signal
            );
      setAiSummary(res.summary);
      setFollowUpNote('');
      setAiItems(
        res.items.map((item, idx) => ({
          localId: `${Date.now()}-${idx}`,
          checked: true,
          name: item.name,
          category: item.category,
          baseGrams: item.estimatedGrams,
          currentGrams: item.estimatedGrams,
          baseNutrients: item.nutrients,
          servingLabel: item.servingLabel,
          confidenceNote: item.confidenceNote
        }))
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAiError(err instanceof Error ? err.message : 'AI 识别出错');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setAiLoading(false);
    }
  };

  const handleRefineAI = async () => {
    if (aiItems.length === 0) return;
    if (!followUpNote.trim()) {
      setAiError('请先填写补充说明（如菜品纠错、实际吃了多少、是否少油等）');
      return;
    }
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setAiRefining(true);
    setAiError('');
    setSavedToast('');
    try {
      const previousItems = aiItems.map((item) => {
        const scaled = getScaledAINutrients(item);
        return {
          name: item.name,
          category: item.category,
          grams: item.currentGrams,
          calories: Math.round(scaled.calories),
          protein: scaled.protein,
          carbs: scaled.carbs,
          fat: scaled.fat
        };
      });
      const res = await refineFoodRecognition({
        imageDataUrl: aiInputMode === 'photo' && previewDataUrl ? previewDataUrl : undefined,
        previousItems,
        followUpNote,
        settings: aiSettings,
        categories,
        signal: controller.signal
      });
      setAiSummary(res.summary);
      setAiItems(
        res.items.map((item, idx) => ({
          localId: `${Date.now()}-r-${idx}`,
          checked: true,
          name: item.name,
          category: item.category,
          baseGrams: item.estimatedGrams,
          currentGrams: item.estimatedGrams,
          baseNutrients: item.nutrients,
          servingLabel: item.servingLabel,
          confidenceNote: item.confidenceNote
        }))
      );
      setFollowUpNote('');
      setSavedToast('已根据你的补充说明重新完成判断');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAiError(err instanceof Error ? err.message : 'AI 重新判断出错');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setAiRefining(false);
    }
  };

  const getScaledAINutrients = (item: EditableAIItem): NutrientValues => {
    const per100g = convertPerServingToPer100g(item.baseNutrients, item.baseGrams);
    return scaleNutrients(per100g, item.currentGrams);
  };

  const saveAIItemToLibrary = (item: EditableAIItem, idxOffset = 0): string => {
    if (item.savedFoodId) return item.savedFoodId;
    const foodId = `custom-ai-${Date.now()}-${idxOffset}`;
    const per100g = convertPerServingToPer100g(item.baseNutrients, item.baseGrams);
    onSaveFoodItem({
      id: foodId,
      name: item.name.trim() || '识别食物',
      category: item.category || '其他',
      isCustom: true,
      servingLabel: item.servingLabel || '份',
      gramsPerServing: Math.max(1, item.currentGrams || 100),
      per100g,
      note: aiInputMode === 'photo' && previewDataUrl ? '由拍照 AI 识别保存' : '由 AI 文字估重保存'
    });
    setAiItems((prev) =>
      prev.map((row) => (row.localId === item.localId ? { ...row, savedFoodId: foodId } : row))
    );
    return foodId;
  };

  const handleSaveAIItems = () => {
    const selected = aiItems.filter((item) => item.checked && item.currentGrams > 0);
    if (selected.length === 0) {
      setAiError('请至少勾选一项食物');
      return;
    }
    const entries: FoodLogEntry[] = selected.map((item, idx) => {
      const linkedFoodId =
        item.savedFoodId ?? (alsoSaveToLibrary ? saveAIItemToLibrary(item, idx) : undefined);
      return {
        id: `log-ai-${Date.now()}-${idx}`,
        date: selectedDate,
        mealType,
        foodName: item.name,
        source: 'ai',
        foodItemId: linkedFoodId,
        inputMode: 'grams',
        quantity: item.currentGrams,
        gramsPerServing: item.currentGrams,
        servingLabel: item.servingLabel,
        totalGrams: item.currentGrams,
        nutrients: getScaledAINutrients(item),
        aiNotes: item.confidenceNote,
        imageThumb: aiInputMode === 'photo' && thumbDataUrl ? thumbDataUrl : undefined,
        createdAt: Date.now() + idx
      };
    });
    onAddLogs(entries);
    setSavedToast(
      alsoSaveToLibrary
        ? `已保存 ${entries.length} 项到「${selectedDate}」并加入食物库`
        : `已保存 ${entries.length} 项到「${selectedDate}」`
    );
    setAiItems([]);
    setPreviewDataUrl('');
    setThumbDataUrl('');
    setAiHint('');
    setTextDescription('');
    setAiSummary('');
  };

  const handleSaveFoodFromLibrary = () => {
    if (!selectedFood || !activeScaledNutrients || activeTotalGrams <= 0) return;
    const entry: FoodLogEntry = {
      id: `log-lib-${Date.now()}`,
      date: selectedDate,
      mealType,
      foodName: selectedFood.name,
      source: selectedFood.isCustom ? 'custom' : 'preset',
      foodItemId: selectedFood.id,
      inputMode,
      quantity: inputMode === 'servings' ? servingsValue : activeTotalGrams,
      gramsPerServing: selectedFood.gramsPerServing,
      servingLabel: selectedFood.servingLabel,
      totalGrams: activeTotalGrams,
      nutrients: activeScaledNutrients,
      createdAt: Date.now()
    };
    onAddLogs([entry]);
    const mealName = MEAL_OPTIONS.find((m) => m.value === mealType)?.label ?? '本餐';
    setSavedToast(`已添加到${mealName}：${selectedFood.name}（${activeTotalGrams}g）`);
    // 添加完成后回到选食物卡片步骤，方便继续加同一餐的下一道食物
    setSelectedFoodId('');
    setEditingServingPreset(false);
    setEditingPresetBox(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyQuickServingGrams = () => {
    if (!selectedFood || draftServingGrams <= 0) return;
    const rounded = Math.round(draftServingGrams * 10) / 10;
    onSaveFoodItem({
      ...selectedFood,
      gramsPerServing: rounded
    });
    setGramsValue(rounded);
    setEditingServingPreset(false);
    setSavedToast(`已将「${selectedFood.name}」的每 1 ${selectedFood.servingLabel} 改为 ${rounded}g`);
  };

  const visibleKeys = getVisibleNutrientKeys(nutrientMode);

  if (!mealChosen) {
    return (
      <section className="card meal-picker-stage">
        <div style={{ textAlign: 'center', marginBottom: 14 }}>
          <span className="section-label">{selectedDate}</span>
          <h2 className="date-title" style={{ justifyContent: 'center', marginTop: 4 }}>
            这一顿记在哪里？
          </h2>
          <div className="muted-text" style={{ marginTop: 4 }}>
            先选餐别再记录，避免记混时间段
          </div>
        </div>

        <div className="meal-card-grid">
          {MEAL_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.value}
                type="button"
                className="meal-big-card"
                onClick={() => {
                  setMealType(card.value);
                  setMealChosen(true);
                }}
              >
                <span className="meal-big-icon">
                  <Icon size={24} />
                </span>
                <span className="meal-big-title">{card.label}</span>
                <span className="meal-big-hint">{card.hint}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="seg-tabs">
        <button
          type="button"
          className={`seg-btn ${subMode === 'library' ? 'active' : ''}`}
          onClick={() => {
            setSubMode('library');
            setSavedToast('');
          }}
        >
          <Utensils size={16} />
          食物库 / 自定义
        </button>
        <button
          type="button"
          className={`seg-btn ${subMode === 'ai' ? 'active' : ''}`}
          onClick={() => {
            setSubMode('ai');
            setSavedToast('');
          }}
        >
          <Sparkles size={16} />
          AI 估重（拍照 / 文字）
        </button>
      </div>

      <section className="card" style={{ padding: '10px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="field-label">记录餐别（{selectedDate}）</span>
          <div className="chip-scroll">
            {MEAL_OPTIONS.map((m) => (
              <button
                key={m.value}
                type="button"
                className={`chip ${mealType === m.value ? 'active' : ''}`}
                onClick={() => setMealType(m.value)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {savedToast && (
        <div className="alert alert-success" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span>{savedToast}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={onGoToDashboard}>
            看今日汇总
          </button>
        </div>
      )}

      {subMode === 'ai' ? (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
            <div className="seg-tabs" style={{ flex: 1 }}>
              <button
                type="button"
                className={`seg-btn ${aiInputMode === 'photo' ? 'active' : ''}`}
                disabled={aiLoading || aiRefining}
                onClick={() => {
                  setAiInputMode('photo');
                  setAiError('');
                }}
              >
                <Camera size={15} />
                拍照 / 相册
              </button>
              <button
                type="button"
                className={`seg-btn ${aiInputMode === 'text' ? 'active' : ''}`}
                disabled={aiLoading || aiRefining}
                onClick={() => {
                  setAiInputMode('text');
                  setAiError('');
                }}
              >
                <MessageSquareText size={15} />
                纯文字描述
              </button>
            </div>
            {(previewDataUrl || textDescription.trim() || aiItems.length > 0) &&
              !aiLoading &&
              !aiRefining && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleClearAIDraft}
                  title="清空当前估算内容与结果"
                >
                  <RotateCcw size={13} />
                  清空
                </button>
              )}
          </div>

          {!aiSettings.apiKey.trim() && (
            <div className="alert alert-info">
              <div>还没配置大模型 API Key（推荐智谱 GLM-4V / GLM-4-Flash，有免费额度）。</div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ marginTop: 8 }}
                onClick={onGoToSettings}
              >
                去“我的设置”填入 Key
              </button>
            </div>
          )}

          {aiInputMode === 'photo' ? (
            <>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={(e) => handleImagePick(e.target.files?.[0])}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => handleImagePick(e.target.files?.[0])}
              />

              <div className="row-2">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera size={17} />
                  打开相机拍照
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => galleryInputRef.current?.click()}
                >
                  <ImagePlus size={17} />
                  从相册选图
                </button>
              </div>

              {previewDataUrl && (
                <>
                  <div style={{ position: 'relative' }}>
                    <img src={previewDataUrl} alt="食物预览" className="preview-img" />
                    {!aiLoading && !aiRefining && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ position: 'absolute', top: 8, right: 8 }}
                        onClick={() => {
                          setPreviewDataUrl('');
                          setThumbDataUrl('');
                        }}
                      >
                        <Trash2 size={13} />
                        移除照片
                      </button>
                    )}
                  </div>
                  <div className="field">
                    <label className="field-label">补充说明（可选，提升估重准确度）</label>
                    <input
                      className="input"
                      placeholder="例如：米饭只吃了一半、鸡腿已去皮、少油水煮"
                      value={aiHint}
                      onChange={(e) => setAiHint(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    disabled={aiLoading}
                    onClick={handleRunAI}
                  >
                    {aiLoading ? <Loader2 size={17} className="spin" /> : <Sparkles size={17} />}
                    {aiLoading ? 'AI 正在识别食物与重量...' : '开始识别热量与营养'}
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <div className="field">
                <label className="field-label">
                  直接用文字描述这顿吃了什么（不用拍照，优先调用快速文字模型）
                </label>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="例如：午饭吃了一碗米饭（约180g）、两块清蒸鸡胸肉、一盘少油蒜蓉生菜"
                  value={textDescription}
                  onChange={(e) => setTextDescription(e.target.value)}
                />
              </div>

              <div className="chip-scroll">
                {[
                  '一碗米饭、一盒水煮鸡胸肉、一盘清炒西兰花',
                  '一个全麦鸡肉三明治和一杯无糖冰美式',
                  '外卖黄焖鸡米饭（鸡肉吃完，米饭吃了一半）',
                  '两个水煮蛋、一片全麦面包、250ml 低脂牛奶'
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="chip"
                    onClick={() => setTextDescription(sample)}
                  >
                    示例：{sample.slice(0, 12)}…
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={aiLoading || !textDescription.trim()}
                onClick={handleRunAI}
              >
                {aiLoading ? <Loader2 size={17} className="spin" /> : <Sparkles size={17} />}
                {aiLoading ? 'AI 正在根据描述估算重量...' : '根据文字估算热量与营养'}
              </button>
            </>
          )}

          {aiLoading && (
            <div className="ai-working-bar">
              <Loader2 size={16} className="spin" />
              <span style={{ flex: 1 }}>
                {aiInputMode === 'photo'
                  ? '正在上传照片并估算菜品重量（切到别的页面也能在后台继续）...'
                  : '正在解析饮食描述并估算重量与营养（切到别的页面也能在后台继续）...'}
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ padding: '4px 10px', minHeight: 28, fontSize: 12 }}
                onClick={handleCancelAI}
              >
                取消
              </button>
            </div>
          )}

          {aiError && <div className="alert alert-error">{aiError}</div>}

          {aiItems.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {aiSummary && <div className="alert alert-info">{aiSummary}</div>}

              {aiItems.map((item) => {
                const scaled = getScaledAINutrients(item);
                return (
                  <div
                    key={item.localId}
                    className="food-card"
                    style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, flex: 1 }}>
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={(e) =>
                            setAiItems((prev) =>
                              prev.map((row) =>
                                row.localId === item.localId
                                  ? { ...row, checked: e.target.checked }
                                  : row
                              )
                            )
                          }
                        />
                        <input
                          className="input"
                          style={{ padding: '6px 9px', fontWeight: 700 }}
                          value={item.name}
                          onChange={(e) =>
                            setAiItems((prev) =>
                              prev.map((row) =>
                                row.localId === item.localId ? { ...row, name: e.target.value } : row
                              )
                            )
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className={`btn btn-sm ${item.savedFoodId ? 'btn-secondary' : 'btn-outline'}`}
                        disabled={Boolean(item.savedFoodId)}
                        title="加入食物库方便下次直接选用"
                        onClick={() => {
                          saveAIItemToLibrary(item);
                          setSavedToast(`已将「${item.name}」加入食物库`);
                        }}
                      >
                        {item.savedFoodId ? <Check size={14} /> : <BookmarkPlus size={14} />}
                        {item.savedFoodId ? '已入库' : '加入食物库'}
                      </button>
                    </div>

                    <div className="row-2" style={{ alignItems: 'center' }}>
                      <div className="field">
                        <span className="field-label">食物分类（AI 自动识别，可改）</span>
                        <select
                          className="select"
                          style={{ padding: '8px 10px' }}
                          value={item.category}
                          disabled={Boolean(item.savedFoodId)}
                          onChange={(e) =>
                            setAiItems((prev) =>
                              prev.map((row) =>
                                row.localId === item.localId
                                  ? { ...row, category: e.target.value as FoodCategory }
                                  : row
                              )
                            )
                          }
                        >
                          {(categories.includes(item.category)
                            ? categories
                            : [...categories, item.category]
                          ).map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <span className="field-label">估算重量（克 g，可手动微调）</span>
                        <NumericInput
                          min={1}
                          emptyFallback={100}
                          value={item.currentGrams}
                          onValueChange={(v) => {
                            const g = Math.max(0, v ?? 0);
                            setAiItems((prev) =>
                              prev.map((row) =>
                                row.localId === item.localId ? { ...row, currentGrams: g } : row
                              )
                            );
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ fontSize: 13 }}>
                      <strong>{Math.round(scaled.calories)} kcal</strong>
                      <span className="muted-text" style={{ marginLeft: 8 }}>
                        蛋 {scaled.protein}g · 碳 {scaled.carbs}g · 脂 {scaled.fat}g
                      </span>
                    </div>

                    {item.confidenceNote && (
                      <div className="muted-text">估重说明：{item.confidenceNote}</div>
                    )}
                  </div>
                );
              })}

              <div
                style={{
                  background: '#f6f7f3',
                  border: '1px solid var(--line)',
                  borderRadius: 14,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div className="field-label">识别不够准？补充说明让 AI 进一步判断</div>
                <textarea
                  className="textarea"
                  rows={2}
                  style={{ background: '#ffffff' }}
                  placeholder="例如：红烧肉其实是卤豆干、米饭只吃了一半、青菜过水去油了、汤没喝"
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                />
                <div className="chip-scroll">
                  {['只吃了一半', '过水去油', '没喝汤', '鸡肉已去皮', '碗比较浅，份量偏小'].map(
                    (phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        className="chip"
                        onClick={() =>
                          setFollowUpNote((prev) => (prev ? `${prev}，${phrase}` : phrase))
                        }
                      >
                        + {phrase}
                      </button>
                    )
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm btn-block"
                  disabled={aiRefining || !followUpNote.trim()}
                  onClick={handleRefineAI}
                >
                  {aiRefining ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
                  {aiRefining ? 'AI 正在结合说明重新判断...' : '提交补充说明，重新判断'}
                </button>
                {aiRefining && (
                  <div className="ai-working-bar">
                    <Loader2 size={15} className="spin" />
                    <span style={{ flex: 1 }}>AI 正在结合你的补充说明重新计算营养...</span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ padding: '4px 10px', minHeight: 28, fontSize: 12 }}
                      onClick={handleCancelAI}
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#474d55', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={alsoSaveToLibrary}
                  onChange={(e) => setAlsoSaveToLibrary(e.target.checked)}
                />
                同时将勾选的食物加入食物库（方便下次直接选用）
              </label>

              <button type="button" className="btn btn-primary btn-block" onClick={handleSaveAIItems}>
                <Check size={17} />
                确认写入今日记录
              </button>
            </div>
          )}
        </section>
      ) : selectedFood && activeScaledNutrients ? (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row-between" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSelectedFoodId('');
                setEditingServingPreset(false);
                setEditingPresetBox(false);
              }}
            >
              <ArrowLeft size={15} />
              重选食物
            </button>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${editingPresetBox ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setEditingPresetBox((v) => !v);
                  setEditingServingPreset(false);
                }}
              >
                <Pencil size={13} />
                {editingPresetBox ? '收起编辑' : '编辑预设'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${editingServingPreset ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setDraftServingGrams(selectedFood.gramsPerServing);
                  setEditingServingPreset((s) => !s);
                  setEditingPresetBox(false);
                }}
              >
                <SlidersHorizontal size={13} />
                1{selectedFood.servingLabel}={selectedFood.gramsPerServing}g
              </button>
            </div>
          </div>

          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">
              <Scale size={17} color="var(--accent)" />
              {selectedFood.name}
            </h2>
            <span className="tag">{selectedFood.category}</span>
          </div>

          {editingServingPreset && (
            <div className="alert alert-info" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                自定义该食物的每份重量（如需改详细营养素，请在底部「食物库」点编辑）
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="muted-text" style={{ flexShrink: 0 }}>
                  1 {selectedFood.servingLabel} =
                </span>
                <NumericInput
                  min={0.5}
                  emptyFallback={selectedFood.gramsPerServing}
                  value={draftServingGrams}
                  onValueChange={(v) => setDraftServingGrams(v ?? 0)}
                  style={{ width: 90, textAlign: 'center', fontWeight: 700, padding: '8px' }}
                />
                <span className="muted-text">克</span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleApplyQuickServingGrams}
                >
                  保存规格
                </button>
              </div>
            </div>
          )}

          {editingPresetBox && (
            <FoodEditorCard
              initialFood={selectedFood}
              categories={categories}
              compact
              title={`编辑「${selectedFood.name}」预设`}
              onCancel={() => setEditingPresetBox(false)}
              onSave={(updated) => {
                onSaveFoodItem(updated);
                if (inputMode === 'grams') {
                  setGramsValue(updated.gramsPerServing);
                }
                setDraftServingGrams(updated.gramsPerServing);
                setEditingPresetBox(false);
                setSavedToast(
                  `已更新「${updated.name}」预设（1${updated.servingLabel}=${updated.gramsPerServing}g）`
                );
              }}
            />
          )}

          <div className="seg-tabs">
            <button
              type="button"
              className={`seg-btn ${inputMode === 'servings' ? 'active' : ''}`}
              onClick={() => setInputMode('servings')}
            >
              按数量（{selectedFood.servingLabel}）
            </button>
            <button
              type="button"
              className={`seg-btn ${inputMode === 'grams' ? 'active' : ''}`}
              onClick={() => setInputMode('grams')}
            >
              按质量（克 g）
            </button>
          </div>

          {inputMode === 'servings' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setServingsValue((v) => Math.max(0.5, Number((v - 0.5).toFixed(2))))}
                >
                  -0.5
                </button>
                <NumericInput
                  min={0.1}
                  emptyFallback={1}
                  ariaLabel="数量"
                  style={{ textAlign: 'center', fontWeight: 700 }}
                  value={servingsValue}
                  onValueChange={(v) => setServingsValue(Math.max(0, v ?? 0))}
                />
                <span style={{ fontWeight: 700, minWidth: 24 }}>{selectedFood.servingLabel}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setServingsValue((v) => Number((v + 0.5).toFixed(2)))}
                >
                  +0.5
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setServingsValue((v) => Number((v + 1).toFixed(2)))}
                >
                  +1
                </button>
              </div>
              <div className="muted-text">当前折合总重：{activeTotalGrams} 克</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <NumericInput
                  min={1}
                  emptyFallback={100}
                  ariaLabel="重量克数"
                  style={{ fontWeight: 700 }}
                  value={gramsValue}
                  onValueChange={(v) => setGramsValue(Math.max(0, v ?? 0))}
                />
                <span style={{ fontWeight: 700 }}>克 (g)</span>
              </div>
              <div className="chip-scroll">
                {[5, 30, 50, 100, 150, 200, 250].map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`chip ${gramsValue === g ? 'active' : ''}`}
                    onClick={() => setGramsValue(g)}
                  >
                    {g}g
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              background: '#f6f7f3',
              borderRadius: 12,
              padding: 10,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 6
            }}
          >
            {visibleKeys.map((key) => {
              const meta = NUTRIENT_METADATA.find((item) => item.key === key)!;
              return (
                <div key={key} style={{ fontSize: 12 }}>
                  <span className="muted-text">{meta.label.replace('（建议上限）', '')}：</span>
                  <strong>
                    {formatNutrientValue(key, activeScaledNutrients[key])}
                    {meta.unit}
                  </strong>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={activeTotalGrams <= 0}
            onClick={handleSaveFoodFromLibrary}
          >
            <Check size={17} />
            确认添加到{MEAL_OPTIONS.find((m) => m.value === mealType)?.label}
          </button>
        </section>
      ) : (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="field-label">第一步：点选食物卡片（自定义优先置顶）</span>
            <button
              type="button"
              className={`btn btn-sm ${creatingCustom ? 'btn-secondary' : 'btn-primary'}`}
              onClick={() => setCreatingCustom((v) => !v)}
            >
              {creatingCustom ? <X size={14} /> : <Plus size={14} />}
              {creatingCustom ? '收起新建' : '新增自定义食物'}
            </button>
          </div>
          {creatingCustom && (
            <FoodEditorCard
              initialFood={null}
              categories={categories}
              compact
              title="新建自定义食物"
              onCancel={() => setCreatingCustom(false)}
              onSave={(saved) => {
                onSaveFoodItem(saved);
                setCreatingCustom(false);
                setSelectedFoodId(saved.id);
                setInputMode('servings');
                setServingsValue(1);
                setGramsValue(saved.gramsPerServing);
                setDraftServingGrams(saved.gramsPerServing);
                setEditingServingPreset(false);
                setEditingPresetBox(false);
                setSavedToast(`已新增自定义食物「${saved.name}」，请确认食用份量后添加`);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              color="#a7acb3"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="搜索食物名称（如 全麦面包、鸡胸肉、电解质）"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>

          <div className="chip-scroll">
            {filterCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat === '常用套餐' && mealCombos.length > 0
                  ? `常用套餐 (${mealCombos.length})`
                  : cat}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeCategory === '常用套餐' ? (
              filteredCombos.length === 0 ? (
                <div
                  className="muted-text"
                  style={{
                    textAlign: 'center',
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  <div>
                    {mealCombos.length === 0
                      ? '还没有创建常用套餐，可在「食物库 -> 常用套餐」中把常吃的搭配存成套餐。'
                      : '没有找到匹配的套餐。'}
                  </div>
                  {mealCombos.length === 0 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={onGoToComboLibrary}
                    >
                      <Layers size={14} />
                      去食物库新建套餐
                    </button>
                  )}
                </div>
              ) : (
                filteredCombos.map((combo) => {
                  const isExpanded = expandedComboId === combo.id;
                  const activeNut = sumNutrients(
                    combo.items
                      .filter((i) => (isExpanded ? (comboOverrides[i.id]?.checked ?? true) : true))
                      .map((i) => {
                        const g = isExpanded
                          ? (comboOverrides[i.id]?.totalGrams ?? i.totalGrams)
                          : i.totalGrams;
                        return scaleNutrients(i.per100g, g);
                      })
                  );
                  const checkedCount = isExpanded
                    ? combo.items.filter(
                        (i) =>
                          (comboOverrides[i.id]?.checked ?? true) &&
                          (comboOverrides[i.id]?.totalGrams ?? i.totalGrams) > 0
                      ).length
                    : combo.items.length;
                  const usedStr = formatLastUsed(combo.lastUsedAt);
                  const itemsPreview = combo.items
                    .map((i) =>
                      i.inputMode === 'servings'
                        ? `${i.foodName}×${i.quantity}${i.servingLabel}`
                        : `${i.foodName} ${i.totalGrams}g`
                    )
                    .join(' + ');

                  return (
                    <div
                      key={combo.id}
                      className="food-card"
                      style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
                    >
                      <div className="row-between" style={{ alignItems: 'flex-start' }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>
                            {combo.name}{' '}
                            <span className="tag tag-custom">{combo.items.length} 项</span>
                            {usedStr && (
                              <span className="tag" style={{ marginLeft: 4 }}>
                                用过 {usedStr}
                              </span>
                            )}
                          </div>
                          <div className="muted-text" style={{ marginTop: 2 }}>
                            {itemsPreview}
                          </div>
                          <div className="muted-text" style={{ marginTop: 2 }}>
                            合计 <strong>{Math.round(activeNut.calories)} kcal</strong> · 蛋{' '}
                            {activeNut.protein}g / 碳 {activeNut.carbs}g / 脂 {activeNut.fat}g
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ padding: '4px 9px', minHeight: 30, fontSize: 12 }}
                            onClick={() => {
                              if (isExpanded) {
                                setExpandedComboId('');
                                setComboOverrides({});
                              } else {
                                const initOv: Record<
                                  string,
                                  { checked: boolean; totalGrams: number }
                                > = {};
                                combo.items.forEach((i) => {
                                  initOv[i.id] = { checked: true, totalGrams: i.totalGrams };
                                });
                                setComboOverrides(initOv);
                                setExpandedComboId(combo.id);
                              }
                            }}
                          >
                            {isExpanded ? '收起' : '微调克数'}
                          </button>
                          {!isExpanded && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ padding: '4px 10px', minHeight: 30, fontSize: 12 }}
                              onClick={() => handleApplyMealCombo(combo)}
                            >
                              <Check size={13} />
                              一键记入
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div
                          style={{
                            background: '#fafbf9',
                            border: '1px solid var(--line)',
                            borderRadius: 10,
                            padding: '9px 10px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8
                          }}
                        >
                          <div className="muted-text">
                            可临时勾选或调整本次食用克数（不修改原套餐模板）：
                          </div>
                          {combo.items.map((item) => {
                            const ov = comboOverrides[item.id] ?? {
                              checked: true,
                              totalGrams: item.totalGrams
                            };
                            const itemNut = scaleNutrients(item.per100g, ov.totalGrams);
                            return (
                              <div
                                key={item.id}
                                className="row-between"
                                style={{ gap: 8, flexWrap: 'wrap' }}
                              >
                                <label
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    fontWeight: 600,
                                    fontSize: 13,
                                    flex: 1,
                                    minWidth: 120
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={ov.checked}
                                    onChange={(e) =>
                                      setComboOverrides((prev) => ({
                                        ...prev,
                                        [item.id]: { ...ov, checked: e.target.checked }
                                      }))
                                    }
                                  />
                                  <span>{item.foodName}</span>
                                  <span className="muted-text" style={{ fontWeight: 400 }}>
                                    ({Math.round(itemNut.calories)}kcal)
                                  </span>
                                </label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                  <NumericInput
                                    min={1}
                                    emptyFallback={item.totalGrams}
                                    ariaLabel={`${item.foodName}本次克数`}
                                    style={{
                                      width: 78,
                                      textAlign: 'center',
                                      fontWeight: 700,
                                      padding: '5px 6px'
                                    }}
                                    value={ov.totalGrams}
                                    onValueChange={(v) =>
                                      setComboOverrides((prev) => ({
                                        ...prev,
                                        [item.id]: {
                                          ...ov,
                                          totalGrams: Math.max(0, v ?? 0)
                                        }
                                      }))
                                    }
                                  />
                                  <span className="muted-text">g</span>
                                </div>
                              </div>
                            );
                          })}
                          <button
                            type="button"
                            className="btn btn-primary btn-sm btn-block"
                            disabled={checkedCount === 0}
                            onClick={() => handleApplyMealCombo(combo, comboOverrides)}
                          >
                            <Check size={14} />
                            确认记入所选（{checkedCount} 项 · {Math.round(activeNut.calories)} kcal）
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )
            ) : filteredFoods.length === 0 ? (
              <div className="muted-text" style={{ textAlign: 'center', padding: 14 }}>
                没有找到匹配的食物，可点击右上角「新增自定义食物」直接创建。
              </div>
            ) : (
              filteredFoods.map((food) => {
                const usedTime = formatLastUsed(foodLastUsed[food.id]);
                const perServing = scaleNutrients(food.per100g, food.gramsPerServing);
                return (
                  <div
                    key={food.id}
                    className="food-card"
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      setSelectedFoodId(food.id);
                      setServingsValue(1);
                      setGramsValue(food.gramsPerServing);
                      setDraftServingGrams(food.gramsPerServing);
                      setEditingServingPreset(false);
                      setEditingPresetBox(false);
                      setSavedToast('');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {food.name}{' '}
                        {food.isCustom && <span className="tag tag-custom">自定义</span>}
                        {usedTime && (
                          <span className="tag" style={{ marginLeft: 4 }}>
                            用过 {usedTime}
                          </span>
                        )}
                      </div>
                      <div className="muted-text">
                        1{food.servingLabel}({food.gramsPerServing}g)：
                        {formatNutrientValue('calories', perServing.calories)} kcal · 蛋{' '}
                        {formatNutrientValue('protein', perServing.protein)}g
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      <span className="tag">{food.category}</span>
                      <ChevronRight size={16} color="#a7acb3" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}
    </>
  );
}
