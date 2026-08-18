/**
 * 本地规则引擎 — 根据今日完成任务关键词匹配特殊雕塑主题
 * MVP 实现，后续可替换为 AI 服务
 */
import type { Rarity } from '@/stores/shop';
import { SPECIAL_SCULPTURES } from '@/data/sculptures';

interface TaskInput {
  title: string;
  description?: string;
}

export interface AnalysisResult {
  themeTag: string;
  name: string;
  icon: string;
  rarity: Rarity;
}

/** 关键词 → 主题映射表 */
const KEYWORD_MAP: Record<string, { themeTag: string; name: string; icon: string; rarity: Rarity }> = {
  // 水果/饮食
  '苹果': { themeTag: 'apple', name: '红苹果雕塑', icon: '🍎', rarity: 'epic' },
  '水果': { themeTag: 'fruit', name: '水果拼盘雕塑', icon: '🍇', rarity: 'rare' },
  '吃': { themeTag: 'food', name: '干饭人雕塑', icon: '🍜', rarity: 'rare' },
  '做饭': { themeTag: 'food', name: '干饭人雕塑', icon: '🍜', rarity: 'rare' },
  '美食': { themeTag: 'food', name: '干饭人雕塑', icon: '🍜', rarity: 'rare' },
  // 职业/考试
  '律师': { themeTag: 'lawyer', name: '律师小哥雕塑', icon: '⚖️', rarity: 'legendary' },
  '法考': { themeTag: 'lawyer', name: '律师小哥雕塑', icon: '⚖️', rarity: 'legendary' },
  '法律': { themeTag: 'lawyer', name: '律师小哥雕塑', icon: '⚖️', rarity: 'legendary' },
  '程序员': { themeTag: 'coder', name: '码农雕塑', icon: '💻', rarity: 'epic' },
  '代码': { themeTag: 'coder', name: '码农雕塑', icon: '💻', rarity: 'epic' },
  '编程': { themeTag: 'coder', name: '码农雕塑', icon: '💻', rarity: 'epic' },
  '开发': { themeTag: 'coder', name: '码农雕塑', icon: '💻', rarity: 'epic' },
  // 运动/健康
  '健身': { themeTag: 'fitness', name: '健身达人雕塑', icon: '💪', rarity: 'epic' },
  '跑步': { themeTag: 'running', name: '奔跑者雕塑', icon: '🏃', rarity: 'rare' },
  '运动': { themeTag: 'fitness', name: '健身达人雕塑', icon: '💪', rarity: 'epic' },
  '游泳': { themeTag: 'swimming', name: '泳者雕塑', icon: '🏊', rarity: 'rare' },
  // 学习/阅读
  '看书': { themeTag: 'reading', name: '书虫雕塑', icon: '📚', rarity: 'epic' },
  '阅读': { themeTag: 'reading', name: '书虫雕塑', icon: '📚', rarity: 'epic' },
  '学习': { themeTag: 'study', name: '学霸雕塑', icon: '🎓', rarity: 'rare' },
  '考试': { themeTag: 'study', name: '学霸雕塑', icon: '🎓', rarity: 'rare' },
  '申论': { themeTag: 'study', name: '学霸雕塑', icon: '🎓', rarity: 'rare' },
  '行测': { themeTag: 'study', name: '学霸雕塑', icon: '🎓', rarity: 'rare' },
  '公务员': { themeTag: 'civil', name: '公考达人雕塑', icon: '📋', rarity: 'epic' },
  '国考': { themeTag: 'civil', name: '公考达人雕塑', icon: '📋', rarity: 'epic' },
  // 社交/生活
  '社交': { themeTag: 'social', name: '社交达人雕塑', icon: '🤝', rarity: 'rare' },
  '约会': { themeTag: 'love', name: '甜蜜时光雕塑', icon: '💕', rarity: 'epic' },
  '旅行': { themeTag: 'travel', name: '旅行家雕塑', icon: '✈️', rarity: 'rare' },
  '音乐': { themeTag: 'music', name: '音乐家雕塑', icon: '🎵', rarity: 'rare' },
  '画画': { themeTag: 'art', name: '画家雕塑', icon: '🎨', rarity: 'rare' },
  '摄影': { themeTag: 'photo', name: '摄影师雕塑', icon: '📷', rarity: 'rare' },
};

/**
 * 分析今日已完成任务，返回匹配的特殊雕塑主题
 * @param tasks 今日已完成任务列表
 */
export function analyzeTodayTasks(tasks: TaskInput[]): AnalysisResult {
  for (const t of tasks) {
    const text = `${t.title} ${t.description ?? ''}`;
    for (const [kw, result] of Object.entries(KEYWORD_MAP)) {
      if (text.includes(kw)) return result;
    }
  }
  // 兜底：时光旅人
  return { themeTag: 'time', name: '时光旅人', icon: '⏳', rarity: 'rare' };
}

/**
 * 从特殊雕塑池中查找匹配 themeTag 的雕塑
 * 如果规则引擎没匹配到池中已有的，则用分析结果直接构造
 */
export function findSpecialSculpture(result: AnalysisResult): Omit<import('@/data/sculptures').Sculpture, 'id' | 'createdAt' | 'source'> {
  const match = SPECIAL_SCULPTURES.find((s) => s.themeTag === result.themeTag);
  if (match) return match;
  // 用分析结果构造
  return {
    type: 'special',
    name: result.name,
    icon: result.icon,
    rarity: result.rarity,
    gridW: 1,
    gridH: 1,
    themeTag: result.themeTag,
  };
}
