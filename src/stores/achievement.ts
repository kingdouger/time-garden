import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import { useTimerStore } from '@/stores/timer';
import { useCurrencyStore } from '@/stores/currency';
import { useGardenStore } from '@/stores/garden';
import { useTasksStore } from '@/stores/tasks';

// ─── Types ─────────────────────────────────────────────────────────────────────

export type AchievementCategory = 'beginner' | 'focus' | 'planting' | 'wealth';

export interface AchievementDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
  category: AchievementCategory;
  target: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface ComputedAchievement extends AchievementDef {
  current: number;
  progress: number;   // 0-1
  unlocked: boolean;
}

export interface CategoryMeta {
  key: AchievementCategory;
  label: string;
  icon: string;
  color: string;
  gradient: string;
}

// ─── Categories ────────────────────────────────────────────────────────────────

export const CATEGORIES: CategoryMeta[] = [
  { key: 'beginner', label: '新手线',  icon: '🌱', color: '#6dba7a', gradient: 'linear-gradient(135deg, #e8f5e0, #f0f9e8)' },
  { key: 'focus',    label: '专注线',  icon: '🍅', color: '#ef887a', gradient: 'linear-gradient(135deg, #fde8e4, #fff0ee)' },
  { key: 'planting', label: '种植线',  icon: '🌸', color: '#f5b942', gradient: 'linear-gradient(135deg, #fef9e8, #fff8dc)' },
  { key: 'wealth',   label: '财富线',  icon: '💰', color: '#b89af0', gradient: 'linear-gradient(135deg, #f0e8ff, #f5f0ff)' },
];

// ─── Definitions ───────────────────────────────────────────────────────────────

export const ACHIEVEMENTS: AchievementDef[] = [
  // ── 新手线 ──
  { id: 'b1', icon: '🌱', name: '初出茅庐', desc: '注册成为花园主人',     category: 'beginner', target: 1,  rarity: 'common' },
  { id: 'b2', icon: '🍅', name: '初次专注', desc: '完成第1个番茄钟',     category: 'beginner', target: 1,  rarity: 'common' },
  { id: 'b3', icon: '🌿', name: '园丁学徒', desc: '种下第一颗种子',     category: 'beginner', target: 1,  rarity: 'common' },
  { id: 'b4', icon: '🏡', name: '安家落户', desc: '解锁第一个新地块',   category: 'beginner', target: 1,  rarity: 'common' },

  // ── 专注线 ──
  { id: 'f1', icon: '🍅', name: '专注达人', desc: '累计完成10个番茄钟',  category: 'focus', target: 10,  rarity: 'common' },
  { id: 'f2', icon: '🔥', name: '烈焰专注', desc: '累计完成50个番茄钟',  category: 'focus', target: 50,  rarity: 'rare' },
  { id: 'f3', icon: '⭐', name: '坚持不懈', desc: '累计完成100个番茄钟', category: 'focus', target: 100, rarity: 'epic' },
  { id: 'f4', icon: '💎', name: '专注大师', desc: '累计完成500个番茄钟', category: 'focus', target: 500, rarity: 'legendary' },

  // ── 种植线 ──
  { id: 'p1', icon: '🌸', name: '花团锦簇', desc: '收获5株盛开的花朵',   category: 'planting', target: 5,  rarity: 'rare' },
  { id: 'p2', icon: '🌺', name: '植物学家', desc: '同时种植3种不同植物', category: 'planting', target: 3,  rarity: 'rare' },
  { id: 'p3', icon: '🌳', name: '森林之王', desc: '解锁全部花园地块',   category: 'planting', target: 36, rarity: 'epic' },
  { id: 'p4', icon: '🏆', name: '花园大师', desc: '收获50朵盛开的花',   category: 'planting', target: 50, rarity: 'legendary' },

  // ── 财富线 ──
  { id: 'w1', icon: '💰', name: '小富翁',   desc: '累计获得500时间铅笔',   category: 'wealth', target: 500,   rarity: 'common' },
  { id: 'w2', icon: '💎', name: '大富翁',   desc: '累计获得2000时间铅笔',  category: 'wealth', target: 2000,  rarity: 'rare' },
  { id: 'w3', icon: '👑', name: '时间铅笔大亨', desc: '累计获得10000时间铅笔', category: 'wealth', target: 10000, rarity: 'epic' },
  { id: 'w4', icon: '🛒', name: '购物达人', desc: '累计花费500时间铅笔',  category: 'wealth', target: 500,   rarity: 'rare' },
];

// ─── Progress computation ──────────────────────────────────────────────────────

function computeCurrent(id: string): number {
  const completedPomodoros = useTimerStore.getState().completedPomodoros;
  const totalEarned        = useCurrencyStore.getState().totalEarned;
  const totalSpent         = useCurrencyStore.getState().totalSpent;
  const plots              = useGardenStore.getState().plots;
  const tasks              = useTasksStore.getState().tasks;

  switch (id) {
    // Beginner
    case 'b1': return 1;                                                    // always unlocked
    case 'b2': return Math.min(completedPomodoros, 1);
    case 'b3': return Math.min(plots.filter(p => p.plant).length, 1);
    case 'b4': return Math.min(Math.max(plots.filter(p => p.unlocked).length - 9, 0), 1);

    // Focus
    case 'f1': return completedPomodoros;
    case 'f2': return completedPomodoros;
    case 'f3': return completedPomodoros;
    case 'f4': return completedPomodoros;

    // Planting
    case 'p1': return plots.filter(p => !p.plant && p.unlocked).length;     // harvested count
    case 'p2': {
      const types = new Set(plots.filter(p => p.plant).map(p => p.plant!.type));
      return Math.min(types.size, 3);
    }
    case 'p3': return plots.filter(p => p.unlocked).length;
    case 'p4': return plots.filter(p => !p.plant && p.unlocked).length;     // harvested count

    // Wealth
    case 'w1': return totalEarned;
    case 'w2': return totalEarned;
    case 'w3': return totalEarned;
    case 'w4': return totalSpent;

    default: return 0;
  }
}

// ─── Store ─────────────────────────────────────────────────────────────────────

interface AchievementState {
  unlockedIds: string[];
  toasts: Array<{ id: string; icon: string; name: string }>;

  checkUnlocks: () => void;
  dismissToast: (id: string) => void;
}

interface PersistedShape {
  unlockedIds: string[];
}

const persisted = loadState<PersistedShape>('achievements');

export const useAchievementStore = create<AchievementState>()((set, get) => ({
  unlockedIds: persisted?.unlockedIds ?? [],
  toasts: [],

  checkUnlocks: () => {
    const state = get();
    const data = ACHIEVEMENTS.map(def => {
      const current = computeCurrent(def.id);
      return { ...def, current, progress: Math.min(current / def.target, 1), unlocked: current >= def.target };
    });
    const newlyUnlocked = data.filter(a => a.unlocked && !state.unlockedIds.includes(a.id));
    if (newlyUnlocked.length === 0) return;

    const newIds = [...state.unlockedIds, ...newlyUnlocked.map(a => a.id)];
    saveState('achievements', { unlockedIds: newIds });
    set({
      unlockedIds: newIds,
      toasts: [...state.toasts, ...newlyUnlocked.map(a => ({ id: a.id, icon: a.icon, name: a.name }))],
    });
  },

  dismissToast: (id: string) => {
    set({ toasts: get().toasts.filter(t => t.id !== id) });
  },
}));
