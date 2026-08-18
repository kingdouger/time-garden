/**
 * 牧场持久化 Store
 * 与花园架构一致：zustand + localStorage
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';

export type AnimalType = 'cow' | 'sheep';
export type AnimalSex = 'male' | 'female';
export type GrowthStage = 'baby' | 'teen' | 'adult';
export type AnimalState = 'idle' | 'walk' | 'eat' | 'sleep' | 'mating' | 'giving-birth' | 'full';

export interface PastureAnimal {
  id: number;
  type: AnimalType;
  sex: AnimalSex;
  x: number;
  y: number;
  direction: 1 | -1;
  state: AnimalState;
  stateTimer: number;
  growthStage: GrowthStage;
  hayEatenCount: number; // 吃干草次数（每5次成长，10次性成熟）
  mateId?: number | null; // 交配对象ID
  birthProgress?: number; // 产仔进度 0-100
  loveTimer?: number; // 性欲倒计时
}

export interface PastureHayBale {
  id: number;
  x: number;
  y: number;
  size: number; // 1堆=1单位
  placedAt: number;
  countdownMs?: number; // 剩余倒计时（毫秒）
  isStorage?: boolean; // 是否为仓库干草堆
}

export interface PastureState {
  animals: PastureAnimal[];
  hayBales: PastureHayBale[];
  farmerX: number;
  farmerY: number;
  farmerWorking: boolean;
  lastRefillAt: number; // 上次补充时间戳

  save: () => void;
  load: () => PastureState | null;
  clear: () => void;
}

const STORAGE_KEY = 'pasture';

const createInitialState = (): Omit<PastureState, 'save' | 'load' | 'clear'> => ({
  animals: [],
  hayBales: [{ id: 0, x: 80, y: 80, size: 10, placedAt: Date.now(), isStorage: true }],
  farmerX: 100,
  farmerY: 100,
  farmerWorking: false,
  lastRefillAt: Date.now(),
});

const persisted = loadState<Omit<PastureState, 'save' | 'load' | 'clear'>>(STORAGE_KEY);

export const usePastureStore = create<PastureState>((set, get) => ({
  ...createInitialState(),
  ...(persisted || {}),

  save: () => {
    const state = get();
    saveState(STORAGE_KEY, {
      animals: state.animals,
      hayBales: state.hayBales,
      farmerX: state.farmerX,
      farmerY: state.farmerY,
      farmerWorking: state.farmerWorking,
      lastRefillAt: state.lastRefillAt,
    });
  },

  load: () => {
    const data = loadState<Omit<PastureState, 'save' | 'load' | 'clear'>>(STORAGE_KEY);
    if (data) {
      set(data as PastureState);
      return data as unknown as PastureState;
    }
    return null;
  },

  clear: () => {
    const initial = createInitialState();
    set(initial);
    saveState(STORAGE_KEY, initial);
  },
}));
