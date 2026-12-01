import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Scale,
  Search,
  Sparkles,
  Utensils
} from 'lucide-react';
import type {
  AISettings,
  FoodCategory,
  FoodItem,
  FoodLogEntry,
  LogInputMode,
  MealType,
  NutrientMode,
  NutrientValues
} from '../types/nutrition';
import { compressImageFile, recognizeFoodFromImage } from '../services/aiVision';
import {
  MEAL_OPTIONS,
  NUTRIENT_METADATA,
  convertPerServingToPer100g,
  formatNutrientValue,
  getVisibleNutrientKeys,
  scaleNutrients
} from '../utils/nutrition';

interface LogMealTabProps {
  selectedDate: string;
  allFoods: FoodItem[];
  foodLastUsed: Record<string, number>;
  nutrientMode: NutrientMode;
  aiSettings: AISettings;
  onAddLogs: (entries: FoodLogEntry[]) => void;
  onSaveAsCustomFood: (item: FoodItem) => void;
  onGoToSettings: () => void;
  onGoToDashboard: () => void;
}

interface EditableAIItem {
  localId: string;
  checked: boolean;
  name: string;
  baseGrams: number;
  currentGrams: number;
  baseNutrients: NutrientValues;
  servingLabel: string;
  confidenceNote?: string;
  savedFoodId?: string;
}

