/**
 * 雕塑池数据 — 时光雕刻系统
 * 普通随机雕塑 ≥24 个 + 特殊候选 ≥8 个
 */
import type { Rarity } from '@/stores/shop';
import type { SculptureModel } from './sculptureModels';

export type SculptureType = 'animal' | 'character' | 'plant' | 'tree' | 'deco' | 'special';

export interface Sculpture {
  id: string;
  type: SculptureType;
  name: string;
  icon: string;
  rarity: Rarity;
  gridW: number;
  gridH: number;
  themeTag?: string;
  source: 'random' | 'special';
  createdAt: number;
  model?: SculptureModel;
  /** 外部 GLB 模型文件路径（指向 public/models/sculptures/*.glb），有值时优先加载真实模型 */
  modelFile?: string;
}

/** 普通随机雕塑池（≥24） */
export const RANDOM_SCULPTURES: Omit<Sculpture, 'id' | 'createdAt' | 'source'>[] = [
  // ── 动物雕像 ──
  { type: 'animal', name: '呆萌小猫', icon: '🐱', rarity: 'common', gridW: 1, gridH: 1 },
  { type: 'animal', name: '胖橘猫', icon: '🐈', rarity: 'rare', gridW: 1, gridH: 1 },
  { type: 'animal', name: '憨憨小熊', icon: '🐻', rarity: 'common', gridW: 1, gridH: 1 },
  { type: 'animal', name: '傲娇柴犬', icon: '🐕', rarity: 'rare', gridW: 1, gridH: 1 },
  { type: 'animal', name: '灵狐仙子', icon: '🦊', rarity: 'epic', gridW: 1, gridH: 1 },
  { type: 'animal', name: '软萌兔兔', icon: '🐰', rarity: 'common', gridW: 1, gridH: 1 },
  { type: 'animal', name: '优雅仙鹤', icon: '🦢', rarity: 'legendary', gridW: 2, gridH: 1 },
  { type: 'animal', name: '五彩鹦鹉', icon: '🦜', rarity: 'rare', gridW: 1, gridH: 1 },
  { type: 'animal', name: '慢萌乌龟', icon: '🐢', rarity: 'common', gridW: 1, gridH: 1 },
  { type: 'animal', name: '锦鲤跃龙门', icon: '🐟', rarity: 'epic', gridW: 1, gridH: 1 },

  // ── 卡通人物 ──
  { type: 'character', name: '园丁小妹', icon: '👩\u200d🌾', rarity: 'common', gridW: 1, gridH: 1 },
  { type: 'character', name: '神秘魔法师', icon: '🧙', rarity: 'epic', gridW: 1, gridH: 1 },
  { type: 'character', name: '勇敢骑士', icon: '🛡️', rarity: 'rare', gridW: 1, gridH: 1 },
  { type: 'character', name: '小天使', icon: '😇', rarity: 'rare', gridW: 1, gridH: 1 },
  { type: 'character', name: '太空宇航员', icon: '👨\u200d🚀', rarity: 'epic', gridW: 1, gridH: 1 },

  // ── 植物/树 ──
  { type: 'plant', name: '樱花小树', icon: '🌸', rarity: 'common', gridW: 1, gridH: 1 },
  { type: 'plant', name: '向日葵丛', icon: '🌻', rarity: 'common', gridW: 1, gridH: 1 },
  { type: 'tree', name: '参天大树', icon: '🌳', rarity: 'rare', gridW: 2, gridH: 2 },
  { type: 'tree', name: '圣诞树', icon: '🎄', rarity: 'epic', gridW: 2, gridH: 2 },

  // ── 花园装饰 ──
  { type: 'deco', name: '小喷泉', icon: '⛲', rarity: 'rare', gridW: 2, gridH: 2 },
  { type: 'deco', name: '彩虹门', icon: '🌈', rarity: 'legendary', gridW: 2, gridH: 1 },
  { type: 'deco', name: '风车', icon: '🏗️', rarity: 'rare', gridW: 1, gridH: 2 },
  { type: 'deco', name: '石灯笼', icon: '🏮', rarity: 'common', gridW: 1, gridH: 1 },
  { type: 'deco', name: '月亮椅', icon: '🌙', rarity: 'epic', gridW: 1, gridH: 1 },
];

