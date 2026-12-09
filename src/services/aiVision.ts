import {
  DEFAULT_FOOD_CATEGORIES,
  type AIFoodRecognitionItem,
  type AIFoodRecognitionResult,
  type AIProviderPreset,
  type AISettings,
  type FoodCategory
} from '../types/nutrition.ts';
import { createEmptyNutrients, normalizeNutrientsWithAtwater } from '../utils/nutrition.ts';

export const FOOD_CATEGORY_LIST: FoodCategory[] = [...DEFAULT_FOOD_CATEGORIES];

const CATEGORY_ALIAS_RULES: { keywords: string[]; category: FoodCategory }[] = [
  {
    keywords: [
      '补剂饮品', '蛋白粉', '乳清', '电解质', '肌酸', '维生素', '补剂',
      '饮品', '饮料', '咖啡', '拿铁', '美式', '奶茶', '果汁', '汽水', '可乐', '奶昔', '茶饮', '红茶', '绿茶', '乌龙茶', '啤酒', '红酒'
    ],
    category: '补剂饮品'
  },
  {
    keywords: ['豆制品', '豆腐', '豆干', '豆皮', '腐竹', '千张', '纳豆', '豆浆', '素鸡', '毛豆'],
    category: '豆制品'
  },
  {
    keywords: [
      '坚果油脂', '坚果', '核桃', '杏仁', '巴旦木', '腰果', '花生', '开心果', '夏威夷果',
      '瓜子', '黑巧', '巧克力', '黄油', '橄榄油', '花生油', '食用油', '沙拉酱', '芝麻', '牛油果'
    ],
    category: '坚果油脂'
  },
  {
    keywords: [
      '主食', '米饭', '糙米', '紫米', '面条', '拉面', '意面', '面包', '吐司', '馒头',
      '包子', '饺子', '馄饨', '燕麦', '红薯', '紫薯', '玉米', '土豆', '粉丝', '米线',
      '河粉', '白粥', '小米粥', '杂粮', '全麦', '烧饼', '手抓饼', '谷物'
    ],
    category: '主食'
  },
  {
    keywords: [
      '肉蛋奶', '鸡胸', '鸡腿', '鸡翅', '鸡肉', '牛肉', '牛排', '猪肉', '里脊', '羊肉',
      '鸭肉', '鹅肉', '鱼', '三文鱼', '金枪鱼', '虾', '蟹', '贝', '海鲜', '鸡蛋',
      '鸭蛋', '鹌鹑蛋', '纯牛奶', '牛奶', '酸奶', '芝士', '奶酪', '火腿', '培根', '香肠'
    ],
    category: '肉蛋奶'
  },
  {
    keywords: [
      '蔬果', '蔬菜', '水果', '苹果', '香蕉', '猕猴桃', '橙子', '橘子', '梨', '葡萄',
      '西瓜', '草莓', '蓝莓', '芒果', '菠萝', '桃子', '番茄', '西红柿', '黄瓜', '生菜',
      '西兰花', '花椰菜', '甘蓝', '包菜', '卷心菜', '白菜', '青菜', '菠菜', '油麦菜',
      '芹菜', '香菇', '金针菇', '木耳', '竹笋', '胡萝卜', '白萝卜', '茄子', '辣椒', '冬瓜', '南瓜'
    ],
    category: '蔬果'
  },
  {
    keywords: ['家常菜', '炒', '炖', '焖', '蒸', '烧', '拌', '卤', '烤', '汤', '煲', '盖饭', '便当', '套餐', '菜肴', '火锅', '麻辣烫'],
    category: '家常菜'
  }
];

/**
 * 将 AI 返回的分类或食物名称标准化为可用分类列表中的一个
 */
export function normalizeFoodCategory(
  rawCategory?: unknown,
  foodName = '',
  availableCategories: FoodCategory[] = FOOD_CATEGORY_LIST
): FoodCategory {
  const categories = availableCategories.length > 0 ? availableCategories : FOOD_CATEGORY_LIST;
  const raw = typeof rawCategory === 'string' ? rawCategory.trim() : '';
  if (raw && categories.includes(raw)) {
    return raw;
  }

  for (const source of [raw, foodName.trim()]) {
    if (!source) continue;
    for (const cat of categories) {
      if (source.includes(cat) || (source.length >= 2 && cat.includes(source))) {
        return cat;
      }
    }
    for (const rule of CATEGORY_ALIAS_RULES) {
      if (rule.keywords.some((kw) => source.includes(kw)) && categories.includes(rule.category)) {
        return rule.category;
      }
    }
  }

  return categories.includes('其他') ? '其他' : categories[categories.length - 1];
}

export const AI_PROVIDER_PRESETS: Record<
  AIProviderPreset,
  { label: string; baseUrl: string; defaultModel: string; defaultChatModel: string; hint: string }
