/**
 * 登录服务接口层 — Mock 实现 + 真实接入预留
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 真实接入方案说明：
 *
 * 【微信登录】
 *   1. 微信开放平台 (open.weixin.qq.com) 注册应用获取 AppID / AppSecret
 *   2. 前端拉起 OAuth2 授权页，用户同意后回调获取 code
 *   3. 后端用 code + AppSecret 换 access_token 与 openid
 *   4. 后端返回 openid + 用户信息给前端完成登录
 *
 * 【短信验证码】
 *   1. 接入短信服务商（阿里云 SMS / 腾讯云 SMS）
 *   2. 后端调用发送接口下发验证码
 *   3. 后端存储验证码并设置过期时间（通常 5 分钟）
 *   4. 前端提交验证码，后端校验通过后返回用户信息
 *
 * ⚠️ 接真实后端时仅替换本文件内部实现，Store / View 层不动
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 */

/* ── 内部状态 ── */
let lastSmsCode = '';

/* ── 工具函数 ── */
function genUserId(): string {
  return `u-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function genOpenid(): string {
  return `o_mock_${Math.random().toString(36).slice(2, 18)}`;
}

function randomEmoji(): string {
  const emojis = ['🌱', '🌻', '🌸', '🌳', '🌹', '🌵', '🌷', '🦊', '🐰', '🐱', '🦋', '🌈'];
  return emojis[Math.floor(Math.random() * emojis.length)];
}

function randomNickname(prefix: string): string {
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}_${suffix}`;
}

/** 模拟网络延迟 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ── 微信登录 ── */
/**
 * 微信登录：Mock 下模拟授权流程，返回模拟 openid + 昵称 + 头像
 *
 * 真实链路：前端 OAuth2 授权 → 获取 code → 后端换 access_token + openid
 */
export async function wxLogin(): Promise<{ openid: string; nickname: string; avatar: string }> {
  // 模拟微信授权弹窗 + 网络请求延迟
  await delay(1500);

  return {
    openid: genOpenid(),
    nickname: randomNickname('花园访客'),
    avatar: randomEmoji(),
  };
}

/* ── 发送验证码 ── */
/**
 * 发送短信验证码：Mock 下生成 6 位随机验证码，console.log 打印
 *
 * 真实链路：调用短信服务商 API（阿里云/腾讯云 SMS）发送验证码
 */
export async function sendSmsCode(phone: string): Promise<void> {
  // 模拟发送延迟
  await delay(800);

  // 生成 6 位随机数字验证码
  const code = String(Math.floor(100000 + Math.random() * 900000));
  lastSmsCode = code;

  // Mock 环境下打印到控制台（真实环境由短信服务商发送）
  console.log(`[Mock SMS] 向 ${phone} 发送验证码: ${code}`);
}

/* ── 校验验证码 ── */
/**
 * 校验短信验证码：Mock 下接受固定测试码 123456 或最近一次生成的验证码
 *
 * 真实链路：后端校验验证码是否正确且未过期
 */
export async function verifySmsCode(
  phone: string,
  code: string
): Promise<{ userId: string; nickname: string; avatar: string }> {
  // 模拟校验延迟
  await delay(500);

  // 固定测试码 123456 或最近一次生成的验证码
  const isValid = code === '123456' || code === lastSmsCode;

  if (!isValid) {
    throw new Error('验证码错误');
  }

  // 校验通过，生成用户信息
  const phoneSuffix = phone.slice(-4);
  return {
    userId: genUserId(),
    nickname: `花园玩家_${phoneSuffix}`,
    avatar: randomEmoji(),
  };
}
