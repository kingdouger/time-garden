/**
 * 时光雕刻 Store — 雕刻工坊核心状态管理
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import type { Rarity } from '@/stores/shop';
import { useTasksStore } from '@/stores/tasks';
import type { Sculpture, SculptureType } from '@/data/sculptures';
import { rollRandomSculpture } from '@/data/sculptures';
import { getSculptureModel } from '@/data/sculptureModels';
import { analyzeTodayTasks, findSpecialSculpture } from '@/utils/carvingAnalyzer';
import { fetchAITheme } from '@/services/aiAnalyzer';

/* ── 数值常量 ── */
export const KNIFE_EXCHANGE_RATE = 20;   // 1 刻刀 = 20 铅笔
export const CARVE_COST_RANDOM = 10;     // 普通雕刻消耗 10 刻刀
export const CARVE_COST_SPECIAL = 20;    // 特殊雕刻消耗 20 刻刀
export const SPECIAL_DAILY_LIMIT = 3;    // 特殊雕刻每日上限
export const MARBLE_MAX_DURABILITY = 100; // 大理石耐久

/* ── State ── */
interface CarvingState {
  marbleDurability: number;
  knifeCount: number;
  sculptures: Sculpture[];
  carveCount: number;
  carvedToday: number;
  lastCarvedDate: string; // YYYY-MM-DD

  exchangeKnife: (times: number) => boolean;
  carve: (mode: 'random' | 'special') => Sculpture | null;
  /**
   * M7 · 单次结算：接收一个已预先摇出的雕塑（展示用），校验并扣除资源后
   * 原样放入背包，保证「所见即所得」，不再二次随机。
   */
  commitCarve: (mode: 'random' | 'special', pre: Sculpture) => Sculpture | null;
  removeSculpture: (id: string) => void;
  addSculpture: (s: Sculpture) => void;
  resetMarble: () => void;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function genId(): string {
  return `sc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const persisted = loadState<CarvingState>('carving');

export const useCarvingStore = create<CarvingState>((set, get) => ({
  marbleDurability: persisted?.marbleDurability ?? MARBLE_MAX_DURABILITY,
  knifeCount: persisted?.knifeCount ?? 0,
  sculptures: persisted?.sculptures ?? [],
  carveCount: persisted?.carveCount ?? 0,
  carvedToday: persisted?.lastCarvedDate === todayStr() ? (persisted?.carvedToday ?? 0) : 0,
  lastCarvedDate: persisted?.lastCarvedDate ?? todayStr(),

  /** 铅笔 → 刻刀（由 CarvingView 调用 currency store 扣铅笔后调用此方法加刻刀） */
  exchangeKnife: (times: number) => {
    if (times <= 0) return false;
    set((s) => ({ knifeCount: s.knifeCount + times }));
    return true;
  },

  /** 雕刻大理石 */
  carve: (mode: 'random' | 'special') => {
    const state = get();

    // 每日次数重置
    const today = todayStr();
    const carvedToday = state.lastCarvedDate === today ? state.carvedToday : 0;

    if (mode === 'special') {
      if (carvedToday >= SPECIAL_DAILY_LIMIT) return null;
      if (state.knifeCount < CARVE_COST_SPECIAL) return null;
    } else {
      if (state.knifeCount < CARVE_COST_RANDOM) return null;
    }

    if (state.marbleDurability <= 0) return null;

    let sculpture: Sculpture;
    const cost = mode === 'special' ? CARVE_COST_SPECIAL : CARVE_COST_RANDOM;

    if (mode === 'random') {
      const template = rollRandomSculpture();
      sculpture = {
        ...template,
        id: genId(),
        source: 'random',
        createdAt: Date.now(),
        model: getSculptureModel({ ...template, id: '', source: 'random', createdAt: 0 }),
      };
    } else {
      // 特殊雕刻：先尝试 AI，再 fallback 到本地规则
      const tasks = useTasksStore.getState().tasks;
      const completedToday = tasks.filter(
        (t) => t.completed && t.completedAt && t.completedAt.startsWith(today)
      );
      const analysis = analyzeTodayTasks(
        completedToday.map((t) => ({ title: t.title, description: t.description }))
      );

      // 预留 AI 接口（同步 fallback，因为 carve 是同步方法）
      // AI 结果在 CarvingView 层异步获取后传入
      const template = findSpecialSculpture(analysis);
      const specialSculpture: Sculpture = {
        ...template,
        id: genId(),
        source: 'special',
        themeTag: analysis.themeTag,
        createdAt: Date.now(),
      };
      specialSculpture.model = getSculptureModel(specialSculpture);
      sculpture = specialSculpture;
    }

    set((s) => ({
      knifeCount: s.knifeCount - cost,
      marbleDurability: Math.max(0, s.marbleDurability - 10),
      sculptures: [...s.sculptures, sculpture],
      carveCount: s.carveCount + 1,
      carvedToday: carvedToday + 1,
      lastCarvedDate: today,
    }));

    return sculpture;
  },

  /**
   * M7 · 单次结算（display → inventory → settle）
   * 与 carve 相同的校验与资源扣除，但直接授予传入的 pre 雕塑（换发新 id），
   * 避免"展示一个、到账另一个"的二次随机。
   */
  commitCarve: (mode: 'random' | 'special', pre: Sculpture) => {
    const state = get();

    const today = todayStr();
    const carvedToday = state.lastCarvedDate === today ? state.carvedToday : 0;
    const cost = mode === 'special' ? CARVE_COST_SPECIAL : CARVE_COST_RANDOM;

    if (mode === 'special' && carvedToday >= SPECIAL_DAILY_LIMIT) return null;
    if (state.knifeCount < cost) return null;
    if (state.marbleDurability <= 0) return null;

    // 原样授予（仅换发正式 id 与落库时间，保留 model/theme 等）
    const sculpture: Sculpture = {
      ...pre,
      id: genId(),
      createdAt: Date.now(),
      model: pre.model ?? getSculptureModel(pre),
    };

    set((s) => ({
      knifeCount: s.knifeCount - cost,
      marbleDurability: Math.max(0, s.marbleDurability - 10),
      sculptures: [...s.sculptures, sculpture],
      carveCount: s.carveCount + 1,
      carvedToday: carvedToday + 1,
      lastCarvedDate: today,
    }));

    return sculpture;
  },

  /** 特殊雕刻（异步 AI 版本）— CarvingView 使用此方法 */
  addSculpture: (s: Sculpture) => {
    set((state) => ({ sculptures: [...state.sculptures, s] }));
  },

  removeSculpture: (id: string) => {
    set((state) => ({ sculptures: state.sculptures.filter((s) => s.id !== id) }));
  },

  resetMarble: () => {
    set({ marbleDurability: MARBLE_MAX_DURABILITY });
  },
}));

/* ── 持久化 ── */
useCarvingStore.subscribe((state) => {
  saveState('carving', {
    marbleDurability: state.marbleDurability,
    knifeCount: state.knifeCount,
    sculptures: state.sculptures,
    carveCount: state.carveCount,
    carvedToday: state.carvedToday,
    lastCarvedDate: state.lastCarvedDate,
  });
});
