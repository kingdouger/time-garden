/**
 * TimerView — 专注番茄钟（时光花房）
 *
 * 花园治愈风重设计，显式状态机驱动，组件化拆分。
 * 崩溃修复要点：
 *   1. 所有 store 用 selector 按需订阅，不订阅整个 store
 *   2. 不在 render 中调用 setState
 *   3. useEffect 依赖数组稳定（原始值 + useRef）
 *   4. 庆祝/奖励用 ref + setTimeout 管理，不形成反馈环
 */
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  useTimerStore,
  getTimerProgress,
  type TimerMode,
} from '@/stores/timer';
import { useTasksStore } from '@/stores/tasks';
import { useEconomyStore } from '@/stores/economy';
import { useUserStore } from '@/stores/user';
import { POMODORO_REWARD } from '@/config/economy';
import { useGardenStore } from '@/stores/garden';
import TimerRing, { MODE_LABELS, MODE_EMOJI, type CelebrationParticle } from '@/components/timer/TimerRing';
import TimerControls from '@/components/timer/TimerControls';
import FocusGoalCard from '@/components/timer/FocusGoalCard';
import SoundBar from '@/components/timer/SoundBar';
import FocusSanctum from '@/components/timer/FocusSanctum';
import TimerBoundary from '@/components/TimerBoundary';
import { pomodoroConfetti } from '@/utils/confetti';
import { playReward } from '@/utils/sfx';

/* ── Constants ── */
const CELEBRATION_EMOJIS = ['🎉', '🌸', '✨', '🍅', '🌻', '⭐', '🎊', '💚'];

const SEED_REWARDS = [
  { id: 'seed-sunflower', name: '向日葵种子', icon: '🌻' },
  { id: 'seed-flower', name: '花朵种子', icon: '🌸' },
  { id: 'seed-rose', name: '玫瑰种子', icon: '🌹' },
  { id: 'seed-tulip', name: '郁金香种子', icon: '🌷' },
];

const TIPS = [
  '每完成一个番茄钟可获得 5 时间铅笔 🖊️ + 20 经验 + 随机种子🌱',
  '关联任务后，番茄进度会自动记录到任务上哦！',
  '每个专注最多暂停 1 次——"时光回溯"豁免，再次暂停则作废',
  '开启「专注结界」进入沉浸模式，远离干扰',
  '让时光自然流转：开启自动循环，专注与休息无缝衔接',
  '每完成 4 轮专注，进入长休息，让大脑充分放松',
];