> = {
  zhipu: {
    label: '智谱清言 (GLM-4V-Flash 免费)',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4v-flash',
    defaultChatModel: 'glm-4-flash',
    hint: '拍照用免费 glm-4v-flash，文字问诊默认用免费极速 glm-4-flash（响应快数倍）'
  },
  deepseek: {
    label: 'DeepSeek (看图 + 对话)',
    baseUrl: 'https://api.deepseek.com',
    defaultModel: 'deepseek-flash',
    defaultChatModel: 'deepseek-chat',
    hint: '拍照用 deepseek-flash，文字问诊与月报默认用极速 deepseek-chat'
  },
  qwen: {
    label: '阿里通义千问 (Qwen-VL)',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-vl-plus',
    defaultChatModel: 'qwen-turbo',
    hint: '阿里云百炼平台 OpenAI 兼容接口，文字问诊默认用 qwen-turbo 更快'
  },
  siliconflow: {
    label: '硅基流动 (SiliconFlow)',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-VL-72B-Instruct',
    defaultChatModel: 'Qwen/Qwen2.5-7B-Instruct',
    hint: '支持多种开源视觉与纯文本模型，国内直连'
  },
  gemini_openai: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    defaultChatModel: 'gemini-2.5-flash',
    hint: '需网络可访问 Google API'
  },
  openai: {
    label: 'OpenAI (GPT-4o-mini)',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    defaultChatModel: 'gpt-4o-mini',
    hint: '通用多模态模型，识别精度高'
  },
  custom: {
    label: '自定义兼容接口',
    baseUrl: '',
    defaultModel: '',
    defaultChatModel: '',
    hint: '填写任意支持 OpenAI Vision 格式的接口地址'
  }
};

function buildEstimateSystemPrompt(categories: FoodCategory[], mode: 'photo' | 'text'): string {
  const list = categories.length > 0 ? categories : FOOD_CATEGORY_LIST;
  const intro =
    mode === 'photo'
      ? '请识别图片中的每一种食物/菜品，估算可食部分的重量（克），判断它最贴合的食物分类，并给出该份重量的热量与营养成分估算。'
      : '请根据用户的文字描述，拆解出其中每一种食物/菜品，结合常见餐饮分量（如一碗、一块、一份等，若用户已给出克数则严格按克数）估算可食部分重量（克），判断最贴合的食物分类，并给出该份重量的热量与营养成分估算。';
  return `你是一位专业的中国注册营养师与健身饮食分析师。
${intro}
请严格只输出纯 JSON，不要包含额外解释文字，字段格式如下：
{
  "summary": "一句话总结整餐情况与估重依据",
  "items": [
    {
      "name": "食物名称（中文）",
      "category": "从 ${list.join(' / ')} 中选一个最贴切的",
      "estimatedGrams": 150,
      "servingLabel": "份",
      "servings": 1,
      "confidenceNote": "估重依据简述",
      "nutrients": {
        "calories": 210,
        "protein": 22.5,
        "carbs": 12.0,
        "fat": 7.5,
        "fiber": 2.1,
        "sodium": 420,
        "calcium": 35,
        "iron": 1.4,
        "potassium": 280,
        "magnesium": 24,
        "zinc": 1.2,
        "selenium": 3.0,
        "vitaminA": 45,
        "vitaminC": 12,
        "vitaminD": 0.2,
        "vitaminB1": 0.09,
        "vitaminB2": 0.15,
        "vitaminB6": 0.12
      }
    }
  ]
}
注意：nutrients 中所有数值必须对应 estimatedGrams 这整份的实际含量（不是每100克），单位分别为 kcal/g/mg/μg，缺省可填 0。`;
}

