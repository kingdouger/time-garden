/**
 * TimerControls — 控制按钮组
 *
 * 状态机驱动：根据 phase 显示不同按钮
 * 暂停规则：每个专注最多暂停 1 次（"时光回溯"豁免）
 */
import React from 'react';
import type { TimerPhase } from '@/stores/timer';

interface TimerControlsProps {
  phase: TimerPhase;
  pauseCount: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onAbandon: () => void;
  onConfirmAbandon: () => void;
}

const TimerControls: React.FC<TimerControlsProps> = ({
  phase, pauseCount,
  onStart, onPause, onResume, onReset, onAbandon, onConfirmAbandon,
}) => {
  return (
    <div className="timer-controls">
      {/* IDLE: Start */}
      {phase === 'idle' && (
        <button className="btn btn-primary btn-lg" onClick={onStart}>
          开始专注 🍅
        </button>
      )}

      {/* RUNNING: Pause / Reset / Abandon */}
      {phase === 'running' && (
        <>
          <button className="btn btn-outline btn-lg" onClick={onPause}>
            ⏸ 时光回溯
          </button>
          <button className="btn btn-ghost btn-lg" onClick={onReset}>
            🔄 重置
          </button>
          <button className="btn btn-ghost btn-lg" onClick={onAbandon} style={{ color: '#c0785a' }}>
            🥀 放弃
          </button>
        </>
      )}

      {/* PAUSED: Resume / Reset / Abandon */}
      {phase === 'paused' && (
        <>
          <button className="btn btn-primary btn-lg" onClick={onResume}>
            ▶ 继续浇灌
          </button>
          <button className="btn btn-ghost btn-lg" onClick={onReset}>
            🔄 重置
          </button>
          {pauseCount >= 1 && (
            <button className="btn btn-ghost btn-lg" onClick={onAbandon} style={{ color: '#c0785a' }}>
              🥀 放弃（暂停次数已用完）
            </button>
          )}
        </>
      )}

      {/* ABANDONED: Confirm */}
      {phase === 'abandoned' && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#7a6c5c', marginBottom: '12px', fontSize: '0.9rem' }}>
            🥀 本次时光种子已枯萎，不发放任何奖励
          </p>
          <button className="btn btn-outline btn-lg" onClick={onConfirmAbandon}>
            确认，重新播种
          </button>
        </div>
      )}

      {/* COMPLETED: auto-advancing */}
      {phase === 'completed' && (
        <div style={{ textAlign: 'center', color: '#7ba888', fontWeight: 600 }}>
          🌼 开花结果！即将进入下一阶段…
        </div>
      )}
    </div>
  );
};

export default React.memo(TimerControls);
