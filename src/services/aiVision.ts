import type {
  AIFoodRecognitionItem,
  AIFoodRecognitionResult,
  AIProviderPreset,
  AISettings
} from '../types/nutrition';
import { createEmptyNutrients, normalizeNutrientsWithAtwater } from '../utils/nutrition';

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

const VISION_SYSTEM_PROMPT = `你是一位专业的中国注册营养师与健身饮食分析师。
请识别图片中的每一种食物/菜品，估算可食部分的重量（克），并给出该份重量的热量与营养成分估算。
请严格只输出纯 JSON，不要包含额外解释文字，字段格式如下：
{
  "summary": "一句话总结整餐情况与估重依据",
  "items": [
    {
      "name": "食物名称（中文）",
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
    throw new Error('AI 返回内容不是有效 JSON，请重试或换个角度拍照');
  }
}

async function callVisionApi(
  imageDataUrl: string,
  userText: string,
  settings: AISettings
): Promise<AIFoodRecognitionResult> {
  if (!settings.apiKey.trim()) {
    throw new Error('尚未填写大模型 API Key，请先到“我的设置”中配置');
  }
  if (!settings.baseUrl.trim() || !settings.model.trim()) {
    throw new Error('模型接口地址或模型名称不能为空');
  }

  const endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: settings.model.trim(),
      temperature: 0.2,
      messages: [
        { role: 'system', content: VISION_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: userText },
            { type: 'image_url', image_url: { url: imageDataUrl } }
          ]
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

  const parsed = extractJsonPayload(content) as {
    summary?: string;
    items?: Array<{
      name?: string;
      estimatedGrams?: number;
      servingLabel?: string;
      servings?: number;
      confidenceNote?: string;
      nutrients?: Record<string, number>;
    }>;
  };

  if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new Error('未在图片中识别出食物，请尝试换一张更清晰的照片');
  }

  const items: AIFoodRecognitionItem[] = parsed.items.map((item) => {
    const estimatedGrams = Math.max(1, Math.round(Number(item.estimatedGrams) || 100));
    const rawNutrients = createEmptyNutrients(item.nutrients || {});
    return {
      name: String(item.name || '未知食物').trim(),
      estimatedGrams,
      servingLabel: String(item.servingLabel || '份').trim() || '份',
      servings: Math.max(0.1, Number(item.servings) || 1),
      confidenceNote: item.confidenceNote ? String(item.confidenceNote) : undefined,
      nutrients: normalizeNutrientsWithAtwater(rawNutrients)
    };
  });

  return {
    summary: String(parsed.summary || '已完成拍照食物估算，可在保存前微调重量或补充说明。'),
    items
  };
}

export async function recognizeFoodFromImage(
  imageDataUrl: string,
  settings: AISettings,
  userHint = ''
): Promise<AIFoodRecognitionResult> {
  const userText = userHint.trim()
    ? `请分析这张餐食照片。用户补充说明：${userHint.trim()}`
    : '请分析这张餐食照片中的食物种类、估算重量和营养成分。';
  return callVisionApi(imageDataUrl, userText, settings);
}

export async function refineFoodRecognition(params: {
  imageDataUrl: string;
  previousItems: {
    name: string;
    grams: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }[];
  followUpNote: string;
  settings: AISettings;
}): Promise<AIFoodRecognitionResult> {
  const { imageDataUrl, previousItems, followUpNote, settings } = params;
  if (!followUpNote.trim()) {
    throw new Error('请先输入补充说明再让 AI 重新判断');
  }
  const userText = `你刚才对这张照片给出了如下初步识别结果：
${JSON.stringify(previousItems)}

现在用户补充/纠错说明如下：
「${followUpNote.trim()}」

请结合原图与用户的补充说明，重新修正菜品名称、估算重量与各项营养成分（未提及修改的菜品请尽量保持稳定），并按原 JSON 格式输出更新后的完整清单，在 summary 中简要说明你做了哪些调整。`;

  return callVisionApi(imageDataUrl, userText, settings);
}
