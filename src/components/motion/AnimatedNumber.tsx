import React, { useEffect, useRef, useState } from 'react';

/* ------------------------------------------------------------------ */
/*  M6 · AnimatedNumber — 数值滚动动画                                   */
/*  用 ease-out 插值把数值从旧值平滑滚动到新值。                          */
/* ------------------------------------------------------------------ */

interface Props {
  value: number;
  /** 动画时长（ms） */
  duration?: number;
  /** 自定义格式化 */
  format?: (n: number) => string;
  className?: string;
}

const AnimatedNumber: React.FC<Props> = ({ value, duration = 700, format, className }) => {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const from = fromRef.current;
    const to = value;
    if (from === to) return;

    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
      }
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      fromRef.current = to;
    };
  }, [value, duration]);

  const formatter = format ?? ((n: number) => String(Math.round(n)));
  return <span className={className}>{formatter(display)}</span>;
};

export default AnimatedNumber;