const CATEGORIES: ('全部' | '我的自定义' | FoodCategory)[] = [
  '全部',
  '我的自定义',
  '主食',
  '肉蛋奶',
  '蔬果',
  '坚果油脂',
  '补剂饮品',
  '家常菜',
  '其他'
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
  foodLastUsed,
  nutrientMode,
  aiSettings,
  onAddLogs,
  onSaveAsCustomFood,
  onGoToSettings,
  onGoToDashboard
}: LogMealTabProps) {
  const [subMode, setSubMode] = useState<'ai' | 'library'>('library');
  const [mealType, setMealType] = useState<MealType>('lunch');

  // AI 识图状态
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [thumbDataUrl, setThumbDataUrl] = useState('');
  const [aiHint, setAiHint] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiItems, setAiItems] = useState<EditableAIItem[]>([]);
  const [alsoSaveToLibrary, setAlsoSaveToLibrary] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  // 食物库选择状态
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>('全部');
  const [selectedFoodId, setSelectedFoodId] = useState<string>(allFoods[0]?.id ?? '');
  const [inputMode, setInputMode] = useState<LogInputMode>('servings');
  const [servingsValue, setServingsValue] = useState<number>(1);
  const [gramsValue, setGramsValue] = useState<number>(allFoods[0]?.gramsPerServing ?? 100);

  const selectedFood = useMemo(
    () => allFoods.find((f) => f.id === selectedFoodId) ?? allFoods[0] ?? null,
    [allFoods, selectedFoodId]
  );

  useEffect(() => {
    if (selectedFood && selectedFood.id !== selectedFoodId) {
      setSelectedFoodId(selectedFood.id);
      setServingsValue(1);
      setGramsValue(selectedFood.gramsPerServing);
    }
  }, [selectedFood, selectedFoodId]);

  const filteredFoods = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allFoods.filter((food) => {
      if (activeCategory === '我的自定义' && !food.isCustom) return false;
      if (
        activeCategory !== '全部' &&
        activeCategory !== '我的自定义' &&
        food.category !== activeCategory
      ) {
        return false;
      }
      if (q && !food.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allFoods, searchText, activeCategory]);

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

  const handleRunAI = async () => {
    if (!previewDataUrl) {
      setAiError('请先拍照或选择一张食物照片');
      return;
    }
    setAiLoading(true);
    setAiError('');
    setSavedToast('');
    try {
      const res = await recognizeFoodFromImage(previewDataUrl, aiSettings, aiHint);
      setAiSummary(res.summary);
      setAiItems(
        res.items.map((item, idx) => ({
          localId: `${Date.now()}-${idx}`,
          checked: true,
          name: item.name,
          baseGrams: item.estimatedGrams,
          currentGrams: item.estimatedGrams,
          baseNutrients: item.nutrients,
          servingLabel: item.servingLabel,
          confidenceNote: item.confidenceNote
        }))
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 识别出错');
    } finally {
      setAiLoading(false);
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
    onSaveAsCustomFood({
      id: foodId,
      name: item.name.trim() || '识别食物',
      category: '家常菜',
      isCustom: true,
      servingLabel: item.servingLabel || '份',
      gramsPerServing: Math.max(1, item.currentGrams || 100),
      per100g,
      note: '由拍照 AI 识别保存'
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
        imageThumb: thumbDataUrl || undefined,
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
    setSavedToast(`已记录：${selectedFood.name}（${activeTotalGrams}g）`);
  };

  const visibleKeys = getVisibleNutrientKeys(nutrientMode);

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
          <Camera size={16} />
          拍照 AI 估重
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
        <div className="alert alert-success" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{savedToast}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={onGoToDashboard}>
            看今日汇总
          </button>
        </div>
      )}

      {subMode === 'ai' ? (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!aiSettings.apiKey.trim() && (
            <div className="alert alert-info">
              <div>还没配置看图大模型的 API Key（推荐智谱 GLM-4V-Flash，有免费额度）。</div>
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
              <img src={previewDataUrl} alt="食物预览" className="preview-img" />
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
                {aiLoading ? <Loader2 size={17} /> : <Sparkles size={17} />}
                {aiLoading ? 'AI 正在识别食物与重量...' : '开始识别热量与营养'}
              </button>
            </>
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
                        <span className="field-label">估算重量（克 g，可手动微调）</span>
                        <input
                          type="number"
                          min={1}
                          className="input"
                          value={item.currentGrams}
                          onChange={(e) => {
                            const g = Math.max(0, Number(e.target.value) || 0);
                            setAiItems((prev) =>
                              prev.map((row) =>
                                row.localId === item.localId ? { ...row, currentGrams: g } : row
                              )
                            );
                          }}
                        />
                      </div>
                      <div style={{ fontSize: 13 }}>
                        <div style={{ fontWeight: 700 }}>{Math.round(scaled.calories)} kcal</div>
                        <div className="muted-text">
                          蛋 {scaled.protein}g · 碳 {scaled.carbs}g · 脂 {scaled.fat}g
                        </div>
                      </div>
                    </div>

                    {item.confidenceNote && (
                      <div className="muted-text">估重说明：{item.confidenceNote}</div>
                    )}
                  </div>
                );
              })}

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151', cursor: 'pointer' }}>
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
      ) : (
        <>
          {selectedFood && activeScaledNutrients && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h2 className="card-title">
                  <Scale size={16} color="#10b981" />
                  {selectedFood.name}
                </h2>
                <span className="muted-text">
                  1 {selectedFood.servingLabel} = {selectedFood.gramsPerServing}g
                </span>
              </div>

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
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      className="input"
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      value={servingsValue}
                      onChange={(e) => setServingsValue(Math.max(0, Number(e.target.value) || 0))}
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
                    <input
                      type="number"
                      min="1"
                      className="input"
                      style={{ fontWeight: 700 }}
                      value={gramsValue}
                      onChange={(e) => setGramsValue(Math.max(0, Number(e.target.value) || 0))}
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
                  background: '#f8faf9',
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
                添加到{MEAL_OPTIONS.find((m) => m.value === mealType)?.label}
              </button>
            </section>
          )}

          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="field-label">食物卡片（按上次使用时间排序）</span>
            </div>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                color="#9ca3af"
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
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredFoods.length === 0 ? (
                <div className="muted-text" style={{ textAlign: 'center', padding: 14 }}>
                  没有找到匹配的食物，可以在下方“食物库”标签页新建自定义食物。
                </div>
              ) : (
                filteredFoods.map((food) => {
                  const isSelected = selectedFood?.id === food.id;
                  const usedTime = formatLastUsed(foodLastUsed[food.id]);
                  const perServing = scaleNutrients(food.per100g, food.gramsPerServing);
                  return (
                    <div
                      key={food.id}
                      className={`food-card ${isSelected ? 'selected' : ''}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setSelectedFoodId(food.id);
                        setServingsValue(1);
                        setGramsValue(food.gramsPerServing);
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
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
                      <span className="tag">{food.category}</span>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}