/**
 * 将手机拍摄的大图压缩为合适尺寸，节省流量和本地存储空间
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1024,
  quality = 0.82
): Promise<{ dataUrl: string; thumbUrl: string }> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('解析图片失败'));
    el.src = rawUrl;
  });

  const renderResized = (maxSize: number, q: number): string => {
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawUrl;
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', q);
  };

  return {
    dataUrl: renderResized(maxDimension, quality),
    thumbUrl: renderResized(180, 0.7)
  };
}

function extractJsonPayload(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('AI 返回内容不是有效 JSON，请重试或补充描述后再试');
  }
}

export function parseAndNormalizeFoodResult(
  rawText: string,
  categories: FoodCategory[] = FOOD_CATEGORY_LIST,
  defaultSummary = '已完成食物估算，可在保存前微调重量或补充说明。'
): AIFoodRecognitionResult {
  const parsed = extractJsonPayload(rawText) as {
    summary?: string;
    items?: Array<{
      name?: string;
      category?: string;
      estimatedGrams?: number;
      servingLabel?: string;
      servings?: number;
      confidenceNote?: string;
      nutrients?: Record<string, number>;
    }>;
  };

  if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new Error('未识别出有效食物条目，请补充描述或换一张更清晰的照片');
  }

  const items: AIFoodRecognitionItem[] = parsed.items.map((item) => {
    const name = String(item.name || '未知食物').trim();
    const estimatedGrams = Math.max(1, Math.round(Number(item.estimatedGrams) || 100));
    const rawNutrients = createEmptyNutrients(item.nutrients || {});
    return {
      name,
      category: normalizeFoodCategory(item.category, name, categories),
      estimatedGrams,
      servingLabel: String(item.servingLabel || '份').trim() || '份',
      servings: Math.max(0.1, Number(item.servings) || 1),
      confidenceNote: item.confidenceNote ? String(item.confidenceNote) : undefined,
      nutrients: normalizeNutrientsWithAtwater(rawNutrients)
    };
  });

  return {
    summary: String(parsed.summary || defaultSummary),
    items
  };
}

async function callFoodEstimateApi(params: {
  imageDataUrl?: string;
  userText: string;
  settings: AISettings;
  categories?: FoodCategory[];
  defaultSummary?: string;
  signal?: AbortSignal;
}): Promise<AIFoodRecognitionResult> {
  const {
    imageDataUrl,
    userText,
    settings,
    categories = FOOD_CATEGORY_LIST,
    defaultSummary,
    signal
  } = params;
  if (!settings.apiKey.trim()) {
    throw new Error('尚未填写大模型 API Key，请先到“我的设置”中配置');
  }
  const hasImage = Boolean(imageDataUrl && imageDataUrl.trim());
  const activeModel = hasImage
    ? settings.model.trim()
    : settings.chatModel?.trim() || settings.model.trim();
  if (!settings.baseUrl.trim() || !activeModel) {
    throw new Error('模型接口地址或模型名称不能为空');
  }

  const endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const userContent = hasImage
    ? [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: imageDataUrl! } }
      ]
    : userText;

  const response = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: activeModel,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: buildEstimateSystemPrompt(categories, hasImage ? 'photo' : 'text')
        },
        {
          role: 'user',
          content: userContent
        }
      ]
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`识别请求失败 (${response.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('模型未返回有效文本');
  }

  return parseAndNormalizeFoodResult(content, categories, defaultSummary);
}

export async function recognizeFoodFromImage(
  imageDataUrl: string,
  settings: AISettings,
  userHint = '',
  categories: FoodCategory[] = FOOD_CATEGORY_LIST,
  signal?: AbortSignal
): Promise<AIFoodRecognitionResult> {
  const userText = userHint.trim()
    ? `请分析这张餐食照片。用户补充说明：${userHint.trim()}`
    : '请分析这张餐食照片中的食物种类、估算重量和营养成分。';
  return callFoodEstimateApi({
    imageDataUrl,
    userText,
    settings,
    categories,
    defaultSummary: '已完成拍照食物估算，可在保存前微调重量或补充说明。',
    signal
  });
}

export async function recognizeFoodFromText(
  description: string,
  settings: AISettings,
  categories: FoodCategory[] = FOOD_CATEGORY_LIST,
  signal?: AbortSignal
): Promise<AIFoodRecognitionResult> {
  const clean = description.trim();
  if (!clean) {
    throw new Error('请先描述吃了什么食物及大概份量');
  }
  const userText = `用户没有拍照，请你根据以下文字描述估算这一餐各食物的克重与营养成分：\n「${clean}」`;
  return callFoodEstimateApi({
    userText,
    settings,
    categories,
    defaultSummary: '已根据文字描述完成估重，可在保存前微调克数或补充说明。',
    signal
  });
}

export async function refineFoodRecognition(params: {
  imageDataUrl?: string;
  previousItems: {
    name: string;
    category?: FoodCategory;
    grams: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }[];
  followUpNote: string;
  settings: AISettings;
  categories?: FoodCategory[];
  signal?: AbortSignal;
}): Promise<AIFoodRecognitionResult> {
  const {
    imageDataUrl,
    previousItems,
    followUpNote,
    settings,
    categories = FOOD_CATEGORY_LIST,
    signal
  } = params;
  if (!followUpNote.trim()) {
    throw new Error('请先输入补充说明再让 AI 重新判断');
  }
  const sourceLabel = imageDataUrl ? '这张照片' : '你之前的文字描述';
  const userText = `你刚才对${sourceLabel}给出了如下初步估算结果：
${JSON.stringify(previousItems)}

现在用户补充/纠错说明如下：
「${followUpNote.trim()}」

请结合${imageDataUrl ? '原图与' : ''}用户的补充说明，重新修正菜品名称、食物分类（category）、估算重量与各项营养成分（未提及修改的菜品请尽量保持稳定），并按原 JSON 格式输出更新后的完整清单，在 summary 中简要说明你做了哪些调整。`;

  return callFoodEstimateApi({
    imageDataUrl,
    userText,
    settings,
    categories,
    signal
  });
}
