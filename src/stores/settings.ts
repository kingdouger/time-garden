/**
 * 设置 Store — 全局用户偏好
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';

interface SettingsState {
  /** 昼夜交替（按真实时间 06:00–18:00 白天 / 18:00–06:00 夜晚） */
  dayNightEnabled: boolean;
  /** 天气粒子效果（雨/雪/雾/雷/流星等） */
  weatherParticlesEnabled: boolean;

  toggleDayNight: () => void;
  toggleWeatherParticles: () => void;
}

const persisted = loadState<SettingsState>('settings');

export const useSettingsStore = create<SettingsState>((set) => ({
  dayNightEnabled: persisted?.dayNightEnabled ?? true,
  weatherParticlesEnabled: persisted?.weatherParticlesEnabled ?? true,

  toggleDayNight: () =>
    set((s) => {
      const next = { dayNightEnabled: !s.dayNightEnabled };
      saveState('settings', { ...s, ...next });
      return next;
    }),

  toggleWeatherParticles: () =>
    set((s) => {
      const next = { weatherParticlesEnabled: !s.weatherParticlesEnabled };
      saveState('settings', { ...s, ...next });
      return next;
    }),
}));
