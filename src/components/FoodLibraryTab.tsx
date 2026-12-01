import { useMemo, useState } from 'react';
import { Copy, Edit3, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import type {
  FoodCategory,
  FoodItem,
  NutrientKey,
  NutrientValues
} from '../types/nutrition';
import {
  ALL_NUTRIENT_KEYS,
  NUTRIENT_METADATA,
  convertPerServingToPer100g,
  createEmptyNutrients,
  estimateCaloriesFromMacros,
  formatNutrientValue,
  scaleNutrients
} from '../utils/nutrition';
import { formatLastUsed } from './LogMealTab';

interface FoodLibraryTabProps {
  allFoods: FoodItem[];
  foodLastUsed: Record<string, number>;
  hiddenPresetCount: number;
  onSaveCustomFood: (item: FoodItem) => void;
  onDeleteFood: (item: FoodItem) => void;
  onRestoreHiddenPresets: () => void;
}

const FOOD_CATEGORIES: FoodCategory[] = [
  '主食',
  '肉蛋奶',
  '蔬果',
  '豆制品',
  '坚果油脂',
  '补剂饮品',
  '家常菜',
  '其他'
];

export function FoodLibraryTab({
  allFoods,
  foodLastUsed,
  hiddenPresetCount,
  onSaveCustomFood,
  onDeleteFood,
  onRestoreHiddenPresets
}: FoodLibraryTabProps) {
  const [searchText, setSearchText] = useState('');
  const [onlyCustom, setOnlyCustom] = useState(false);

  // 编辑器弹窗状态
  const [editingOpen, setEditingOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('家常菜');
  const [servingLabel, setServingLabel] = useState('份');
  const [gramsPerServing, setGramsPerServing] = useState(100);
  const [inputBasis, setInputBasis] = useState<'100g' | 'serving'>('100g');
  const [formNutrients, setFormNutrients] = useState<NutrientValues>(createEmptyNutrients());
  const [showMicros, setShowMicros] = useState(false);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const filteredFoods = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allFoods.filter((item) => {
      if (onlyCustom && !item.isCustom) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allFoods, searchText, onlyCustom]);

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setCategory('家常菜');
    setServingLabel('份');
    setGramsPerServing(100);
    setInputBasis('100g');
    setFormNutrients(createEmptyNutrients());
    setShowMicros(false);
    setNote('');
    setFormError('');
    setEditingOpen(true);
  };

  const openEditOrCloneModal = (item: FoodItem, asNewClone: boolean) => {
    setEditingId(asNewClone ? null : item.id);
    setName(asNewClone ? `${item.name}（自定义）` : item.name);
    setCategory(item.category);
    setServingLabel(item.servingLabel);
    setGramsPerServing(item.gramsPerServing);
    setInputBasis('100g');
    setFormNutrients({ ...item.per100g });
    setShowMicros(false);
    setNote(item.note || '');
    setFormError('');
    setEditingOpen(true);
  };

  const handleBasisSwitch = (nextBasis: '100g' | 'serving') => {
    if (nextBasis === inputBasis) return;
    const safeGrams = gramsPerServing > 0 ? gramsPerServing : 100;
    if (nextBasis === 'serving') {
      setFormNutrients(scaleNutrients(formNutrients, safeGrams));
    } else {
      setFormNutrients(convertPerServingToPer100g(formNutrients, safeGrams));
    }
    setInputBasis(nextBasis);
  };

  const updateNutrientField = (key: NutrientKey, rawVal: string) => {
    const num = Math.max(0, Number(rawVal) || 0);
    setFormNutrients((prev) => ({ ...prev, [key]: num }));
  };

  const handleSubmit = () => {
    if (!name.trim()) {
      setFormError('请输入食物名称');
      return;
    }
    if (!servingLabel.trim()) {
      setFormError('请输入单位名称（如 个、勺、份）');
      return;
    }
    if (gramsPerServing <= 0) {
      setFormError('每份对应的克数必须大于 0');
      return;
    }

    const per100g =
      inputBasis === '100g'
        ? createEmptyNutrients(formNutrients)
        : convertPerServingToPer100g(formNutrients, gramsPerServing);

    const newItem: FoodItem = {
      id: editingId || `custom-${Date.now()}`,
      name: name.trim(),
      category,
      isCustom: true,
      servingLabel: servingLabel.trim(),
      gramsPerServing: Math.round(gramsPerServing * 10) / 10,
      per100g,
      note: note.trim() || undefined
    };

    onSaveCustomFood(newItem);
    setEditingOpen(false);
  };

  const simpleKeys: NutrientKey[] = ['protein', 'carbs', 'fat', 'calories', 'fiber', 'sodium'];
  const microKeys = ALL_NUTRIENT_KEYS.filter((k) => !simpleKeys.includes(k));

  return (
    <>
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">食物与自定义模板库</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={15} />
            新建自定义
          </button>
        </div>
        <div className="muted-text">
          按上次使用时间自动排在前面；内置食物也支持删除或复制改写。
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
            placeholder="搜索食物或自定义对象"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`chip ${!onlyCustom ? 'active' : ''}`}
            onClick={() => setOnlyCustom(false)}
          >
            全部食物（{allFoods.length}）
          </button>
          <button
            type="button"
            className={`chip ${onlyCustom ? 'active' : ''}`}
            onClick={() => setOnlyCustom(true)}
          >
            只看自定义（{allFoods.filter((f) => f.isCustom).length}）
          </button>
          {hiddenPresetCount > 0 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onRestoreHiddenPresets}
            >
              <RotateCcw size={13} />
              恢复已删内置 ({hiddenPresetCount})
            </button>
          )}
        </div>
      </section>

      {editingOpen && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 11, border: '1.5px solid var(--primary)' }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h3 className="card-title">{editingId ? '编辑自定义食物' : '新建自定义食物对象'}</h3>
            <button
              type="button"
              className="icon-btn"
              aria-label="关闭编辑"
              onClick={() => setEditingOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          {formError && <div className="alert alert-error">{formError}</div>}

          <div className="row-2">
            <div className="field">
              <label className="field-label">食物名称</label>
              <input
                className="input"
                placeholder="如：自制鸡肉卷"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">分类</label>
              <select
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value as FoodCategory)}
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="row-2">
            <div className="field">
              <label className="field-label">常用数量单位</label>
              <input
                className="input"
                placeholder="个 / 勺 / 盒 / 份"
                value={servingLabel}
                onChange={(e) => setServingLabel(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">1 {servingLabel || '份'} 等于多少克 (g)</label>
              <input
                type="number"
                step="0.5"
                min={0.5}
                className="input"
                value={gramsPerServing}
                onChange={(e) => setGramsPerServing(Math.max(0.5, Number(e.target.value) || 0))}
              />
            </div>
          </div>

          <div className="seg-tabs">
            <button
              type="button"
              className={`seg-btn ${inputBasis === '100g' ? 'active' : ''}`}
              onClick={() => handleBasisSwitch('100g')}
            >
              按每 100 克填写营养
            </button>
            <button
              type="button"
              className={`seg-btn ${inputBasis === 'serving' ? 'active' : ''}`}
              onClick={() => handleBasisSwitch('serving')}
            >
              按每 1 {servingLabel || '份'}（{gramsPerServing}g）填写
            </button>
          </div>

          <div className="row-2">
            {simpleKeys.map((key) => {
              const meta = NUTRIENT_METADATA.find((item) => item.key === key)!;
              return (
                <div key={key} className="field">
                  <label className="field-label">
                    {meta.label.replace('（建议上限）', '')}（{meta.unit}）
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    className="input"
                    value={formNutrients[key]}
                    onChange={(e) => updateNutrientField(key, e.target.value)}
                  />
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                setFormNutrients((prev) => ({
                  ...prev,
                  calories: estimateCaloriesFromMacros(prev.protein, prev.carbs, prev.fat)
                }))
              }
            >
              按蛋白/碳水/脂肪自动算热量
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowMicros((s) => !s)}
            >
              {showMicros ? '收起维生素与矿物质' : '填写维生素/矿物质（可选）'}
            </button>
          </div>

          {showMicros && (
            <div className="row-3">
              {microKeys.map((key) => {
                const meta = NUTRIENT_METADATA.find((item) => item.key === key)!;
                return (
                  <div key={key} className="field">
                    <label className="field-label">
                      {meta.label}({meta.unit})
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      className="input"
                      value={formNutrients[key]}
                      onChange={(e) => updateNutrientField(key, e.target.value)}
                    />
                  </div>
                );
              })}
            </div>
          )}

          <div className="field">
            <label className="field-label">备注（可选）</label>
            <input
              className="input"
              placeholder="例如：包装营养成分表抄录"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <button type="button" className="btn btn-primary btn-block" onClick={handleSubmit}>
            保存食物对象
          </button>
        </section>
      )}

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filteredFoods.length === 0 ? (
          <div className="muted-text" style={{ textAlign: 'center', padding: 14 }}>
            当前没有食物卡片，点击右上角「新建自定义」或恢复内置食物。
          </div>
        ) : (
          filteredFoods.map((food) => {
            const usedTime = formatLastUsed(foodLastUsed[food.id]);
            const perServing = scaleNutrients(food.per100g, food.gramsPerServing);
            return (
              <div key={food.id} className="food-card">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {food.name}{' '}
                    {food.isCustom ? (
                      <span className="tag tag-custom">自定义</span>
                    ) : (
                      <span className="tag">内置</span>
                    )}
                    {usedTime && (
                      <span className="tag" style={{ marginLeft: 4 }}>
                        用过 {usedTime}
                      </span>
                    )}
                  </div>
                  <div className="muted-text">
                    1{food.servingLabel}={food.gramsPerServing}g（
                    {formatNutrientValue('calories', perServing.calories)} kcal）· 每100g：
                    {formatNutrientValue('calories', food.per100g.calories)} kcal（蛋{' '}
                    {formatNutrientValue('protein', food.per100g.protein)}g / 碳{' '}
                    {formatNutrientValue('carbs', food.per100g.carbs)}g / 脂{' '}
                    {formatNutrientValue('fat', food.per100g.fat)}g）
                  </div>
                  {food.note && <div className="muted-text">{food.note}</div>}
                </div>

                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {food.isCustom ? (
                    <button
                      type="button"
                      className="icon-btn"
                      title="编辑"
                      onClick={() => openEditOrCloneModal(food, false)}
                    >
                      <Edit3 size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="icon-btn"
                      title="复制改写为自定义"
                      onClick={() => openEditOrCloneModal(food, true)}
                    >
                      <Copy size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    title="删除食物"
                    aria-label={`删除${food.name}`}
                    onClick={() => onDeleteFood(food)}
                  >
                    <Trash2 size={15} color="#dc2626" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>
    </>
  );
}