/** 特殊雕塑候选池 — 10 大时间雕像角色 + 主题匹配雕塑 */
export const SPECIAL_SCULPTURES: Omit<Sculpture, 'id' | 'createdAt' | 'source'>[] = [
  // ── 10 大时间雕像角色 ──
  // 注：modelFile（外部 GLB）已移除，统一使用 sculptureModels.ts 的程序化模型，避免 404
  { type: 'character', name: '时空旅人', icon: '⏳', rarity: 'legendary', gridW: 1, gridH: 1, themeTag: 'time' },
  { type: 'character', name: '时光守望者', icon: '🕰️', rarity: 'epic', gridW: 1, gridH: 1, themeTag: 'clock' },
  { type: 'character', name: '沙漏女神', icon: '⏳', rarity: 'epic', gridW: 1, gridH: 1, themeTag: 'hourglass' },
  { type: 'character', name: '星辰观测者', icon: '🔭', rarity: 'rare', gridW: 1, gridH: 1, themeTag: 'star' },
  { type: 'character', name: '四季花灵', icon: '🌸', rarity: 'epic', gridW: 1, gridH: 1, themeTag: 'flower' },
  { type: 'character', name: '黎明灯塔守护者', icon: '🏮', rarity: 'rare', gridW: 1, gridH: 1, themeTag: 'lighthouse' },
  { type: 'character', name: '永恒园丁', icon: '👨‍🌾', rarity: 'rare', gridW: 1, gridH: 1, themeTag: 'garden' },
  { type: 'animal', name: '月光灵狐', icon: '🦊', rarity: 'epic', gridW: 1, gridH: 1, themeTag: 'moon' },
  { type: 'animal', name: '时光之龙', icon: '🐉', rarity: 'legendary', gridW: 2, gridH: 1, themeTag: 'dragon' },
  { type: 'character', name: '回忆雕刻师', icon: '🗿', rarity: 'rare', gridW: 1, gridH: 1, themeTag: 'sculpt' },

  // ── 主题匹配雕塑（任务关键词匹配） ──
  { type: 'special', name: '红苹果雕塑', icon: '🍎', rarity: 'epic', gridW: 1, gridH: 1, themeTag: 'apple' },
  { type: 'special', name: '干饭人雕塑', icon: '🍜', rarity: 'rare', gridW: 1, gridH: 1, themeTag: 'food' },
  { type: 'special', name: '律师小哥雕塑', icon: '⚖️', rarity: 'legendary', gridW: 1, gridH: 1, themeTag: 'lawyer' },
  { type: 'special', name: '码农雕塑', icon: '💻', rarity: 'epic', gridW: 1, gridH: 1, themeTag: 'coder' },
  { type: 'special', name: '健身达人雕塑', icon: '💪', rarity: 'epic', gridW: 1, gridH: 1, themeTag: 'fitness' },
  { type: 'special', name: '奔跑者雕塑', icon: '🏃', rarity: 'rare', gridW: 1, gridH: 1, themeTag: 'running' },
  { type: 'special', name: '书虫雕塑', icon: '📚', rarity: 'epic', gridW: 1, gridH: 1, themeTag: 'reading' },
  { type: 'special', name: '学霸雕塑', icon: '🎓', rarity: 'rare', gridW: 1, gridH: 1, themeTag: 'study' },
];

/** 稀有度权重（普通随机） */
export const RARITY_WEIGHTS: Record<Rarity, number> = {
  common: 55,
  rare: 28,
  epic: 12,
  legendary: 5,
};

/** 雕塑回收价（铅笔） */
export const SCULPTURE_SELL_PRICE: Record<Rarity, number> = {
  common: 15,
  rare: 40,
  epic: 100,
  legendary: 300,
};

/** 按稀有度权重随机抽取一个普通雕塑 */
export function rollRandomSculpture(): Omit<Sculpture, 'id' | 'createdAt' | 'source'> {
  const roll = Math.random() * 100;
  let cumulative = 0;
  let targetRarity: Rarity = 'common';
  for (const [r, w] of Object.entries(RARITY_WEIGHTS) as [Rarity, number][]) {
    cumulative += w;
    if (roll < cumulative) { targetRarity = r; break; }
  }
  const pool = RANDOM_SCULPTURES.filter((s) => s.rarity === targetRarity);
  if (pool.length === 0) return RANDOM_SCULPTURES[0];
  return pool[Math.floor(Math.random() * pool.length)];
}
