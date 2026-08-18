import React, { useEffect, useRef, useState } from 'react';
import AnimatedNumber from '@/components/motion/AnimatedNumber';

/* ------------------------------------------------------------------ */
/*  M6 · TimeBottle — 时光瓶余额意象                                     */
/*  瓶内光点数量 ≈ 余额；消费时光点飞出；获得时光点上升。                  */
/* ------------------------------------------------------------------ */

interface Particle {
  id: number;
  dx: number;
  dy: number;
  rising: boolean;
}

interface Props {
  balance: number;
  onClick?: () => void;
}

let particleId = 0;

/** 以 200 铅笔为"满瓶"参考容量（超过则视为满瓶+溢出光晕） */
const BOTTLE_CAPACITY = 200;

const TimeBottle: React.FC<Props> = ({ balance, onClick }) => {
  const prevRef = useRef(balance);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [pulse, setPulse] = useState<'gain' | 'spend' | null>(null);

  const fillPct = Math.max(0.06, Math.min(1, balance / BOTTLE_CAPACITY));
  const dotCount = Math.max(1, Math.min(12, Math.ceil(balance / 18)));

  /* ── 余额变化 → 光点飞出/升入 + 瓶身脉冲 ── */
  useEffect(() => {
    const prev = prevRef.current;
    if (balance === prev) return;
    const diff = balance - prev;
    prevRef.current = balance;

    const isSpend = diff < 0;
    const count = Math.min(8, Math.max(3, Math.round(Math.abs(diff) / 8)));
    const newParticles: Particle[] = Array.from({ length: count }, () => ({
      id: ++particleId,
      dx: (Math.random() - 0.5) * 90,
      dy: isSpend ? -(20 + Math.random() * 46) : -(14 + Math.random() * 30),
      rising: !isSpend,
    }));
    setParticles((p) => [...p, ...newParticles]);
    setPulse(isSpend ? 'spend' : 'gain');

    const cleanTimer = setTimeout(() => {
      setParticles((p) => p.filter((x) => !newParticles.some((n) => n.id === x.id)));
    }, 900);
    const pulseTimer = setTimeout(() => setPulse(null), 600);
    return () => {
      clearTimeout(cleanTimer);
      clearTimeout(pulseTimer);
    };
  }, [balance]);

  return (
    <button
      className={`time-bottle ${pulse ? `time-bottle--${pulse}` : ''}`}
      onClick={onClick}
      title="点击查看攒钱目标"
      aria-label={`时间铅笔余额 ${balance}`}
    >
      {/* Bottle */}
      <span className="time-bottle-glass">
        <span className="time-bottle-cork" />
        <span className="time-bottle-fill" style={{ height: `${fillPct * 100}%` }}>
          {/* 光点 */}
          {Array.from({ length: dotCount }).map((_, i) => (
            <span
              key={i}
              className="time-bottle-light"
              style={{
                left: `${12 + ((i * 37) % 70)}%`,
                bottom: `${8 + ((i * 23) % 70)}%`,
                animationDelay: `${(i % 5) * 0.45}s`,
              }}
            />
          ))}
        </span>
        <span className="time-bottle-shine" />
        {/* 飞出/升入的光点粒子 */}
        {particles.map((p) => (
          <span
            key={p.id}
            className={`time-bottle-particle ${p.rising ? 'particle--rise' : 'particle--fly'}`}
            style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px` } as React.CSSProperties}
          />
        ))}
      </span>

      {/* Rolling number */}
      <span className="time-bottle-value">
        <AnimatedNumber value={balance} />
        <span className="time-bottle-unit">🖊️</span>
      </span>
    </button>
  );
};

export default TimeBottle;
