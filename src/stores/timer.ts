/**
 * 番茄钟 Store — 显式状态机 + 时间戳驱动 + 数据校验
 *
 * 状态机：
 *   IDLE ──start──▶ RUNNING ──pause(1st)──▶ PAUSED ──resume──▶ RUNNING
 *   RUNNING/PAUSED ──reset──▶ IDLE
 *   RUNNING ──timeUp──▶ COMPLETED ──autoAdvance──▶ IDLE | RUNNING(next)
 *   RUNNING/PAUSED ──abandon──▶ ABANDONED ──confirm──▶ IDLE
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import { CLOCK_ROLLBACK_THRESHOLD_MS, BACKGROUND_THRESHOLD_MS } from '@/config/economy';
import { useEconomyStore } from '@/stores/economy';

/* ── Types ── */
export type TimerMode = 'work' | 'shortBreak' | 'longBreak';
export type TimerPhase = 'idle' | 'running' | 'paused' | 'completed' | 'abandoned';

export interface PomodoroDayRecord {
  count: number;
  firstCompletedAt?: string;
}

/** 每次完成的唯一记录，用于幂等发奖 */
export interface PomodoroSessionRecord {
  sessionId: string;
  mode: TimerMode;
  duration: number;       // seconds
  completedAt: string;    // ISO
}

