import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

interface NumericInputProps {
  value: number | undefined;
  onValueChange: (next: number | undefined) => void;
  min?: number;
  max?: number;
  allowEmpty?: boolean;
  emptyFallback?: number;
  step?: string | number;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

/**
 * 解决受控 number 输入框清空时最高位数字删不掉、回弹粘连的问题：
 * 聚焦编辑期间保留原始输入字符串，失焦时再做边界裁剪与格式化。
 */
export function NumericInput({
  value,
  onValueChange,
  min,
  max,
  allowEmpty = false,
  emptyFallback = 0,
  placeholder,
  className = 'input',
  style,
  ariaLabel
}: NumericInputProps) {
  const formatProp = (v: number | undefined) =>
    typeof v === 'number' && Number.isFinite(v) ? String(v) : '';

  const [draft, setDraft] = useState<string>(() => formatProp(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatProp(value));
    }
  }, [value, focused]);

  const clamp = (n: number): number => {
    let out = n;
    if (typeof min === 'number') out = Math.max(min, out);
    if (typeof max === 'number') out = Math.min(max, out);
    return out;
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      className={className}
      style={style}
      placeholder={placeholder}
      aria-label={ariaLabel}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^\d.]/g, '');
        // 仅允许一个小数点
        const firstDot = raw.indexOf('.');
        const sanitized =
          firstDot >= 0
            ? raw.slice(0, firstDot + 1) + raw.slice(firstDot + 1).replace(/\./g, '')
            : raw;

        setDraft(sanitized);

        if (sanitized === '' || sanitized === '.') {
          if (allowEmpty) {
            onValueChange(undefined);
          }
          return;
        }

        const parsed = Number(sanitized);
        if (Number.isFinite(parsed)) {
          onValueChange(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const trimmed = draft.trim();
        if (trimmed === '' || trimmed === '.') {
          if (allowEmpty) {
            setDraft('');
            onValueChange(undefined);
          } else {
            const fallback = clamp(emptyFallback);
            setDraft(String(fallback));
            onValueChange(fallback);
          }
          return;
        }
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) {
          const fallback = allowEmpty ? undefined : clamp(emptyFallback);
          setDraft(formatProp(fallback));
          onValueChange(fallback);
          return;
        }
        const clamped = clamp(parsed);
        setDraft(String(clamped));
        onValueChange(clamped);
      }}
    />
  );
}
