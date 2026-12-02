import { Capacitor } from '@capacitor/core';

export interface ExportResult {
  method: 'share' | 'download' | 'clipboard' | 'manual';
  message: string;
}

/**
 * 兼容电脑浏览器与安卓 Capacitor WebView 的文本文件导出：
 * 1. 安卓原生壳内优先调用系统分享面板（可直接“存到文件/发微信/存备忘录”）
 * 2. 若不支持文件分享，尝试自动复制剪贴板，确保不会出现“点了没反应”
 * 3. 电脑浏览器直接触发标准文件下载
 */
export async function exportTextFile(
  filename: string,
  content: string,
  mimeType: string
): Promise<ExportResult> {
  const isNative = Capacitor.isNativePlatform();

  // 安卓/移动端优先尝试系统原生分享（带文件），避免 WebView 静默拦截 blob 下载
  if (isNative && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([content], filename, { type: mimeType });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: filename, files: [file] });
        return { method: 'share', message: `已调起系统分享保存：${filename}` };
      }
      await navigator.share({ title: filename, text: content });
      return { method: 'share', message: `已调起系统分享文本：${filename}` };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { method: 'share', message: '已取消分享' };
      }
    }
  }

  // 非原生环境（电脑/手机浏览器）使用标准下载
  if (!isNative) {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return { method: 'download', message: `已下载文件：${filename}` };
    } catch {
      // fall through to clipboard
    }
  }

  // 安卓 WebView 兜底：写入剪贴板并提示用户直接粘贴保存
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(content);
      return {
        method: 'clipboard',
        message: '已自动复制到剪贴板（安卓端已防拦截），可直接粘贴到备忘录或微信保存'
      };
    }
  } catch {
    // fall through to manual
  }

  return {
    method: 'manual',
    message: '当前设备限制自动导出，已展开内容框，长按全选复制即可保存'
  };
}
