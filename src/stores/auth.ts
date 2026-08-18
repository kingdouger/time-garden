/**
 * 登录态 Store — 账号登录系统核心状态
 * 持久化到 localStorage('auth')，刷新不掉线
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';

export type LoginMethod = 'wechat' | 'sms' | 'developer' | null;
export type UserRole = 'user' | 'developer';

interface AuthState {
  isLoggedIn: boolean;
  loginMethod: LoginMethod;
  userId: string;
  openid?: string;
  phone?: string;
  role: UserRole;
  loginTime: string;

  login: (payload: Partial<AuthState>) => void;
  logout: () => void;
}

const persistedState = loadState<AuthState>('auth');

export const useAuthStore = create<AuthState>()((set) => ({
  isLoggedIn: persistedState?.isLoggedIn ?? false,
  loginMethod: persistedState?.loginMethod ?? null,
  userId: persistedState?.userId ?? '',
  openid: persistedState?.openid,
  phone: persistedState?.phone,
  role: persistedState?.role ?? 'user',
  loginTime: persistedState?.loginTime ?? '',

  login: (payload) => {
    set({
      isLoggedIn: true,
      loginTime: new Date().toISOString(),
      ...payload,
    });
  },

  /**
   * 退出登录 — 只清 auth 状态，严禁清空其他游戏数据
   */
  logout: () => {
    set({
      isLoggedIn: false,
      loginMethod: null,
      userId: '',
      openid: undefined,
      phone: undefined,
      role: 'user',
      loginTime: '',
    });
  },
}));

/** 便捷 selector：当前用户是否为开发者 */
export const isDeveloper = (s: AuthState) => s.role === 'developer';

/* ── 持久化 ── */
useAuthStore.subscribe((state) => {
  saveState('auth', {
    isLoggedIn: state.isLoggedIn,
    loginMethod: state.loginMethod,
    userId: state.userId,
    openid: state.openid,
    phone: state.phone,
    role: state.role,
    loginTime: state.loginTime,
  });
});
