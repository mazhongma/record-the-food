import { useEffect, useMemo, useRef, useState } from 'react';
import { Edit3, Layers, Plus, RotateCcw, Search, Trash2, Utensils } from 'lucide-react';
import type { FoodCategory, FoodItem, MealCombo } from '../types/nutrition';
import { formatNutrientValue, scaleNutrients, sumNutrients } from '../utils/nutrition';
import { FoodEditorCard } from './FoodEditorCard';
import { formatLastUsed } from './LogMealTab';
import { MealComboEditorCard } from './MealComboEditorCard';

interface FoodLibraryTabProps {
  allFoods: FoodItem[];
  mealCombos: MealCombo[];
  categories: FoodCategory[];
  foodLastUsed: Record<string, number>;
  hiddenPresetCount: number;
  autoEditFoodId?: string;
  autoEditSeq?: number;
  initialSubTab?: 'foods' | 'combos';
  initialSubTabSeq?: number;
  onSaveFoodItem: (item: FoodItem) => void;
  onDeleteFood: (item: FoodItem) => void;
  onRestoreHiddenPresets: () => void;
  onSaveMealCombo: (combo: MealCombo) => void;
  onDeleteMealCombo: (comboId: string) => void;
}

export function FoodLibraryTab({
  allFoods,
  mealCombos,
  categories,
  foodLastUsed,
  hiddenPresetCount,
  autoEditFoodId,
  autoEditSeq = 0,
  initialSubTab,
  initialSubTabSeq = 0,
  onSaveFoodItem,
  onDeleteFood,
  onRestoreHiddenPresets,
  onSaveMealCombo,
  onDeleteMealCombo
}: FoodLibraryTabProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [subTab, setSubTab] = useState<'foods' | 'combos'>(initialSubTab ?? 'foods');
  const [searchText, setSearchText] = useState('');
  const [onlyCustom, setOnlyCustom] = useState(false);

  const [editingOpen, setEditingOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<FoodItem | null>(null);

  const [comboEditingOpen, setComboEditingOpen] = useState(false);
  const [comboEditingTarget, setComboEditingTarget] = useState<MealCombo | null>(null);

  const filteredFoods = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allFoods.filter((item) => {
      if (onlyCustom && !item.isCustom) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allFoods, searchText, onlyCustom]);

  const scrollToEditorTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    requestAnimationFrame(() => {
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const openCreateModal = () => {
    setEditingTarget(null);
    setEditingOpen(true);
    scrollToEditorTop();
  };

  const openEditModal = (item: FoodItem) => {
    setEditingTarget(item);
    setEditingOpen(true);
    scrollToEditorTop();
  };

  // 支持从首页饮食明细详情卡片一键跳转并自动展开该食物的编辑面板
  useEffect(() => {
    if (autoEditSeq > 0 && autoEditFoodId) {
      const target = allFoods.find((f) => f.id === autoEditFoodId);
      if (target) {
        setSubTab('foods');
        openEditModal(target);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEditSeq, autoEditFoodId]);

  useEffect(() => {
    if (initialSubTabSeq > 0 && initialSubTab) {
      setSubTab(initialSubTab);
      if (initialSubTab === 'combos') {
        setComboEditingTarget(null);
        setComboEditingOpen(true);
        scrollToEditorTop();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSubTabSeq, initialSubTab]);

  const sortedCombos = useMemo(() => {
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

  return (
    <>
      <div className="seg-tabs">
        <button
          type="button"
          className={`seg-btn ${subTab === 'foods' ? 'active' : ''}`}
          onClick={() => {
            setSubTab('foods');
            setComboEditingOpen(false);
          }}
        >
          <Utensils size={15} />
          单品食物（{allFoods.length}）
        </button>
        <button
          type="button"
          className={`seg-btn ${subTab === 'combos' ? 'active' : ''}`}
          onClick={() => {
            setSubTab('combos');
            setEditingOpen(false);
          }}
        >
          <Layers size={15} />
          常用套餐（{mealCombos.length}）
        </button>
      </div>

      {subTab === 'combos' ? (
        <>
          {comboEditingOpen && (
            <div ref={editorRef}>
              <MealComboEditorCard
                initialCombo={comboEditingTarget}
                allFoods={allFoods}
                onSave={(saved) => {
                  onSaveMealCombo(saved);
                  setComboEditingOpen(false);
                }}
                onCancel={() => setComboEditingOpen(false)}
              />
            </div>
          )}

          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 className="card-title">常用套餐库</h2>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setComboEditingTarget(null);
                  setComboEditingOpen(true);
                  scrollToEditorTop();
                }}
              >
                <Plus size={15} />
                新建套餐
              </button>
            </div>
            <div className="muted-text">
              把常吃的一整顿搭配（如固定早餐或工作餐）建成套餐，记一餐时可一键整顿添加。
            </div>
            {mealCombos.length > 0 && (
              <div style={{ position: 'relative' }}>
                <Search
                  size={16}
                  color="#a7acb3"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  className="input"
                  style={{ paddingLeft: 36 }}
                  placeholder="搜索套餐名称或包含的食物"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
              </div>
            )}
          </section>

          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {sortedCombos.length === 0 ? (
              <div className="muted-text" style={{ textAlign: 'center', padding: 16 }}>
                {mealCombos.length === 0
                  ? '还没有常用套餐，点击上方「新建套餐」组装你的第一套固定搭配吧。'
                  : '没有找到匹配的套餐。'}
              </div>
            ) : (
              sortedCombos.map((combo) => {
                const comboNut = sumNutrients(
                  combo.items.map((i) => scaleNutrients(i.per100g, i.totalGrams))
                );
                const usedStr = formatLastUsed(combo.lastUsedAt);
                const itemsPreview = combo.items
                  .map((i) =>
                    i.inputMode === 'servings'
                      ? `${i.foodName}×${i.quantity}${i.servingLabel}`
                      : `${i.foodName} ${i.totalGrams}g`
                  )
                  .join(' + ');

                return (
                  <div key={combo.id} className="food-card">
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
                        合计 <strong>{Math.round(comboNut.calories)} kcal</strong> · 蛋{' '}
                        {comboNut.protein}g / 碳 {comboNut.carbs}g / 脂 {comboNut.fat}g
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="icon-btn"
                        title="编辑套餐"
                        aria-label={`编辑套餐${combo.name}`}
                        onClick={() => {
                          setComboEditingTarget(combo);
                          setComboEditingOpen(true);
                          scrollToEditorTop();
                        }}
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title="删除套餐"
                        aria-label={`删除套餐${combo.name}`}
                        onClick={() => onDeleteMealCombo(combo.id)}
                      >
                        <Trash2 size={15} color="#d6453d" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </>
      ) : (
        <>
          {editingOpen && (
        <div ref={editorRef}>
          <FoodEditorCard
            initialFood={editingTarget}
            categories={categories}
            onSave={(saved) => {
              onSaveFoodItem(saved);
              setEditingOpen(false);
            }}
            onCancel={() => setEditingOpen(false)}
          />
        </div>
      )}

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">食物与自定义模板库</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={15} />
            新建自定义
          </button>
        </div>
        <div className="muted-text">
          自定义食物优先置顶；所有食物均可直接编辑每份克数（按同比例自动重算营养素）或修改详细营养成分。
        </div>

        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            color="#a7acb3"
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
                  <button
                    type="button"
                    className="icon-btn"
                    title="编辑"
                    aria-label={`编辑${food.name}`}
                    onClick={() => openEditModal(food)}
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="删除食物"
                    aria-label={`删除${food.name}`}
                    onClick={() => onDeleteFood(food)}
                  >
                    <Trash2 size={15} color="#d6453d" />
                  </button>
                </div>
              </div>
            );
          })
        )}
          </section>
        </>
      )}
    </>
  );
}
