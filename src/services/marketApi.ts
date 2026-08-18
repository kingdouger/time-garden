/**
 * 市场 API 服务层 — 预留后端接口
 * MVP 阶段所有操作直接操作本地 store
 * 后续接后端时只需替换此文件中的函数实现
 */

export interface MarketApiConfig {
  baseUrl: string;
  token?: string;
}

/**
 * 初始化市场 API（后续接后端时使用）
 * MVP 阶段为空操作
 */
export function initMarketApi(_config?: MarketApiConfig): void {
  // TODO: 配置 API base URL、auth token
}

/**
 * 同步市场数据（后续接后端时使用）
 * MVP 阶段为空操作
 */
export async function syncMarketData(): Promise<void> {
  // TODO: 从后端拉取最新市场数据
}