/* ── Main Component ── */
function TimerViewInner() {
  /* ── Timer store — 按需订阅原始值，避免整 store 订阅 ── */
  const mode = useTimerStore((s) => s.mode);
  const phase = useTimerStore((s) => s.phase);
  const timeLeft = useTimerStore((s) => s.timeLeft);
  const currentRound = useTimerStore((s) => s.currentRound);
  const completedPomodoros = useTimerStore((s) => s.completedPomodoros);
  const todayMinutes = useTimerStore((s) => s.todayMinutes);
  const workDuration = useTimerStore((s) => s.workDuration);
  const shortBreakDuration = useTimerStore((s) => s.shortBreakDuration);
  const longBreakDuration = useTimerStore((s) => s.longBreakDuration);
  const roundsBeforeLong = useTimerStore((s) => s.roundsBeforeLong);
  const dailyGoal = useTimerStore((s) => s.dailyGoal);
  const streak = useTimerStore((s) => s.streak);
  const autoAdvance = useTimerStore((s) => s.autoAdvance);
  const lastMinuteWarning = useTimerStore((s) => s.lastMinuteWarning);
  const pauseCount = useTimerStore((s) => s.pauseCountThisSession);

  /* ── Actions (Zustand actions are stable references) ── */
  const start = useTimerStore((s) => s.start);
  const pause = useTimerStore((s) => s.pause);
  const resume = useTimerStore((s) => s.resume);
  const reset = useTimerStore((s) => s.reset);
  const abandon = useTimerStore((s) => s.abandon);
  const confirmAbandon = useTimerStore((s) => s.confirmAbandon);
  const setWorkDuration = useTimerStore((s) => s.setWorkDuration);
  const setShortBreakDuration = useTimerStore((s) => s.setShortBreakDuration);
  const setLongBreakDuration = useTimerStore((s) => s.setLongBreakDuration);
  const setRoundsBeforeLong = useTimerStore((s) => s.setRoundsBeforeLong);
  const setDailyGoal = useTimerStore((s) => s.setDailyGoal);
  const toggleAutoAdvance = useTimerStore((s) => s.toggleAutoAdvance);
  const toggleLastMinuteWarning = useTimerStore((s) => s.toggleLastMinuteWarning);

  /* ── Other stores ── */
  // 修复：先订阅稳定引用，再 useMemo 派生过滤结果。
  // 之前直接在 selector 里 filter() 每次返回新数组，导致 useSyncExternalStore
  // 认为 store 持续变化，触发无限重渲染（Maximum update depth exceeded）。
  const allTasks = useTasksStore((s) => s.tasks);
  const pendingTasks = useMemo(
    () => (Array.isArray(allTasks) ? allTasks.filter((t) => !t.completed) : []),
    [allTasks],
  );
  const addExp = useUserStore((s) => s.addExp);

  /* ── Local UI state ── */
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [showCelebration, setShowCelebration] = useState(false);
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const [particles, setParticles] = useState<CelebrationParticle[]>([]);
  const [seedReward, setSeedReward] = useState<{ id: string; name: string; icon: string } | null>(null);
  const [focusSanctum, setFocusSanctum] = useState(false);
  const [tipIndex] = useState(() => Math.floor(Math.random() * TIPS.length));

  /* ── Refs for stable callbacks ── */
  const selectedTaskIdRef = useRef(selectedTaskId);
  selectedTaskIdRef.current = selectedTaskId;
  const prevModeRef = useRef<TimerMode>(mode);
  const celebrationTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  /**
   * Capture the work sessionId while phase is still 'work'.
   * The tick function generates a new sessionId when transitioning to break,
   * so we must snapshot it BEFORE the mode change fires settleRewards.
   */
  const workSessionIdRef = useRef<string | null>(null);
  if (mode === 'work' && phase === 'running') {
    workSessionIdRef.current = useTimerStore.getState().sessionId;
  }

  // Cleanup celebration timers on unmount
  useEffect(() => {
    return () => {
      celebrationTimersRef.current.forEach(clearTimeout);
    };
  }, []);

  /* ── Derived values (computed during render, no setState) ── */
  const progress = getTimerProgress();
  const isRunning = phase === 'running';
  const isIdle = phase === 'idle';

  const modeColor = mode === 'work' ? '#7da882' : mode === 'shortBreak' ? '#8ab4cc' : '#a890b8';

  /* ── Reward settlement (集中奖励结算，幂等) ── */
  const settleRewards = useCallback((minutes: number, sessionId: string | null) => {
    // Currency reward via unified grant channel
    let actualPencilReward = 0;
    if (sessionId) {
      const result = useEconomyStore.getState().grantPencils(POMODORO_REWARD, {
        kind: 'pomodoro',
        refId: sessionId,
      });
      if (result.ok) {
        actualPencilReward = result.amount;
      }
    }

    addExp(20);

    // Task pomodoro tracking
    const taskId = selectedTaskIdRef.current;
    if (taskId) {
      useTasksStore.getState().addPomodoroToTask(taskId);
    }

    // Seed reward
    const seed = SEED_REWARDS[Math.floor(Math.random() * SEED_REWARDS.length)];
    useGardenStore.getState().addItem({ ...seed, count: 1 });
    setSeedReward(seed);

    // Celebration particles
    const newParticles: CelebrationParticle[] = Array.from({ length: 12 }, (_, i) => ({
      id: Date.now() + i,
      emoji: CELEBRATION_EMOJIS[i % CELEBRATION_EMOJIS.length],
      angle: (360 / 12) * i,
      distance: 80 + Math.random() * 60,
      delay: Math.random() * 0.3,
    }));
    setParticles(newParticles);
    setShowCelebration(true);

    // Canvas confetti burst
    pomodoroConfetti();
    playReward();

    const pencilText = actualPencilReward > 0
      ? `+${actualPencilReward} 时间铅笔 🖊️`
      : '（今日产出已达上限）';
    setRewardToast(`${pencilText}  +20 经验  +1 ${seed.icon} ${seed.name}`);

    // Clear previous timers
    celebrationTimersRef.current.forEach(clearTimeout);
    celebrationTimersRef.current = [
      setTimeout(() => setShowCelebration(false), 2000),
      setTimeout(() => setRewardToast(null), 4000),
      setTimeout(() => setParticles([]), 2500),
      setTimeout(() => setSeedReward(null), 5000),
    ];
  }, [addExp]);

  /* ── Detect mode transition for celebration ── */
  useEffect(() => {
    if (prevModeRef.current === 'work' && mode !== 'work') {
      // Work session just completed — use the sessionId captured BEFORE transition
      const workMin = useTimerStore.getState().workDuration / 60;
      const capturedSessionId = workSessionIdRef.current;
      settleRewards(workMin, capturedSessionId);
      // Clear the ref so it doesn't leak to next work session
      workSessionIdRef.current = null;

      // Browser notification
      if (Notification.permission === 'granted') {
        new Notification('🌼 时光种子开花了！', {
          body: `完成 ${Math.round(workMin)} 分钟专注，获得奖励！`,
          icon: '/icons/icon-192.png',
        });
      }
    }
    prevModeRef.current = mode;
  }, [mode, settleRewards]);

  /* ── Request notification permission on first interaction ── */
  useEffect(() => {
    const handler = () => {
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
      window.removeEventListener('click', handler);
    };
    window.addEventListener('click', handler, { once: true });
    return () => window.removeEventListener('click', handler);
  }, []);

  /* ── Last-minute warning sound ── */
  useEffect(() => {
    const handler = () => {
      if (useTimerStore.getState().soundEnabled) {
        try {
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = 880;
          gain.gain.value = 0.15;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
          osc.stop(ctx.currentTime + 0.5);
        } catch { /* ignore audio errors */ }
      }
    };
    window.addEventListener('timer-last-minute', handler);
    return () => window.removeEventListener('timer-last-minute', handler);
  }, []);

  /* ── Mode switch handler ── */
  const handleModeSwitch = useCallback((newMode: TimerMode) => {
    if (useTimerStore.getState().phase !== 'idle') return;
    const durations: Record<TimerMode, number> = {
      work: useTimerStore.getState().workDuration,
      shortBreak: useTimerStore.getState().shortBreakDuration,
      longBreak: useTimerStore.getState().longBreakDuration,
    };
    useTimerStore.setState({
      mode: newMode,
      timeLeft: durations[newMode],
      phase: 'idle',
    });
  }, []);

  /* ── Focus sanctum exit ── */
  const handleExitSanctum = useCallback(() => {
    setFocusSanctum(false);
  }, []);

  /* ── Linked task title ── */
  const linkedTaskTitle = useMemo(() => {
    if (!selectedTaskId) return '';
    const tasks = useTasksStore.getState().tasks;
    return tasks.find((t) => t.id === selectedTaskId)?.title ?? '';
  }, [selectedTaskId]);

  /* ── Today's pomodoro count for display ── */
  const todayCount = useMemo(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    const history = useTimerStore.getState().pomodoroHistory;
    return history[dateStr]?.count ?? 0;
  }, [completedPomodoros]); // re-compute when completedPomodoros changes

  return (
    <>
      {/* Focus Sanctum (full-screen overlay) */}
      <FocusSanctum
        active={focusSanctum}
        timeLeft={timeLeft}
        mode={mode}
        taskTitle={linkedTaskTitle}
        phase={phase}
        onExit={handleExitSanctum}
      />

      <div className="page-container animate-fadeInUp">
        {/* Page Header */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <h1 className="page-title">🍅 时光花房</h1>
          <p className="page-subtitle">深呼吸，给一颗时光种子浇水</p>
        </div>

        <div className="timer-layout">
          {/* ─── Main Timer Column ─── */}
          <div className="timer-main-col">
            {/* Mode Switcher */}
            <div className="timer-mode-switcher">
              {(['work', 'shortBreak', 'longBreak'] as const).map((m) => (
                <button
                  key={m}
                  className={`btn btn-sm ${mode === m ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleModeSwitch(m)}
                  disabled={!isIdle}
                  style={{ minWidth: 90 }}
                >
                  {MODE_EMOJI[m]} {MODE_LABELS[m]}
                </button>
              ))}
            </div>

            {/* Circular Timer Ring */}
            <TimerRing
              progress={progress}
              timeLeft={timeLeft}
              mode={mode}
              phase={phase}
              currentRound={currentRound}
              showCelebration={showCelebration}
              particles={particles}
            />

            {/* Garden Sound Bar — 背景音入口 */}
            <SoundBar />

            {/* Control Buttons */}
            <TimerControls
              phase={phase}
              pauseCount={pauseCount}
              onStart={start}
              onPause={pause}
              onResume={resume}
              onReset={reset}
              onAbandon={abandon}
              onConfirmAbandon={confirmAbandon}
            />

            {/* Focus Sanctum Toggle */}
            {isRunning && !focusSanctum && (
              <div style={{ textAlign: 'center', marginTop: '12px' }}>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setFocusSanctum(true)}
                  style={{ fontSize: '0.82rem', color: '#7a6c5c' }}
                >
                  🔮 进入专注结界
                </button>
              </div>
            )}

            {/* Reward Toast */}
            {rewardToast && (
              <div
                className="animate-fadeInUp timer-reward-toast"
              >
                🌼 你的时光种子开花了！{rewardToast}
              </div>
            )}

            {/* Seed Reward Prompt */}
            {seedReward && (
              <div className="animate-fadeInUp timer-seed-reward">
                <span style={{ fontSize: '1.5rem' }}>{seedReward.icon}</span>
                <span style={{ color: '#5a8a68', fontWeight: 600, fontSize: '0.9rem' }}>
                  获得 {seedReward.name}！去花园种下它吧 🌱
                </span>
                <a href="/garden" className="btn btn-primary btn-sm" style={{ textDecoration: 'none', whiteSpace: 'nowrap' }}>
                  去花园 →
                </a>
              </div>
            )}

            {/* Linked Task Selector */}
            <div className="card timer-task-card">
              <label className="timer-label">
                📋 关联任务（可选）
              </label>
              <select
                className="input"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                style={{ cursor: 'pointer' }}
              >
                <option value="">-- 选择要专注的任务 --</option>
                {pendingTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                    {task.estimatedPomodoros > 0
                      ? ` (🍅 ${task.pomodoros ?? 0}/${task.estimatedPomodoros})`
                      : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Today Stats */}
            <div className="grid-2" style={{ marginBottom: '20px' }}>
              <div className="stat-card" style={{ textAlign: 'center', padding: '16px' }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#7ba888' }}>
                  {Math.round(todayMinutes)}
                </div>
                <div style={{ color: '#7a6c5c', fontSize: '0.85rem' }}>今日专注（分钟）</div>
              </div>
              <div className="stat-card" style={{ textAlign: 'center', padding: '16px' }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#c08858' }}>
                  {todayCount}
                </div>
                <div style={{ color: '#7a6c5c', fontSize: '0.85rem' }}>今日完成番茄</div>
              </div>
            </div>

            {/* Stats links */}
            <div style={{ textAlign: 'center', marginBottom: '16px' }}>
              <a href="/usage" style={{ color: '#7ec8e3', fontSize: '0.85rem', marginRight: '16px' }}>
                📊 使用统计
              </a>
              <a href="/review" style={{ color: '#b8a9c9', fontSize: '0.85rem' }}>
                📝 复盘回顾
              </a>
            </div>
          </div>

          {/* ─── Settings Sidebar ─── */}
          <div className="timer-sidebar">
            {/* Duration Settings */}
            <div className="card timer-settings-card">
              <h3 className="timer-settings-title">⚙️ 时长设置</h3>

              <div className="timer-settings-group">
                <DurationSlider
                  label="🍅 专注时长"
                  valueMin={workDuration / 60}
                  min={15} max={60} step={5}
                  onChange={setWorkDuration}
                  disabled={!isIdle}
                />
                <DurationSlider
                  label="🍵 短休息"
                  valueMin={shortBreakDuration / 60}
                  min={3} max={15} step={1}
                  onChange={setShortBreakDuration}
                  disabled={!isIdle}
                />
                <DurationSlider
                  label="🌿 长休息"
                  valueMin={longBreakDuration / 60}
                  min={10} max={30} step={5}
                  onChange={setLongBreakDuration}
                  disabled={!isIdle}
                />
                <div>
                  <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    marginBottom: '8px',
                  }}>
                    <span style={{ color: '#4e4238', fontSize: '0.88rem', fontWeight: 500 }}>🔄 长休息间隔</span>
                    <span style={{ color: '#7ba888', fontWeight: 700, fontSize: '0.92rem' }}>{roundsBeforeLong} 轮</span>
                  </div>
                  <input
                    type="range" min={2} max={8} step={1}
                    value={roundsBeforeLong}
                    onChange={(e) => setRoundsBeforeLong(Number(e.target.value))}
                    disabled={!isIdle}
                    style={{ width: '100%', accentColor: '#7ba888' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a89888', fontSize: '0.72rem', marginTop: '2px' }}>
                    <span>2 轮</span><span>8 轮</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Goal + Streak */}
            <FocusGoalCard
              completedPomodoros={todayCount}
              dailyGoal={dailyGoal}
              streak={streak}
              onSetGoal={setDailyGoal}
            />

            {/* Settings toggles */}
            <div className="card timer-toggles-card">
              <h3 className="timer-settings-title">🔧 偏好设置</h3>
              <ToggleRow
                label="🌊 让时光自然流转"
                description="专注结束后自动进入下一阶段"
                checked={autoAdvance}
                onChange={toggleAutoAdvance}
              />
              <ToggleRow
                label="🔔 最后一分钟提醒"
                description="剩余 1 分钟时播放提示音"
                checked={lastMinuteWarning}
                onChange={toggleLastMinuteWarning}
              />
            </div>

            {/* Quick Tips */}
            <div className="card timer-tips-card">
              <div style={{ fontWeight: 600, color: '#4e4238', marginBottom: '8px', fontSize: '0.88rem' }}>
                💡 专注小贴士
              </div>
              <p style={{ color: '#7a6c5c', fontSize: '0.82rem', lineHeight: 1.6, margin: 0 }}>
                {TIPS[tipIndex]}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ── TimerView with Boundary wrapper ── */
export default function TimerView() {
  return (
    <TimerBoundary>
      <TimerViewInner />
    </TimerBoundary>
  );
}

/* ── Sub-components ── */

interface DurationSliderProps {
  label: string;
  valueMin: number;
  min: number;
  max: number;
  step: number;
  onChange: (minutes: number) => void;
  disabled: boolean;
}

function DurationSlider({ label, valueMin, min, max, step, onChange, disabled }: DurationSliderProps) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <span style={{ color: '#4e4238', fontSize: '0.88rem', fontWeight: 500 }}>{label}</span>
        <span style={{ color: '#7ba888', fontWeight: 700, fontSize: '0.92rem' }}>{valueMin} 分钟</span>
      </div>
      <input
        type="range" min={min} max={max} step={step}
        value={valueMin}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        style={{ width: '100%', accentColor: '#7ba888' }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a89888', fontSize: '0.72rem', marginTop: '2px' }}>
        <span>{min} 分钟</span><span>{max} 分钟</span>
      </div>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="toggle-row" onClick={onChange} style={{ cursor: 'pointer' }}>
      <div>
        <div style={{ color: '#4e4238', fontSize: '0.88rem', fontWeight: 500 }}>{label}</div>
        <div style={{ color: '#a89888', fontSize: '0.75rem' }}>{description}</div>
      </div>
      <div className={`toggle-switch ${checked ? 'toggle-on' : ''}`}>
        <div className="toggle-knob" />
      </div>
    </div>
  );
}
