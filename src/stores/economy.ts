/**
 * economy.ts — 统一经济发放通道
 *
 * 核心职责：
 *   1. grantPencils(amount, source) — 所有发放的唯一入口
 *      内部做：每日上限 + 防重（taskId/sessionId 去重）+ 幂等
 *   2. recomputeBalance() — 从 transactions 重建 balance
 *   3. recharge 通道 — 独立记账，不计入 DAILY_EARN_CAP
 *   4. getTodayEarnedBreakdown() — 任务/番茄/充值分开统计
 *   5. 时钟回拨冻结 + 每日任务领取计数
 *
 * 诚实边界：纯前端 localStorage 无法真正阻止资深用户篡改。
 * 本方案防的是"误操作/顺手作弊"。未来接后端时：
 *   - grantPencils 的校验点应迁移到服务端
 *   - transactions 可加签名防篡改
 *   - taskId/sessionId 去重应由后端保证
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import { useCurrencyStore } from '@/stores/currency';
import { DAILY_EARN_CAP, DAILY_TASK_CLAIM_LIMIT, RECHARGE_PLANS } from '@/config/economy';

/* ── Types ── */
export type GrantSource =
  | { kind: 'task'; refId: string }
  | { kind: 'pomodoro'; refId: string }
  | { kind: 'recharge'; refId: string };

export interface RechargeRecord {
  planId: string;
  priceYuan: number;
  pencils: number;
  bonus: number;
  timestamp: string;
}

export type GrantResult =
  | { ok: true; amount: number }
  | { ok: false; reason: string };

interface EconomyState {
  /** 已领取奖励的任务 ID 集合 */
  claimedTaskIds: string[];
  /** 已结算的番茄钟 sessionId 集合 */
  completedSessionIds: string[];
  /** 今日已领取任务奖励的次数 */
  todayTaskClaims: number;
  /** 今日日期标记（用于跨天重置） */
  lastClaimDate: string;
  /** 时钟回拨冻结：此时间戳前不允许番茄奖励 */
  frozenUntil: string | null;
  /** 充值记录 */
  rechargeRecords: RechargeRecord[];
  /** 总充值金额（元） */
  totalRecharged: number;

  /* ── Actions ── */
  /** 统一发放入口。所有铅笔发放必须走此函数。 */
  grantPencils: (amount: number, source: GrantSource) => GrantResult;
  /** 从 transactions 重建 balance */
  recomputeBalance: () => number;
  /** 充值（模拟支付） */
  requestRecharge: (planId: string) => Promise<GrantResult>;
  /** 获取今日产出明细 */
  getTodayEarnedBreakdown: () => { tasks: number; pomodoros: number; recharge: number; total: number };
  /** 检查任务是否已领取 */
  isTaskClaimed: (taskId: string) => boolean;
  /** 今日任务领取次数 */
  getTodayTaskClaims: () => number;
  /** 检查是否被冻结（时钟回拨） */
  isFrozen: () => boolean;
  /** 设置冻结 */
  setFrozen: (until: string) => void;
  /** 跨天重置（每日计数归零） */
  resetDailyIfNeeded: () => void;
}

/* ── Helpers ── */
function getLocalDateStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isToday(dateStr: string): boolean {
  // Parse ISO timestamp → local date, then compare with today's local date.
  // Avoids UTC-vs-local mismatch in UTC+ timezones during early morning hours.
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === new Date().getFullYear() &&
    d.getMonth() === new Date().getMonth() &&
    d.getDate() === new Date().getDate()
  );
}

