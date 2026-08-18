import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import { useAuthStore } from '@/stores/auth';

export interface Transaction {
  id: string;
  amount: number;
  type: 'earn' | 'spend';
  reason: string;
  timestamp: string;
}

export const BUILDING_PRICES: Record<string, number> = {
  cottage: 100,
  greenhouse: 200,
  windmill: 150,
  bridge: 180,
  pavilion: 250,
  well: 120,
  fence: 100,
  gate: 300,
};

export const PLOT_UNLOCK_PRICE = 20;

interface CurrencyState {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  transactions: Transaction[];

  earnTimeCoins: (amount: number, reason: string) => void;
  spendTimeCoins: (amount: number, reason: string) => boolean;
  canAfford: (amount: number) => boolean;
  getTodayEarned: () => number;
  forceSetBalance: (amount: number, reason: string) => void;
}

const isToday = (dateStr: string): boolean => {
  const today = new Date();
  const date = new Date(dateStr);
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
};

const persistedState = loadState<CurrencyState>('currency');

// If no persisted state, create a genesis transaction for the initial balance.
// This ensures recomputeBalance() can correctly rebuild from the ledger.
const INITIAL_BALANCE = 50;
const defaultTransactions: Transaction[] = [];
if (!persistedState) {
  defaultTransactions.push({
    id: 'genesis-initial',
    amount: INITIAL_BALANCE,
    type: 'earn',
    reason: 'genesis:initial-balance',
    timestamp: new Date().toISOString(),
  });
}

export const useCurrencyStore = create<CurrencyState>()((set, get) => ({
  balance: persistedState?.balance ?? INITIAL_BALANCE,
  totalEarned: persistedState?.totalEarned ?? 0,
  totalSpent: persistedState?.totalSpent ?? 0,
  transactions: persistedState?.transactions ?? defaultTransactions,

  earnTimeCoins: (amount: number, reason: string) => {
    if (amount <= 0) return;
    set((state) => {
      const transaction: Transaction = {
        id: `txn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        amount,
        type: 'earn',
        reason,
        timestamp: new Date().toISOString(),
      };
      const newState = {
        ...state,
        balance: state.balance + amount,
        totalEarned: state.totalEarned + amount,
        transactions: [transaction, ...state.transactions],
      };
      saveState('currency', newState);
      return newState;
    });
  },

  spendTimeCoins: (amount: number, reason: string) => {
    const state = get();
    if (amount <= 0 || state.balance < amount) return false;

    set((s) => {
      const transaction: Transaction = {
        id: `txn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        amount,
        type: 'spend',
        reason,
        timestamp: new Date().toISOString(),
      };
      const newState = {
        ...s,
        balance: s.balance - amount,
        totalSpent: s.totalSpent + amount,
        transactions: [transaction, ...s.transactions],
      };
      saveState('currency', newState);
      return newState;
    });
    return true;
  },

  canAfford: (amount: number) => {
    return get().balance >= amount;
  },

  getTodayEarned: () => {
    const { transactions } = get();
    return transactions
      .filter((t) => t.type === 'earn' && isToday(t.timestamp))
      .reduce((sum, t) => sum + t.amount, 0);
  },

  /**
   * 开发者专属：强制设置余额
   * 必须同时满足：① 开发环境 或 ② 当前角色为 developer
   * 普通账号调用一律无效
   */
  forceSetBalance: (amount: number, reason: string) => {
    const authState = useAuthStore.getState();
    if (!import.meta.env.DEV && authState.role !== 'developer') return;
    set((state) => {
      const transaction: Transaction = {
        id: `txn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        amount,
        type: 'earn',
        reason,
        timestamp: new Date().toISOString(),
      };
      const newState = {
        ...state,
        balance: amount,
        totalEarned: state.totalEarned + Math.max(0, amount - state.balance),
        transactions: [transaction, ...state.transactions],
      };
      saveState('currency', newState);
      return newState;
    });
  },
}));
