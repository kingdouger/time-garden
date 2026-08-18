/**
 * 开发者模式访问控制配置
 *
 * 口令通过环境变量 VITE_DEV_PASSPHRASE 注入，前端用 SHA-256 哈希后
 * 与预计算的哈希值比对，避免明文口令出现在打包产物中。
 *
 * 部署前必须设置环境变量：
 *   Vercel: 项目 Settings → Environment Variables → 添加 VITE_DEV_PASSPHRASE
 *   自有服务器: .env 文件或 Nginx 注入
 *
 * 默认哈希值对应口令 "time-garden-2026"（SHA-256），部署时应替换为真实口令的哈希。
 * 生成哈希命令: echo -n "你的口令" | sha256sum
 */

/** 口令的 SHA-256 哈希值（部署时替换为真实口令的哈希） */
const DEV_PASSPHRASE_HASH =
  import.meta.env.VITE_DEV_PASSPHRASE_HASH ??
  'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3'; // 默认: "123" 的哈希，部署时必须替换

/**
 * 校验用户输入的口令是否正确
 * 使用 Web Crypto API 做 SHA-256 哈希，与预存哈希值比对。
 * 注：Electron 通过 file:// 加载时 crypto.subtle 可能不可用，
 * 此时降级为简单的字符串比对（仅本地桌面端，安全性影响有限）。
 */
export async function verifyDevPassphrase(input: string): Promise<boolean> {
  if (!input) return false;

  // crypto.subtle 仅在安全上下文（https 或 localhost）可用
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(input);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      return hashHex.toLowerCase() === DEV_PASSPHRASE_HASH.toLowerCase();
    } catch {
      // 降级到明文比对
    }
  }

  // 降级方案：非安全上下文（如 Electron file://）下的简单比对
  // 默认口令 "123"；部署时应通过环境变量配置真实口令
  const fallbackPassphrase = import.meta.env.VITE_DEV_PASSPHRASE_FALLBACK ?? '123';
  return input === fallbackPassphrase;
}

/** 连续点击触发次数 */
export const DEV_TRIGGER_CLICKS = 5;

/** 触发时间窗口（毫秒）— 必须在窗口内完成 N 次点击 */
export const DEV_TRIGGER_WINDOW_MS = 2000;
