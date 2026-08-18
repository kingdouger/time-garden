/**
 * economy.ts — 时间花园经济系统数值配置（集中管理）
 *
 * 所有经济数值集中在此文件，改一处即全局生效。
 * 未来接后端时，这些常量应迁移到服务端配置。
 */

/* ── 任务难度 ── */
export type Difficulty = 'easy' | 'normal' | 'hard';

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: '简单',
  normal: '一般',
  hard: '困难',
};

export const DIFFICULTY_EMOJI: Record<Difficulty, string> = {
  easy: '🟢',
  normal: '🟡',
  hard: '🔴',
};

/** 按难度发放的时间铅笔 */
export const TASK_REWARD: Record<Difficulty, number> = {
  easy: 30,
  normal: 40,
  hard: 50,
};

/** 领取奖励需完成的最小关联番茄数（反作弊门槛） */
export const DIFFICULTY_POMODORO_REQ: Record<Difficulty, number> = {
  easy: 1,
  normal: 2,
  hard: 3,
};

/* ── 每日上限 ── */

/** 每日最多可领取奖励的任务数 */
export const DAILY_TASK_CLAIM_LIMIT = 8;

/** 每日总产出上限（含任务+番茄钟，不含充值） */
export const DAILY_EARN_CAP = 500;

/* ── 番茄钟奖励 ── */

/** 每完成一个番茄钟的铅笔奖励 */
export const POMODORO_REWARD = 5;

/* ── 充值 ── */

/** 1 元 = N 铅笔 */
export const RECHARGE_RATE = 500;

export interface RechargePlan {
  id: string;
  priceYuan: number;
  pencils: number;
  bonus?: number;
  label: string;
}

/** 充值档位 */
export const RECHARGE_PLANS: RechargePlan[] = [
  { id: 'plan-6',  priceYuan: 6,  pencils: 3000,  label: '6 元' },
  { id: 'plan-18', priceYuan: 18, pencils: 9000,  label: '18 元' },
  { id: 'plan-30', priceYuan: 30, pencils: 15000, label: '30 元' },
  { id: 'plan-68', priceYuan: 68, pencils: 34000, bonus: 1000, label: '68 元' },
];

/* ── 反作弊阈值 ── */

/** 时钟回拨检测阈值（毫秒）：系统时间回退超过此值视为异常 */
export const CLOCK_ROLLBACK_THRESHOLD_MS = 5 * 60 * 1000; // 5 分钟

/** 切后台超过此时长则当前番茄作废/暂停（毫秒） */
export const BACKGROUND_THRESHOLD_MS = 5 * 60 * 1000; // 5 分钟
