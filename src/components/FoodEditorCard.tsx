import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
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
import { NumericInput } from './NumericInput';

interface FoodEditorCardProps {
  initialFood: FoodItem | null; // null 表示新建自定义食物
  categories: FoodCategory[];
  compact?: boolean;
  title?: string;
  onSave: (item: FoodItem) => void;
  onCancel: () => void;
}

export function FoodEditorCard({
  initialFood,
  categories,
  compact = false,
  title,
  onSave,
  onCancel
}: FoodEditorCardProps) {
  const fallbackCategory = categories[0] ?? '其他';
  const [name, setName] = useState(initialFood?.name ?? '');
  const [category, setCategory] = useState<FoodCategory>(
    initialFood?.category ?? fallbackCategory
  );
  const [servingLabel, setServingLabel] = useState(initialFood?.servingLabel ?? '份');
  const [gramsPerServing, setGramsPerServing] = useState(initialFood?.gramsPerServing ?? 100);
  const [inputBasis, setInputBasis] = useState<'100g' | 'serving'>('100g');
  const [formNutrients, setFormNutrients] = useState<NutrientValues>(() =>
    initialFood ? { ...initialFood.per100g } : createEmptyNutrients()
  );
  const [showMicros, setShowMicros] = useState(false);
  const [note, setNote] = useState(initialFood?.note ?? '');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setName(initialFood?.name ?? '');
    setCategory(initialFood?.category ?? fallbackCategory);
    setServingLabel(initialFood?.servingLabel ?? '份');
    setGramsPerServing(initialFood?.gramsPerServing ?? 100);
    setInputBasis('100g');
    setFormNutrients(initialFood ? { ...initialFood.per100g } : createEmptyNutrients());
    setShowMicros(false);
    setNote(initialFood?.note ?? '');
    setFormError('');
  }, [initialFood, fallbackCategory]);

  // 确保旧食物的分类即便已被删除，下拉列表里依然可选，避免意外丢失原值
  const categoryOptions = useMemo(() => {
    if (category && !categories.includes(category)) {
      return [category, ...categories];
    }
    return categories;
  }, [categories, category]);

  const livePerServingPreview = useMemo(() => {
    const safeGrams = gramsPerServing > 0 ? gramsPerServing : 100;
    if (inputBasis === 'serving') return formNutrients;
    return scaleNutrients(formNutrients, safeGrams);
  }, [formNutrients, gramsPerServing, inputBasis]);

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

  // 仅修改每份克数时，若当前在按每1份编辑已有食物，则按原密度等比例缩放营养素
  const handleGramsPerServingChange = (nextVal: number | undefined) => {
    const nextGrams = Math.max(0, nextVal ?? 0);
    if (inputBasis === 'serving' && initialFood && gramsPerServing > 0 && nextGrams > 0) {
      const base100g = convertPerServingToPer100g(formNutrients, gramsPerServing);
      setFormNutrients(scaleNutrients(base100g, nextGrams));
    }
    setGramsPerServing(nextGrams);
  };

  const updateNutrientField = (key: NutrientKey, val: number | undefined) => {
    const num = Math.max(0, val ?? 0);
    setFormNutrients((prev) => ({ ...prev, [key]: num }));
  };

  const handleSubmit = () => {
    if (!name.trim()) {
      setFormError('请输入食物名称');
      return;
    }
    if (!servingLabel.trim()) {
      setFormError('请输入单位名称（如 个、勺、片、份）');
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

    const savedItem: FoodItem = {
      id: initialFood?.id || `custom-${Date.now()}`,
      name: name.trim(),
      category: category || fallbackCategory,
      isCustom: initialFood ? initialFood.isCustom : true,
      servingLabel: servingLabel.trim(),
      gramsPerServing: Math.round(gramsPerServing * 10) / 10,
      per100g,
      note: note.trim() || undefined
    };

    onSave(savedItem);
  };

  const simpleKeys: NutrientKey[] = ['protein', 'carbs', 'fat', 'calories', 'fiber', 'sodium'];
  const microKeys = ALL_NUTRIENT_KEYS.filter((k) => !simpleKeys.includes(k));

  return (
    <section
      className="card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 9 : 11,
        border: '1.5px solid var(--accent)'
      }}
    >
      <div className="card-header" style={{ marginBottom: 0 }}>
        <h3 className="card-title">
          {title ?? (initialFood ? '编辑食物预设' : '新建自定义食物对象')}
        </h3>
        <button type="button" className="icon-btn" aria-label="关闭编辑" onClick={onCancel}>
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
            onChange={(e) => setCategory(e.target.value)}
          >
            {categoryOptions.map((c) => (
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
            placeholder="个 / 勺 / 片 / 盒 / 份"
            value={servingLabel}
            onChange={(e) => setServingLabel(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label">1 {servingLabel || '份'} 等于多少克 (g)</label>
          <NumericInput
            min={0.5}
            emptyFallback={100}
            value={gramsPerServing}
            onValueChange={handleGramsPerServingChange}
          />
        </div>
      </div>

      <div className="alert alert-info" style={{ fontSize: 12.5 }}>
        <strong>
          当前 1 {servingLabel || '份'}（{gramsPerServing}g）同比例营养：
        </strong>
        {formatNutrientValue('calories', livePerServingPreview.calories)} kcal · 蛋{' '}
        {formatNutrientValue('protein', livePerServingPreview.protein)}g · 碳{' '}
        {formatNutrientValue('carbs', livePerServingPreview.carbs)}g · 脂{' '}
        {formatNutrientValue('fat', livePerServingPreview.fat)}g
      </div>

      <div className="seg-tabs">
        <button
          type="button"
          className={`seg-btn ${inputBasis === '100g' ? 'active' : ''}`}
          onClick={() => handleBasisSwitch('100g')}
        >
          按每 100 克编辑营养
        </button>
        <button
          type="button"
          className={`seg-btn ${inputBasis === 'serving' ? 'active' : ''}`}
          onClick={() => handleBasisSwitch('serving')}
        >
          按每 1 {servingLabel || '份'}（{gramsPerServing}g）编辑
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
              <NumericInput
                min={0}
                emptyFallback={0}
                value={formNutrients[key]}
                onValueChange={(v) => updateNutrientField(key, v)}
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
          {showMicros ? '收起维生素与矿物质' : '编辑维生素/矿物质（可选）'}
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
                <NumericInput
                  min={0}
                  emptyFallback={0}
                  value={formNutrients[key]}
                  onValueChange={(v) => updateNutrientField(key, v)}
                />
              </div>
            );
          })}
        </div>
      )}

      {!compact && (
        <div className="field">
          <label className="field-label">备注（可选）</label>
          <input
            className="input"
            placeholder="例如：包装营养成分表抄录"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      )}

      <div className="row-2">
        <button type="button" className="btn btn-primary" onClick={handleSubmit}>
          {initialFood ? '保存修改' : '保存自定义食物'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          取消
        </button>
      </div>
    </section>
  );
}
