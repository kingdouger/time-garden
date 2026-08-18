/**
 * FocusSanctum — 专注结界（沉浸模式）
 *
 * 全屏进入无干扰视图：大号倒计时 + 任务名 + 退出确认
 * 奶油色背景 + 植物剪影装饰
 */
import React, { useState, useCallback } from 'react';
import type { TimerMode } from '@/stores/timer';

interface FocusSanctumProps {
  active: boolean;
  timeLeft: number;
  mode: TimerMode;
  taskTitle: string;
  phase: string;
  onExit: () => void;
}

const MODE_EMOJI: Record<TimerMode, string> = {
  work: '🍅',
  shortBreak: '🍵',
  longBreak: '🌿',
};

const MODE_LABELS: Record<TimerMode, string> = {
  work: '专注浇灌中',
  shortBreak: '微风小憩',
  longBreak: '树荫午休',
};

const FocusSanctum: React.FC<FocusSanctumProps> = ({
  active, timeLeft, mode, taskTitle, phase, onExit,
}) => {
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const handleExitClick = useCallback(() => {
    if (phase === 'running') {
      setShowExitConfirm(true);
    } else {
      onExit();
    }
  }, [phase, onExit]);

  const handleConfirmExit = useCallback(() => {
    setShowExitConfirm(false);
    onExit();
  }, [onExit]);

  if (!active) return null;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const displayTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <div className="focus-sanctum">
      {/* Background decorations */}
      <div className="sanctum-bg-decor">
        <span style={{ position: 'absolute', bottom: '10%', left: '5%', fontSize: '4rem', opacity: 0.15 }}>🌿</span>
        <span style={{ position: 'absolute', bottom: '15%', right: '8%', fontSize: '3.5rem', opacity: 0.12 }}>🌸</span>
        <span style={{ position: 'absolute', top: '12%', left: '10%', fontSize: '3rem', opacity: 0.1 }}>🌱</span>
        <span style={{ position: 'absolute', top: '20%', right: '12%', fontSize: '2.5rem', opacity: 0.1 }}>🍃</span>
        <span style={{ position: 'absolute', bottom: '30%', left: '15%', fontSize: '2rem', opacity: 0.08 }}>🌻</span>
        <span style={{ position: 'absolute', bottom: '25%', right: '18%', fontSize: '2.5rem', opacity: 0.08 }}>🌷</span>
      </div>

      {/* Main content */}
      <div className="sanctum-content">
        <div className="sanctum-mode-label">
          {MODE_EMOJI[mode]} {MODE_LABELS[mode]}
        </div>

        <div className="sanctum-timer">
          {displayTime}
        </div>

        {taskTitle && (
          <div className="sanctum-task">
            📋 {taskTitle}
          </div>
        )}

        <div className="sanctum-hint">
          深呼吸，让心流自然涌现
        </div>
      </div>

      {/* Exit button */}
      <button className="sanctum-exit-btn" onClick={handleExitClick}>
        退出结界
      </button>

      {/* Exit confirmation dialog */}
      {showExitConfirm && (
        <div className="sanctum-confirm-overlay">
          <div className="sanctum-confirm-dialog">
            <p style={{ color: '#4e4238', fontWeight: 600, marginBottom: '16px' }}>
              确定要退出专注结界吗？
            </p>
            <p style={{ color: '#7a6c5c', fontSize: '0.85rem', marginBottom: '20px' }}>
              退出后计时不会停止，但会回到普通视图
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button className="btn btn-outline" onClick={() => setShowExitConfirm(false)}>
                继续专注
              </button>
              <button className="btn btn-ghost" onClick={handleConfirmExit} style={{ color: '#c0785a' }}>
                退出结界
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(FocusSanctum);