/* ── Validation ── */
function validatePersisted(raw: Record<string, unknown> | null): Partial<EconomyState> | null {
  if (!raw) return null;
  const r: Partial<EconomyState> = {};
  if (Array.isArray(raw.claimedTaskIds)) r.claimedTaskIds = raw.claimedTaskIds.filter((x): x is string => typeof x === 'string');
  if (Array.isArray(raw.completedSessionIds)) r.completedSessionIds = raw.completedSessionIds.filter((x): x is string => typeof x === 'string');
  if (typeof raw.todayTaskClaims === 'number') r.todayTaskClaims = Math.max(0, Math.round(raw.todayTaskClaims));
  if (typeof raw.lastClaimDate === 'string') r.lastClaimDate = raw.lastClaimDate;
  if (typeof raw.frozenUntil === 'string' || raw.frozenUntil === null) r.frozenUntil = raw.frozenUntil as string | null;
  if (Array.isArray(raw.rechargeRecords)) r.rechargeRecords = raw.rechargeRecords as RechargeRecord[];
  if (typeof raw.totalRecharged === 'number') r.totalRecharged = Math.max(0, raw.totalRecharged);
  return r;
}

/* ── Init ── */
const persisted = validatePersisted(loadState<Record<string, unknown>>('economy'));

/* ── Store ── */
export const useEconomyStore = create<EconomyState>()((set, get) => ({
  claimedTaskIds: persisted?.claimedTaskIds ?? [],
  completedSessionIds: persisted?.completedSessionIds ?? [],
  todayTaskClaims: persisted?.todayTaskClaims ?? 0,
  lastClaimDate: persisted?.lastClaimDate ?? '',
  frozenUntil: persisted?.frozenUntil ?? null,
  rechargeRecords: persisted?.rechargeRecords ?? [],
  totalRecharged: persisted?.totalRecharged ?? 0,

  grantPencils: (amount, source) => {
    if (amount <= 0) return { ok: false, reason: '金额必须大于 0' };

    // ── Recharge channel: bypass daily cap ──
    if (source.kind === 'recharge') {
      useCurrencyStore.getState().earnTimeCoins(amount, `recharge:${source.refId}`);
      return { ok: true, amount };
    }

    // ── Daily reset ──
    get().resetDailyIfNeeded();

    // ── Freeze check (pomodoro only) ──
    if (source.kind === 'pomodoro' && get().isFrozen()) {
      return { ok: false, reason: '检测到时钟异常，今日番茄奖励已冻结' };
    }

    // ── Dedup check ──
    const s = get();
    if (source.kind === 'task') {
      if (s.claimedTaskIds.includes(source.refId)) {
        return { ok: false, reason: '该任务奖励已领取' };
      }
      if (s.todayTaskClaims >= DAILY_TASK_CLAIM_LIMIT) {
        return { ok: false, reason: `今日任务领取已达上限（${DAILY_TASK_CLAIM_LIMIT} 个）` };
      }
    }
    if (source.kind === 'pomodoro') {
      if (s.completedSessionIds.includes(source.refId)) {
        return { ok: false, reason: '该番茄钟奖励已结算' };
      }
    }

    // ── Daily cap check (read latest state for multi-tab safety) ──
    const todayEarned = useCurrencyStore.getState().transactions
      .filter((t) => t.type === 'earn' && isToday(t.timestamp) && !t.reason.startsWith('recharge:') && !t.reason.startsWith('genesis:'))
      .reduce((sum, t) => sum + t.amount, 0);

    if (todayEarned + amount > DAILY_EARN_CAP) {
      const remaining = Math.max(0, DAILY_EARN_CAP - todayEarned);
      if (remaining <= 0) {
        return { ok: false, reason: `今日铅笔产出已达上限（${DAILY_EARN_CAP}）` };
      }
      // Partial grant: give what's remaining
      amount = remaining;
    }

    // ── Write: re-read latest state (multi-tab safety) then apply ──
    const latest = get();
    const reason = source.kind === 'task' ? `task:${source.refId}` : `pomodoro:${source.refId}`;
    useCurrencyStore.getState().earnTimeCoins(amount, reason);

    const updates: Partial<EconomyState> = {};
    if (source.kind === 'task') {
      updates.claimedTaskIds = [...latest.claimedTaskIds, source.refId];
      updates.todayTaskClaims = latest.todayTaskClaims + 1;
      updates.lastClaimDate = getLocalDateStr();
    }
    if (source.kind === 'pomodoro') {
      updates.completedSessionIds = [...latest.completedSessionIds, source.refId];
    }
    set(updates);

    return { ok: true, amount };
  },

  recomputeBalance: () => {
    const { transactions } = useCurrencyStore.getState();
    let balance = 0;
    for (const t of transactions) {
      if (t.type === 'earn') balance += t.amount;
      else if (t.type === 'spend') balance -= t.amount;
    }
    const current = useCurrencyStore.getState().balance;
    if (balance !== current) {
      // Audit: balance was tampered, correct it
      console.warn(`[economy] 账本校验：balance ${current} ≠ 账本 ${balance}，已纠正`);
      useCurrencyStore.setState({ balance });
    }
    return balance;
  },

  requestRecharge: async (planId) => {
    const plan = RECHARGE_PLANS.find((p) => p.id === planId);
    if (!plan) return { ok: false, reason: '无效的充值档位' };

    // Simulate payment delay (1~2s)
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1000));

    const totalPencils = plan.pencils + (plan.bonus ?? 0);
    const record: RechargeRecord = {
      planId: plan.id,
      priceYuan: plan.priceYuan,
      pencils: plan.pencils,
      bonus: plan.bonus ?? 0,
      timestamp: new Date().toISOString(),
    };

    // Grant via recharge channel (bypasses daily cap)
    useCurrencyStore.getState().earnTimeCoins(totalPencils, `recharge:${planId}-${Date.now()}`);

    set((s) => ({
      rechargeRecords: [record, ...s.rechargeRecords],
      totalRecharged: s.totalRecharged + plan.priceYuan,
    }));

    return { ok: true, amount: totalPencils };
  },

  getTodayEarnedBreakdown: () => {
    const txns = useCurrencyStore.getState().transactions;
    const today = txns.filter((t) => t.type === 'earn' && isToday(t.timestamp));

    let tasks = 0, pomodoros = 0, recharge = 0;
    for (const t of today) {
      if (t.reason.startsWith('task:')) tasks += t.amount;
      else if (t.reason.startsWith('pomodoro:')) pomodoros += t.amount;
      else if (t.reason.startsWith('recharge:')) recharge += t.amount;
    }
    return { tasks, pomodoros, recharge, total: tasks + pomodoros + recharge };
  },

  isTaskClaimed: (taskId) => {
    return get().claimedTaskIds.includes(taskId);
  },

  getTodayTaskClaims: () => {
    get().resetDailyIfNeeded();
    return get().todayTaskClaims;
  },

  isFrozen: () => {
    const f = get().frozenUntil;
    if (!f) return false;
    // If frozen period has passed, unfreeze
    if (new Date(f) < new Date()) {
      set({ frozenUntil: null });
      return false;
    }
    return true;
  },

  setFrozen: (until) => {
    set({ frozenUntil: until });
  },

  resetDailyIfNeeded: () => {
    const today = getLocalDateStr();
    if (get().lastClaimDate !== today) {
      set({
        todayTaskClaims: 0,
        lastClaimDate: today,
        completedSessionIds: [],  // sessionId 是时间戳唯一的，跨天不会重复，安全清理
      });
    }
  },
}));

/* ── Persistence ── */
useEconomyStore.subscribe((state) => {
  saveState('economy', {
    claimedTaskIds: state.claimedTaskIds,
    completedSessionIds: state.completedSessionIds,
    todayTaskClaims: state.todayTaskClaims,
    lastClaimDate: state.lastClaimDate,
    frozenUntil: state.frozenUntil,
    rechargeRecords: state.rechargeRecords,
    totalRecharged: state.totalRecharged,
  });
});

/* ── Startup: recompute balance from ledger ── */
if (typeof window !== 'undefined') {
  // Defer to next tick to avoid blocking
  setTimeout(() => {
    useEconomyStore.getState().recomputeBalance();
  }, 0);
}