/* ── Helpers ── */
export function getLocalDateStr(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function genSessionId(): string {
  return `pom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/* ── Validation ── */
function safeInt(v: unknown, fallback: number, lo: number, hi: number): number {
  const n = typeof v === 'number' && !Number.isNaN(v) ? Math.round(v) : fallback;
  return Math.min(hi, Math.max(lo, n));
}

function safeRecord(v: unknown): Record<string, PomodoroDayRecord> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out: Record<string, PomodoroDayRecord> = {};
  for (const [key, val] of Object.entries(v as Record<string, unknown>)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key) && val && typeof val === 'object') {
      const r = val as Record<string, unknown>;
      const count = typeof r.count === 'number' && !Number.isNaN(r.count) && r.count >= 0
        ? Math.round(r.count) : 0;
      out[key] = {
        count,
        firstCompletedAt: typeof r.firstCompletedAt === 'string' ? r.firstCompletedAt : undefined,
      };
    }
  }
  return out;
}

function validatePersisted(raw: Record<string, unknown> | null): Partial<TimerState> | null {
  if (!raw) return null;
  return {
    completedPomodoros: safeInt(raw.completedPomodoros, 0, 0, 99999),
    todayMinutes: safeInt(raw.todayMinutes, 0, 0, 99999),
    totalSeconds: safeInt(raw.totalSeconds, 0, 0, 99999999),
    pomodoroHistory: safeRecord(raw.pomodoroHistory),
    dailyGoal: safeInt(raw.dailyGoal, 4, 1, 20),
    streak: safeInt(raw.streak, 0, 0, 9999),
    lastActiveDate: typeof raw.lastActiveDate === 'string' ? raw.lastActiveDate as string : '',
    autoAdvance: typeof raw.autoAdvance === 'boolean' ? raw.autoAdvance : true,
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : false,
    lastMinuteWarning: typeof raw.lastMinuteWarning === 'boolean' ? raw.lastMinuteWarning : true,
  };
}

/* ── Defaults ── */
const DEFAULTS = {
  workDuration: 25 * 60,
  shortBreakDuration: 5 * 60,
  longBreakDuration: 15 * 60,
  roundsBeforeLong: 4,
  dailyGoal: 4,
};

function getDurationForMode(s: TimerState, mode: TimerMode): number {
  if (mode === 'work') return s.workDuration;
  if (mode === 'shortBreak') return s.shortBreakDuration;
  return s.longBreakDuration;
}

/* ── State interface ── */
interface TimerState {
  // Configuration
  mode: TimerMode;
  workDuration: number;
  shortBreakDuration: number;
  longBreakDuration: number;
  roundsBeforeLong: number;
  dailyGoal: number;

  // Runtime
  currentRound: number;
  timeLeft: number;
  phase: TimerPhase;
  endAt: number | null;           // timestamp when timer will hit 0
  pauseCountThisSession: number;  // resets each IDLE→RUNNING
  sessionId: string | null;       // current session ID for idempotent rewards

  // Accumulated stats (persisted)
  completedPomodoros: number;
  todayMinutes: number;
  totalSeconds: number;
  pomodoroHistory: Record<string, PomodoroDayRecord>;
  streak: number;
  lastActiveDate: string;

  // Settings (persisted)
  autoAdvance: boolean;
  soundEnabled: boolean;
  lastMinuteWarning: boolean;

  // Actions — state machine transitions
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  abandon: () => void;
  confirmAbandon: () => void;
  tick: () => void;

  // Setters
  setWorkDuration: (min: number) => void;
  setShortBreakDuration: (min: number) => void;
  setLongBreakDuration: (min: number) => void;
  setRoundsBeforeLong: (n: number) => void;
  setDailyGoal: (n: number) => void;
  toggleAutoAdvance: () => void;
  toggleSound: () => void;
  toggleLastMinuteWarning: () => void;
}

/* ── Interval management ── */
let timerInterval: ReturnType<typeof setInterval> | null = null;
let tickReentryGuard = false;
/** 上次 tick 的系统时间戳，用于时钟回拨检测 */
let lastTickTime = Date.now();

function clearTimerInterval() {
  if (timerInterval !== null) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function startTimerInterval() {
  clearTimerInterval();
  timerInterval = setInterval(() => {
    useTimerStore.getState().tick();
  }, 1000);
}

/* ── Streak calculation ── */
function computeStreak(history: Record<string, PomodoroDayRecord>, lastActiveDate: string): number {
  let streak = 0;
  const d = new Date();
  // Check if today has pomodoros; if not, start from yesterday
  const todayStr = getLocalDateStr(d);
  if (lastActiveDate && lastActiveDate !== todayStr) {
    // Check if yesterday was the last active date
    const yesterday = new Date(d);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = getLocalDateStr(yesterday);
    if (lastActiveDate !== yesterdayStr) {
      // Streak is broken
      return 0;
    }
  }

  // Count backwards from lastActiveDate
  const checkDate = new Date(lastActiveDate || todayStr);
  for (let i = 0; i < 365; i++) {
    const dateStr = getLocalDateStr(checkDate);
    const record = history[dateStr];
    if (record && record.count > 0) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

/* ── Store creation ── */
const persisted = validatePersisted(loadState<Record<string, unknown>>('timer'));

export const useTimerStore = create<TimerState>()((set, get) => ({
  // Config
  mode: 'work',
  workDuration: DEFAULTS.workDuration,
  shortBreakDuration: DEFAULTS.shortBreakDuration,
  longBreakDuration: DEFAULTS.longBreakDuration,
  roundsBeforeLong: DEFAULTS.roundsBeforeLong,
  dailyGoal: persisted?.dailyGoal ?? DEFAULTS.dailyGoal,

  // Runtime
  currentRound: 1,
  timeLeft: DEFAULTS.workDuration,
  phase: 'idle' as TimerPhase,
  endAt: null,
  pauseCountThisSession: 0,
  sessionId: null,

  // Stats
  completedPomodoros: persisted?.completedPomodoros ?? 0,
  todayMinutes: persisted?.todayMinutes ?? 0,
  totalSeconds: persisted?.totalSeconds ?? 0,
  pomodoroHistory: persisted?.pomodoroHistory ?? {},
  streak: persisted?.streak ?? 0,
  lastActiveDate: persisted?.lastActiveDate ?? '',

  // Settings
  autoAdvance: persisted?.autoAdvance ?? true,
  soundEnabled: persisted?.soundEnabled ?? false,
  lastMinuteWarning: persisted?.lastMinuteWarning ?? true,

  /* ── State Machine Transitions ── */

  // IDLE → RUNNING
  start: () => {
    const s = get();
    if (s.phase !== 'idle') return;
    if (s.timeLeft <= 0) {
      // Reset time if needed
      const duration = getDurationForMode(s, s.mode);
      set({ timeLeft: duration });
    }
    const duration = getDurationForMode(s, s.mode);
    const sessionId = genSessionId();
    const now = Date.now();
    set({
      phase: 'running',
      endAt: now + s.timeLeft * 1000,
      pauseCountThisSession: 0,
      sessionId,
    });
    lastTickTime = Date.now();
    startTimerInterval();
  },

  // RUNNING → PAUSED (max 1 per session — "时光回溯"豁免)
  pause: () => {
    const s = get();
    if (s.phase !== 'running') return;
    clearTimerInterval();
    // Calculate accurate remaining time from timestamp
    const remaining = s.endAt ? Math.max(0, Math.round((s.endAt - Date.now()) / 1000)) : s.timeLeft;
    set({
      phase: 'paused',
      endAt: null,
      timeLeft: remaining,
      pauseCountThisSession: s.pauseCountThisSession + 1,
    });
  },

  // PAUSED → RUNNING
  resume: () => {
    const s = get();
    if (s.phase !== 'paused') return;
    if (s.timeLeft <= 0) return;
    const now = Date.now();
    set({
      phase: 'running',
      endAt: now + s.timeLeft * 1000,
    });
    lastTickTime = Date.now();
    startTimerInterval();
  },

  // RUNNING/PAUSED → IDLE
  reset: () => {
    clearTimerInterval();
    const s = get();
    const duration = getDurationForMode(s, s.mode);
    set({
      phase: 'idle',
      timeLeft: duration,
      endAt: null,
      pauseCountThisSession: 0,
      sessionId: null,
    });
  },

  // RUNNING/PAUSED → ABANDONED (作废无奖励)
  abandon: () => {
    clearTimerInterval();
    set({
      phase: 'abandoned',
      endAt: null,
      sessionId: null,
    });
  },

  // ABANDONED → IDLE
  confirmAbandon: () => {
    const s = get();
    if (s.phase !== 'abandoned') return;
    const duration = getDurationForMode(s, s.mode);
    set({
      phase: 'idle',
      timeLeft: duration,
      pauseCountThisSession: 0,
    });
  },

  // ── Core tick — called every second ──
  tick: () => {
    // Re-entrancy guard
    if (tickReentryGuard) return;
    tickReentryGuard = true;

    try {
      const s = get();
      if (s.phase !== 'running' || !s.endAt) return;

      const now = Date.now();

      // ── Clock rollback detection ──
      if (now < lastTickTime - CLOCK_ROLLBACK_THRESHOLD_MS) {
        // System clock was rolled back — freeze today's pomodoro rewards
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        useEconomyStore.getState().setFrozen(tomorrow.toISOString());
        console.warn('[timer] 检测到时钟回拨，已冻结今日番茄奖励');
      }
      lastTickTime = now;

      const remaining = Math.max(0, Math.round((s.endAt - now) / 1000));

      if (remaining > 0) {
        // Last minute warning
        if (s.lastMinuteWarning && remaining === 60) {
          window.dispatchEvent(new CustomEvent('timer-last-minute'));
        }
        set({ timeLeft: remaining });
        return;
      }

      // ── Time's up! ──
      clearTimerInterval();

      if (s.mode === 'work') {
        // ── Work session completed ──
        const workMinutes = s.workDuration / 60;
        const newCompletedPomodoros = s.completedPomodoros + 1;
        const newTodayMinutes = s.todayMinutes + workMinutes;
        const newTotalSeconds = s.totalSeconds + s.workDuration;
        const newCurrentRound = s.currentRound + 1;

        // Update history
        const today = getLocalDateStr();
        const prevHistory = s.pomodoroHistory;
        const todayRecord = prevHistory[today] ?? { count: 0 };
        const updatedHistory = {
          ...prevHistory,
          [today]: {
            count: todayRecord.count + 1,
            firstCompletedAt: todayRecord.firstCompletedAt ?? new Date().toISOString(),
          },
        };

        // Update streak
        const newStreak = computeStreak(updatedHistory, today);

        // Dispatch completion event (exactly once, guarded by reentry guard)
        window.dispatchEvent(
          new CustomEvent('pomodoro-complete', {
            detail: {
              minutes: workMinutes,
              sessionId: s.sessionId,
            },
          })
        );

        // Determine next phase
        const isLongBreak = newCurrentRound % s.roundsBeforeLong === 0;
        const nextMode: TimerMode = isLongBreak ? 'longBreak' : 'shortBreak';
        const nextDuration = getDurationForMode(
          { ...s, workDuration: s.workDuration, shortBreakDuration: s.shortBreakDuration, longBreakDuration: s.longBreakDuration } as TimerState,
          nextMode
        );

        if (s.autoAdvance) {
          // Auto-advance: go directly to RUNNING for next phase
          const now2 = Date.now();
          set({
            timeLeft: nextDuration,
            mode: nextMode,
            phase: 'running',
            endAt: now2 + nextDuration * 1000,
            completedPomodoros: newCompletedPomodoros,
            todayMinutes: newTodayMinutes,
            totalSeconds: newTotalSeconds,
            currentRound: newCurrentRound,
            pomodoroHistory: updatedHistory,
            streak: newStreak,
            lastActiveDate: today,
            pauseCountThisSession: 0,
            sessionId: genSessionId(),
          });
          startTimerInterval();
        } else {
          // No auto-advance: go to IDLE
          set({
            timeLeft: nextDuration,
            mode: nextMode,
            phase: 'idle',
            endAt: null,
            completedPomodoros: newCompletedPomodoros,
            todayMinutes: newTodayMinutes,
            totalSeconds: newTotalSeconds,
            currentRound: newCurrentRound,
            pomodoroHistory: updatedHistory,
            streak: newStreak,
            lastActiveDate: today,
            pauseCountThisSession: 0,
            sessionId: null,
          });
        }
      } else {
        // ── Break completed → back to work ──
        const workDuration = s.workDuration;

        if (s.autoAdvance) {
          const now2 = Date.now();
          set({
            timeLeft: workDuration,
            mode: 'work',
            phase: 'running',
            endAt: now2 + workDuration * 1000,
            pauseCountThisSession: 0,
            sessionId: genSessionId(),
          });
          startTimerInterval();
        } else {
          set({
            timeLeft: workDuration,
            mode: 'work',
            phase: 'idle',
            endAt: null,
            pauseCountThisSession: 0,
            sessionId: null,
          });
        }
      }
    } finally {
      tickReentryGuard = false;
    }
  },

  /* ── Setters ── */

  setWorkDuration: (min: number) => {
    const duration = safeInt(min, 25, 15, 60) * 60;
    set({ workDuration: duration });
    const s = get();
    if (s.mode === 'work' && s.phase === 'idle') {
      set({ timeLeft: duration });
    }
  },

  setShortBreakDuration: (min: number) => {
    const duration = safeInt(min, 5, 3, 15) * 60;
    set({ shortBreakDuration: duration });
    const s = get();
    if (s.mode === 'shortBreak' && s.phase === 'idle') {
      set({ timeLeft: duration });
    }
  },

  setLongBreakDuration: (min: number) => {
    const duration = safeInt(min, 15, 10, 30) * 60;
    set({ longBreakDuration: duration });
    const s = get();
    if (s.mode === 'longBreak' && s.phase === 'idle') {
      set({ timeLeft: duration });
    }
  },

  setRoundsBeforeLong: (n: number) => {
    set({ roundsBeforeLong: safeInt(n, 4, 2, 8) });
  },

  setDailyGoal: (n: number) => {
    set({ dailyGoal: safeInt(n, 4, 1, 20) });
  },

  toggleAutoAdvance: () => {
    set((s) => ({ autoAdvance: !s.autoAdvance }));
  },

  toggleSound: () => {
    set((s) => ({ soundEnabled: !s.soundEnabled }));
  },

  toggleLastMinuteWarning: () => {
    set((s) => ({ lastMinuteWarning: !s.lastMinuteWarning }));
  },
}));

/* ── Persistence ── */
useTimerStore.subscribe((state) => {
  saveState('timer', {
    completedPomodoros: state.completedPomodoros,
    todayMinutes: state.todayMinutes,
    totalSeconds: state.totalSeconds,
    pomodoroHistory: state.pomodoroHistory,
    dailyGoal: state.dailyGoal,
    streak: state.streak,
    lastActiveDate: state.lastActiveDate,
    autoAdvance: state.autoAdvance,
    soundEnabled: state.soundEnabled,
    lastMinuteWarning: state.lastMinuteWarning,
  });
});

/* ── Visibility change recovery + background threshold ── */
let backgroundedAt: number | null = null;

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      // Record when we went to background
      const s = useTimerStore.getState();
      if (s.phase === 'running' && s.mode === 'work') {
        backgroundedAt = Date.now();
      }
    } else if (document.visibilityState === 'visible') {
      const s = useTimerStore.getState();

      // ── Background threshold check ──
      if (backgroundedAt !== null && s.phase === 'running' && s.mode === 'work') {
        const elapsed = Date.now() - backgroundedAt;
        backgroundedAt = null;

        if (elapsed > BACKGROUND_THRESHOLD_MS) {
          // Background too long — abandon current pomodoro (no rewards)
          console.warn(`[timer] 切后台 ${Math.round(elapsed / 60000)} 分钟，当前番茄作废`);
          useTimerStore.getState().abandon();
          return;
        }
      }
      backgroundedAt = null;

      if (s.phase === 'running' && s.endAt) {
        // Recalculate remaining time from timestamp
        const remaining = Math.max(0, Math.round((s.endAt - Date.now()) / 1000));
        if (remaining <= 0) {
          // Timer should have completed while away — trigger tick
          useTimerStore.getState().tick();
        } else {
          useTimerStore.setState({ timeLeft: remaining });
        }
      }
    }
  });
}

/* ── Selectors / helpers ── */

export const getTimerTotalTime = (): number => {
  const s = useTimerStore.getState();
  return getDurationForMode(s, s.mode);
};

export const getTimerProgress = (): number => {
  const s = useTimerStore.getState();
  const total = getTimerTotalTime();
  if (total === 0) return 0;
  return 1 - s.timeLeft / total;
};

export const getTimerDisplayTime = (): string => {
  const { timeLeft } = useTimerStore.getState();
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

/** 获取指定日期的番茄钟完成数 */
export function getDailyPomodoroCount(dateStr: string): number {
  const history = useTimerStore.getState().pomodoroHistory;
  return history[dateStr]?.count ?? 0;
}

/** 获取指定日期首个番茄钟完成时间 */
export function getFirstPomodoroTime(dateStr: string): string | null {
  const history = useTimerStore.getState().pomodoroHistory;
  return history[dateStr]?.firstCompletedAt ?? null;
}

/** 获取最近 N 天的番茄钟数据 */
export function getRecentDays(n: number): { date: string; count: number }[] {
  const result: { date: string; count: number }[] = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const dateStr = getLocalDateStr(d);
    result.push({ date: dateStr, count: getDailyPomodoroCount(dateStr) });
    d.setDate(d.getDate() - 1);
  }
  return result;
}
