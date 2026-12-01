import type { FoodItem } from '../types/nutrition';
import { convertPerServingToPer100g, createEmptyNutrients } from '../utils/nutrition.ts';

/**
 * 严格按用户指定清单收录的 13 种内置食物（营养值均换算为每 100g 标准档案，能量 1 kcal = 4.184 kJ）
 */
export const PRESET_FOODS: FoodItem[] = [
  {
    id: 'preset-bcpark-toast',
    name: '全麦面包（BCPARK全麦软吐司）',
    category: '主食',
    isCustom: false,
    servingLabel: '片',
    gramsPerServing: 40,
    note: '按包装每 100g 营养成分表录入（1201kJ）',
    per100g: createEmptyNutrients({
      calories: 287.0,
      protein: 11.8,
      fat: 1.8,
      carbs: 53.0,
      fiber: 4.1,
      sodium: 317
    })
  },
  {
    id: 'preset-maixiaobao-chicken',
    name: '鸡胸肉（麦小饱低脂新奥尔良）',
    category: '肉蛋奶',
    isCustom: false,
    servingLabel: '袋',
    gramsPerServing: 50,
    note: '净含量 50g/袋，按包装每 100g 营养成分表录入（508kJ）',
    per100g: createEmptyNutrients({
      calories: 121.4,
      protein: 21.4,
      fat: 1.1,
      carbs: 6.1,
      sodium: 664
    })
  },
  {
    id: 'preset-ouya-milk',
    name: '纯牛奶（欧亚全脂灭菌乳）',
    category: '肉蛋奶',
    isCustom: false,
    servingLabel: '盒',
    gramsPerServing: 250,
    note: '按包装每 100g 营养成分表录入（271kJ，含钙 100mg）',
    per100g: createEmptyNutrients({
      calories: 64.8,
      protein: 3.2,
      fat: 3.6,
      carbs: 4.9,
      sodium: 50,
      calcium: 100
    })
  },
  {
    id: 'preset-electrolyte-3g',
    name: '电解质固体饮料（每份3g）',
    category: '补剂饮品',
    isCustom: false,
    servingLabel: '份',
    gramsPerServing: 3,
    note: '按包装每份 3g 营养成分表录入（10kJ，含牛磺酸 0.1g）',
    per100g: convertPerServingToPer100g(
      {
        calories: 2.39,
        protein: 0,
        fat: 0,
        carbs: 0.6,
        sodium: 14,
        potassium: 300,
        magnesium: 100,
        zinc: 9.0,
        selenium: 30.0,
        vitaminA: 130,
        vitaminC: 50.0,
        vitaminD: 4.0,
        vitaminB1: 2.0,
        vitaminB2: 1.0,
        vitaminB6: 1.0
      },
      3
    )
  },
  {
    id: 'preset-whey-30g',
    name: '蛋白粉（30g/份）',
    category: '补剂饮品',
    isCustom: false,
    servingLabel: '份',
    gramsPerServing: 30,
    note: '按包装每份 30g 营养成分表录入（472kJ）',
    per100g: convertPerServingToPer100g(
      {
        calories: 112.81,
        protein: 21.0,
        fat: 0.8,
        carbs: 5.0,
        sodium: 20,
        vitaminB1: 1.89,
        vitaminB2: 0.99,
        vitaminB6: 0.99
      },
      30
    )
  },
  {
    id: 'preset-banana',
    name: '香蕉',
    category: '蔬果',
    isCustom: false,
    servingLabel: '根',
    gramsPerServing: 110,
    note: '一根去皮可食部约 110g',
    per100g: createEmptyNutrients({
      calories: 89,
      protein: 1.1,
      carbs: 22.8,
      fat: 0.3,
      fiber: 2.6,
      sodium: 1,
      calcium: 5,
      iron: 0.3,
      potassium: 358,
      magnesium: 27,
      zinc: 0.2,
      vitaminA: 3,
      vitaminC: 8.7,
      vitaminB1: 0.03,
      vitaminB2: 0.07,
      vitaminB6: 0.37
    })
  },
  {
    id: 'preset-kiwi',
    name: '猕猴桃',
    category: '蔬果',
    isCustom: false,
    servingLabel: '个',
    gramsPerServing: 80,
    note: '一个去皮约 80g，维 C 含量极高',
    per100g: createEmptyNutrients({
      calories: 61,
      protein: 1.1,
      carbs: 14.7,
      fat: 0.5,
      fiber: 3.0,
      sodium: 3,
      calcium: 34,
      iron: 0.3,
      potassium: 312,
      magnesium: 17,
      zinc: 0.1,
      vitaminA: 4,
      vitaminC: 62,
      vitaminB1: 0.03,
      vitaminB2: 0.03,
      vitaminB6: 0.06
    })
  },
  {
    id: 'preset-green-apple',
    name: '青苹果',
    category: '蔬果',
    isCustom: false,
    servingLabel: '个',
    gramsPerServing: 180,
    note: '一个中等青苹果可食部约 180g',
    per100g: createEmptyNutrients({
      calories: 52,
      protein: 0.3,
      carbs: 13.8,
      fat: 0.2,
      fiber: 2.4,
      sodium: 1,
      calcium: 6,
      iron: 0.1,
      potassium: 107,
      magnesium: 5,
      vitaminA: 3,
      vitaminC: 4.6,
      vitaminB1: 0.02,
      vitaminB2: 0.03,
      vitaminB6: 0.04
    })
  },
  {
    id: 'preset-purple-cabbage',
    name: '紫甘蓝',
    category: '蔬果',
    isCustom: false,
    servingLabel: '份',
    gramsPerServing: 100,
    note: '富含膳食纤维、维 C 与钾',
    per100g: createEmptyNutrients({
      calories: 31,
      protein: 1.4,
      carbs: 7.4,
      fat: 0.2,
      fiber: 2.1,
      sodium: 27,
      calcium: 45,
      iron: 0.8,
      potassium: 243,
      magnesium: 16,
      zinc: 0.2,
      vitaminA: 56,
      vitaminC: 57,
      vitaminB1: 0.06,
      vitaminB2: 0.07,
      vitaminB6: 0.21
    })
  },
  {
    id: 'preset-cabbage',
    name: '球包菜（圆白菜）',
    category: '蔬果',
    isCustom: false,
    servingLabel: '份',
    gramsPerServing: 100,
    note: '低热量高纤维蔬菜',
    per100g: createEmptyNutrients({
      calories: 25,
      protein: 1.3,
      carbs: 5.8,
      fat: 0.1,
      fiber: 2.5,
      sodium: 18,
      calcium: 40,
      iron: 0.5,
      potassium: 170,
      magnesium: 12,
      zinc: 0.2,
      vitaminA: 5,
      vitaminC: 36.6,
      vitaminB1: 0.06,
      vitaminB2: 0.04,
      vitaminB6: 0.12
    })
  },
  {
    id: 'preset-nuts',
    name: '坚果（原味混合坚果）',
    category: '坚果油脂',
    isCustom: false,
    servingLabel: '包',
    gramsPerServing: 25,
    note: '一小把/1 小包约 25g',
    per100g: createEmptyNutrients({
      calories: 585,
      protein: 17.5,
      carbs: 24.0,
      fat: 48.0,
      fiber: 8.5,
      sodium: 15,
      calcium: 110,
      iron: 3.2,
      potassium: 580,
      magnesium: 185,
      zinc: 2.8,
      selenium: 8.0,
      vitaminB1: 0.28,
      vitaminB2: 0.35,
      vitaminB6: 0.25
    })
  },
  {
    id: 'preset-dark-choc-72',
    name: '72%纯度黑巧（5g/块）',
    category: '坚果油脂',
    isCustom: false,
    servingLabel: '块',
    gramsPerServing: 5,
    note: '1 小块 5g，富含镁、铁、钾',
    per100g: createEmptyNutrients({
      calories: 575,
      protein: 8.0,
      carbs: 36.0,
      fat: 42.0,
      fiber: 10.5,
      sodium: 20,
      calcium: 70,
      iron: 10.0,
      potassium: 680,
      magnesium: 210,
      zinc: 3.2
    })
  },
  {
    id: 'preset-tomato',
    name: '番茄',
    category: '蔬果',
    isCustom: false,
    servingLabel: '个',
    gramsPerServing: 150,
    note: '一个中等大小番茄约 150g',
    per100g: createEmptyNutrients({
      calories: 18,
      protein: 0.9,
      carbs: 3.9,
      fat: 0.2,
      fiber: 1.2,
      sodium: 5,
      calcium: 10,
      iron: 0.3,
      potassium: 237,
      magnesium: 11,
      zinc: 0.2,
      vitaminA: 42,
      vitaminC: 14,
      vitaminB1: 0.04,
      vitaminB2: 0.02,
      vitaminB6: 0.08
    })
  }
];
