/**
 * TimerRing — 圆形进度环（阳光能量意象）
 *
 * 渐变描边 + 顶部移动标记（太阳/露珠）+ 完成时花瓣粒子
 */
import React, { useMemo } from 'react';
import type { TimerMode, TimerPhase } from '@/stores/timer';

const RADIUS = 110;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SIZE = 260;
const CENTER = SIZE / 2;

interface TimerRingProps {
  progress: number;       // 0..1
  timeLeft: number;       // seconds
  mode: TimerMode;
  phase: TimerPhase;
  currentRound: number;
  showCelebration: boolean;
  particles: CelebrationParticle[];
}

export interface CelebrationParticle {
  id: number;
  emoji: string;
  angle: number;
  distance: number;
  delay: number;
}

const MODE_COLORS: Record<TimerMode, { primary: string; glow: string; bg: string }> = {
  work: { primary: '#7ba888', glow: '#7ba88844', bg: '#7ba88818' },
  shortBreak: { primary: '#7ec8e3', glow: '#7ec8e344', bg: '#7ec8e318' },
  longBreak: { primary: '#b8a9c9', glow: '#b8a9c944', bg: '#b8a9c918' },
};

const MODE_LABELS: Record<TimerMode, string> = {
  work: '浇灌时光种子',
  shortBreak: '微风拂过',
  longBreak: '树荫午休',
};

const MODE_EMOJI: Record<TimerMode, string> = {
  work: '🍅',
  shortBreak: '🍵',
  longBreak: '🌿',
};

const TimerRing: React.FC<TimerRingProps> = ({
  progress, timeLeft, mode, phase, currentRound, showCelebration, particles,
}) => {
  const colors = MODE_COLORS[mode];
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const displayTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // Marker position (top of progress arc)
  const markerAngle = progress * 2 * Math.PI - Math.PI / 2;
  const markerX = CENTER + RADIUS * Math.cos(markerAngle);
  const markerY = CENTER + RADIUS * Math.sin(markerAngle);

  // Phase label
  const phaseLabel = useMemo(() => {
    if (phase === 'idle') return '准备开始';
    if (phase === 'running') return MODE_LABELS[mode];
    if (phase === 'paused') return '时光回溯中';
    if (phase === 'completed') return '开花结果！';
    if (phase === 'abandoned') return '时光枯萎…';
    return '';
  }, [phase, mode]);

  return (
    <div className="timer-ring-wrapper">
      <div style={{ position: 'relative', width: SIZE, height: SIZE, margin: '0 auto' }}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {/* Background ring */}
          <circle
            cx={CENTER} cy={CENTER} r={RADIUS}
            fill="none" stroke="#f0ebe3" strokeWidth="14"
          />
          {/* Subtle glow ring */}
          <circle
            cx={CENTER} cy={CENTER} r={RADIUS}
            fill="none" stroke={colors.bg} strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            style={{ transition: 'stroke-dashoffset 0.8s ease' }}
          />
          {/* Progress ring */}
          <circle
            cx={CENTER} cy={CENTER} r={RADIUS}
            fill="none" stroke={colors.primary} strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            style={{ transition: 'stroke-dashoffset 0.5s ease' }}
          />
          {/* Moving marker (sun/dewdrop) */}
          {phase === 'running' && progress > 0 && (
            <circle
              cx={markerX} cy={markerY} r="7"
              fill={colors.primary}
              stroke="#fff" strokeWidth="2.5"
              style={{
                filter: `drop-shadow(0 0 6px ${colors.glow})`,
                transition: 'cx 0.5s ease, cy 0.5s ease',
              }}
            />
          )}
        </svg>

        {/* Center content */}
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            fontSize: '3.4rem', fontWeight: 700, color: '#4e4238',
            fontVariantNumeric: 'tabular-nums', letterSpacing: '2px', lineHeight: 1,
          }}>
            {displayTime}
          </div>
          <div style={{
            color: '#7a6c5c', fontSize: '0.9rem', marginTop: '8px', fontWeight: 500,
          }}>
            {MODE_EMOJI[mode]} {phaseLabel}
          </div>
          <div style={{
            color: '#a89888', fontSize: '0.78rem', marginTop: '3px',
          }}>
            第 {currentRound} 轮
          </div>
        </div>

        {/* Celebration particles */}
        {showCelebration && particles.map((p) => (
          <span
            key={p.id}
            className="animate-celebrate"
            style={{
              position: 'absolute',
              left: '50%', top: '50%',
              fontSize: '1.5rem',
              '--angle': `${p.angle}deg`,
              '--distance': `${p.distance}px`,
              animationDelay: `${p.delay}s`,
              pointerEvents: 'none',
            } as React.CSSProperties}
          >
            {p.emoji}
          </span>
        ))}
      </div>
    </div>
  );
};

export default React.memo(TimerRing);
export { MODE_LABELS, MODE_EMOJI, MODE_COLORS };
