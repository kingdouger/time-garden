import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';

/* ------------------------------------------------------------------ */
/*  M2 · 新手主线目标（3 步）                                            */
/*  ① 种下第一颗种子 → ② 完成第一个番茄钟 → ③ 完成第一次雕刻             */
/* ------------------------------------------------------------------ */

export type GoalId = 'plant' | 'pomodoro' | 'sculpture';

export interface GoalDef {
  id: GoalId;
  emoji: string;
  title: string;
  hint: string;
  route: string;
}

export const MAINLINE_GOALS: GoalDef[] = [
  {
    id: 'plant',
    emoji: '🌱',
    title: '种下第一颗种子',
    hint: '去花园选一块空地播种',
    route: '/garden',
  },
  {
    id: 'pomodoro',
    emoji: '🍅',
    title: '完成第一个番茄钟',
    hint: '开启 25 分钟专注，收获时间铅笔',
    route: '/timer',
  },
  {
    id: 'sculpture',
    emoji: '🗿',
    title: '完成第一次雕刻',
    hint: '用铅笔换刻刀，雕出第一件作品',
    route: '/carving',
  },
];

interface GoalsState {
  done: Record<GoalId, boolean>;
  /** 全部完成后用户手动收起 */
  dismissed: boolean;
  markDone: (id: GoalId) => void;
  dismissGuide: () => void;
}

/* ── 初始化时从既有数据推导进度（老用户不丢进度） ── */
const deriveInitialDone = (): Record<GoalId, boolean> => {
  let planted = false;
  let pomodoroDone = false;
  let sculptureDone = false;
  try {
    // 延迟 require 避免循环依赖风险（storage 读取是同步的）
    const gardenState = loadState<{ plots?: { plant?: unknown }[]; starterLit?: number }>('garden');
    planted =
      (gardenState?.plots?.some((p) => !!p.plant) ?? false) ||
      (gardenState?.starterLit ?? 0) > 0;

    const timerState = loadState<{ completedPomodoros?: number }>('timer');
    pomodoroDone = (timerState?.completedPomodoros ?? 0) > 0;

    const carvingState = loadState<{ sculptures?: unknown[] }>('carving');
    sculptureDone = (carvingState?.sculptures?.length ?? 0) > 0;
  } catch {
    /* ignore — 视为未完成 */
  }
  return { plant: planted, pomodoro: pomodoroDone, sculpture: sculptureDone };
};

const persisted = loadState<GoalsState>('goals');

export const useGoalsStore = create<GoalsState>()((set, get) => ({
  done: persisted?.done ?? deriveInitialDone(),
  dismissed: persisted?.dismissed ?? false,

  markDone: (id: GoalId) => {
    const { done } = get();
    if (done[id]) return;
    const next = { ...done, [id]: true };
    const newState = { ...get(), done: next };
    saveState('goals', newState);
    set({ done: next });
  },

  dismissGuide: () => {
    const newState = { ...get(), dismissed: true };
    saveState('goals', newState);
    set({ dismissed: true });
  },
}));

/** 已完成的目标数 */
export const selectGoalProgress = (s: GoalsState): number =>
  MAINLINE_GOALS.reduce((n, g) => n + (s.done[g.id] ? 1 : 0), 0);
