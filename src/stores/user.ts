import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';

interface UserState {
  name: string;
  avatar: string;
  level: number;
  exp: number;
  joinDate: string;
  bio: string;

  addExp: (amount: number) => void;
  updateProfile: (patch: Partial<Pick<UserState, 'name' | 'avatar' | 'bio'>>) => void;
}

const persistedState = loadState<UserState>('user');

export const useUserStore = create<UserState>()((set, get) => ({
  name: persistedState?.name ?? '花园主人',
  avatar: persistedState?.avatar ?? '🌱',
  level: persistedState?.level ?? 1,
  exp: persistedState?.exp ?? 0,
  joinDate: persistedState?.joinDate ?? new Date().toISOString(),
  bio: persistedState?.bio ?? '欢迎来到我的时间花园！',

  addExp: (amount: number) => {
    if (amount <= 0) return;
    set((state) => {
      let newExp = state.exp + amount;
      let newLevel = state.level;
      let expToNext = (newLevel + 1) * 100;

      while (newExp >= expToNext) {
        newExp -= expToNext;
        newLevel++;
        expToNext = (newLevel + 1) * 100;
      }

      const newState = {
        ...state,
        exp: newExp,
        level: newLevel,
      };
      saveState('user', newState);
      return newState;
    });
  },

  updateProfile: (patch) => {
    set((state) => {
      const newState = { ...state, ...patch };
      saveState('user', newState);
      return newState;
    });
  },
}));

// Computed-like selector
export const getExpToNext = (): number => {
  const { level } = useUserStore.getState();
  return (level + 1) * 100;
};
