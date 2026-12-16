import { useMemo, useState } from 'react';
import { Check, Plus, Search, Trash2, X } from 'lucide-react';
import type { FoodItem, LogInputMode, MealCombo, MealComboItem } from '../types/nutrition';
import { formatNutrientValue, scaleNutrients, sumNutrients } from '../utils/nutrition';
import { NumericInput } from './NumericInput';

interface MealComboEditorCardProps {
  initialCombo: MealCombo | null;
  allFoods: FoodItem[];
  onSave: (combo: MealCombo) => void;
  onCancel: () => void;
}

export function MealComboEditorCard({
  initialCombo,
  allFoods,
  onSave,
  onCancel
}: MealComboEditorCardProps) {
  const [name, setName] = useState(initialCombo?.name ?? '');
  const [items, setItems] = useState<MealComboItem[]>(() =>
    initialCombo ? initialCombo.items.map((item) => ({ ...item })) : []
  );
  const [foodQuery, setFoodQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const candidateFoods = useMemo(() => {
    const q = foodQuery.trim().toLowerCase();
    const list = q
      ? allFoods.filter(
          (f) => f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
        )
      : allFoods;
    return list.slice(0, 30);
  }, [allFoods, foodQuery]);

  const comboTotals = useMemo(() => {
    const scaledList = items.map((item) => scaleNutrients(item.per100g, item.totalGrams));
    const totalGrams = Math.round(items.reduce((acc, item) => acc + item.totalGrams, 0) * 10) / 10;
    return {
      totalGrams,
      nutrients: sumNutrients(scaledList)
    };
  }, [items]);

  const handleAddFoodToCombo = (food: FoodItem) => {
    setErrorMsg('');
    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.foodItemId === food.id);
      if (existingIdx >= 0) {
        return prev.map((row, idx) => {
          if (idx !== existingIdx) return row;
          if (row.inputMode === 'servings') {
            const nextQty = Math.round((row.quantity + 1) * 100) / 100;
            return {
              ...row,
              quantity: nextQty,
              totalGrams: Math.round(nextQty * row.gramsPerServing * 10) / 10
            };
          }
          const nextGrams = Math.round((row.totalGrams + food.gramsPerServing) * 10) / 10;
          return {
            ...row,
            quantity: nextGrams,
            totalGrams: nextGrams
          };
        });
      }

      const newItem: MealComboItem = {
        id: `citem-${Date.now()}-${prev.length}`,
        foodItemId: food.id,
        foodName: food.name,
        inputMode: 'servings',
        quantity: 1,
        gramsPerServing: food.gramsPerServing,
        servingLabel: food.servingLabel,
        totalGrams: food.gramsPerServing,
        per100g: { ...food.per100g }
      };
      return [...prev, newItem];
    });
  };

  const handleUpdateComboItem = (itemId: string, nextMode: LogInputMode, nextVal: number) => {
    const cleanVal = Math.max(0.1, nextVal);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const safePerSrv = row.gramsPerServing > 0 ? row.gramsPerServing : 100;
        const totalGrams =
          nextMode === 'servings'
            ? Math.max(0.1, Math.round(cleanVal * safePerSrv * 10) / 10)
            : Math.max(0.1, Math.round(cleanVal * 10) / 10);
        return {
          ...row,
          inputMode: nextMode,
          quantity: Math.round(cleanVal * 100) / 100,
          totalGrams
        };
      })
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setItems((prev) => prev.filter((row) => row.id !== itemId));
  };

  const handleSubmit = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg('请填写套餐名称（例如：固定减脂早餐）');
      return;
    }
    if (items.length === 0) {
      setErrorMsg('请至少从下方点选添加 1 样食物到套餐中');
      return;
    }
    onSave({
      id: initialCombo?.id ?? `combo-${Date.now()}`,
      name: cleanName,
      items,
      createdAt: initialCombo?.createdAt ?? Date.now(),
      lastUsedAt: initialCombo?.lastUsedAt
    });
  };

  return (
    <section
      className="card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        border: '1.5px solid var(--accent)'
      }}
    >
      <div className="card-header" style={{ marginBottom: 0 }}>
        <h3 className="card-title">{initialCombo ? '编辑常用套餐' : '新建常用套餐'}</h3>
        <button type="button" className="icon-btn" aria-label="关闭" onClick={onCancel}>
          <X size={16} />
        </button>
      </div>

      <div className="field">
        <label className="field-label">套餐名称</label>
        <input
          className="input"
          placeholder="例如：固定减脂早餐、练后高蛋白加餐"
          maxLength={32}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setErrorMsg('');
          }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="row-between">
          <span className="field-label">套餐内食物明细（{items.length} 项）</span>
          {items.length > 0 && (
            <span className="muted-text">
              合计 <strong>{Math.round(comboTotals.nutrients.calories)} kcal</strong> · 蛋{' '}
              {comboTotals.nutrients.protein}g · 碳 {comboTotals.nutrients.carbs}g · 脂{' '}
              {comboTotals.nutrients.fat}g
            </span>
          )}
        </div>

        {items.length === 0 ? (
          <div
            className="muted-text"
            style={{
              background: '#f6f7f3',
              borderRadius: 12,
              padding: '12px',
              textAlign: 'center'
            }}
          >
            还没有添加食物，请在下方搜索并点击「+ 加入」拼装套餐
          </div>
        ) : (
          items.map((item) => {
            const itemNut = scaleNutrients(item.per100g, item.totalGrams);
            return (
              <div
                key={item.id}
                style={{
                  background: '#fafbf9',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: '9px 11px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7
                }}
              >
                <div className="row-between">
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                    {item.foodName}
                    <span className="muted-text" style={{ fontWeight: 400, marginLeft: 6 }}>
                      {Math.round(itemNut.calories)} kcal · 蛋 {itemNut.protein}g
                    </span>
                  </div>
                  <button
                    type="button"
                    className="ghost-btn"
                    aria-label={`移除${item.foodName}`}
                    onClick={() => handleRemoveItem(item.id)}
                  >
                    <Trash2 size={14} color="#d6453d" />
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <div className="seg-tabs" style={{ minWidth: 146 }}>
                    <button
                      type="button"
                      className={`seg-btn ${item.inputMode === 'servings' ? 'active' : ''}`}
                      style={{ padding: '5px 8px', fontSize: 11.5 }}
                      onClick={() => {
                        const perSrv = item.gramsPerServing > 0 ? item.gramsPerServing : 100;
                        const srv = Math.max(0.1, Math.round((item.totalGrams / perSrv) * 100) / 100);
                        handleUpdateComboItem(item.id, 'servings', srv);
                      }}
                    >
                      按{item.servingLabel}
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${item.inputMode === 'grams' ? 'active' : ''}`}
                      style={{ padding: '5px 8px', fontSize: 11.5 }}
                      onClick={() => handleUpdateComboItem(item.id, 'grams', item.totalGrams)}
                    >
                      按克(g)
                    </button>
                  </div>

                  <NumericInput
                    min={0.1}
                    emptyFallback={item.inputMode === 'servings' ? 1 : 100}
                    ariaLabel={`${item.foodName}份量`}
                    style={{ width: 84, textAlign: 'center', fontWeight: 700, padding: '6px' }}
                    value={item.inputMode === 'servings' ? item.quantity : item.totalGrams}
                    onValueChange={(v) => {
                      if (typeof v === 'number' && v > 0) {
                        handleUpdateComboItem(item.id, item.inputMode, v);
                      }
                    }}
                  />
                  <span className="muted-text">
                    {item.inputMode === 'servings'
                      ? `${item.servingLabel}（约 ${item.totalGrams}g）`
                      : '克 (g)'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="divider" />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="field-label">从食物库点选加入套餐</span>
        <div style={{ position: 'relative' }}>
          <Search
            size={15}
            color="#a7acb3"
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            className="input"
            style={{ paddingLeft: 34 }}
            placeholder="搜索单品食物名称或分类"
            value={foodQuery}
            onChange={(e) => setFoodQuery(e.target.value)}
          />
        </div>

        <div
          style={{
            maxHeight: 210,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            paddingRight: 2
          }}
        >
          {candidateFoods.map((food) => {
            const perSrv = scaleNutrients(food.per100g, food.gramsPerServing);
            const addedItem = items.find((i) => i.foodItemId === food.id);
            return (
              <div
                key={food.id}
                className="food-card"
                style={{ padding: '8px 10px' }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>
                    {food.name}{' '}
                    {addedItem && (
                      <span className="tag tag-custom">已加 {addedItem.totalGrams}g</span>
                    )}
                  </div>
                  <div className="muted-text" style={{ fontSize: 11.5 }}>
                    1{food.servingLabel}({food.gramsPerServing}g) ·{' '}
                    {formatNutrientValue('calories', perSrv.calories)} kcal · 蛋{' '}
                    {formatNutrientValue('protein', perSrv.protein)}g
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ flexShrink: 0, padding: '4px 10px', minHeight: 30 }}
                  onClick={() => handleAddFoodToCombo(food)}
                >
                  <Plus size={13} />
                  {addedItem ? '再加1份' : '加入'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

      <div className="row-2">
        <button type="button" className="btn btn-primary" onClick={handleSubmit}>
          <Check size={16} />
          保存套餐
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          取消
        </button>
      </div>
    </section>
  );
}
