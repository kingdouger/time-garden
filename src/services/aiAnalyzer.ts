/**
 * AI 画像分析服务 — 预留接口
 * MVP 阶段返回 null，由调用方 fallback 到本地规则引擎
 * 后续接入扣子 API / 自建后端时只需实现此函数
 */
import type { Rarity } from '@/stores/shop';

export interface AIAnalysisInput {
  todayTasks: { title: string; description?: string }[];
}

export interface AIAnalysisResult {
  themeTag: string;
  name: string;
  icon: string;
  rarity: Rarity;
}

/**
 * 调用 AI 服务分析今日任务，返回雕塑主题
 * 当前 MVP 实现：直接返回 null，走本地规则引擎 fallback
 */
export async function fetchAITheme(_input: AIAnalysisInput): Promise<AIAnalysisResult | null> {
  // TODO: 接入真实 AI 服务
  // const res = await fetch('https://api.example.com/analyze', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify(_input),
  // });
  // return res.json();
  return null;
}
