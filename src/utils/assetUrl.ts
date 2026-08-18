/**
 * 静态资源路径工具
 *
 * 使用 import.meta.env.BASE_URL 构建资源路径，兼容两种部署场景：
 *   - Web（Vercel 等）：base = '/'  → '/assets/foo.png'
 *   - Electron 桌面端：base = './'  → './assets/foo.png'（相对 index.html，file:// 可用）
 *
 * 用法：assetUrl('assets/audio/rain.mp3') 或 assetUrl('images/pasture/cow-idle.png')
 * 注意：传入的路径不要带前导斜杠。
 */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  // 去掉 path 前导斜杠，避免与 base 拼接出 '//xxx'
  const clean = path.replace(/^\/+/, '');
  return `${base}${clean}`;
}
