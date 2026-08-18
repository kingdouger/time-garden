/**
 * useRealTimeSeason — 4D 真实时间与四季轮转 Hook
 *
 * 基于玩家定位和当前时间，计算：
 * - 当前季节（春夏秋冬）
 * - 是否夜间
 * - 时间描述（早晨/上午/中午/下午/傍晚/夜晚）
 */
import { useState, useEffect } from 'react';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type TimeOfDay = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'dusk' | 'night';

interface RealTimeState {
  season: Season;
  isNight: boolean;
  timeOfDay: TimeOfDay;
  hour: number;
  month: number;
}

function getSeason(month: number): Season {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

function getTimeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 7) return 'dawn';
  if (hour >= 7 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 13) return 'noon';
  if (hour >= 13 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 19) return 'dusk';
  return 'night';
}

export function useRealTimeSeason(): RealTimeState {
  const [state, setState] = useState<RealTimeState>(() => {
    const now = new Date();
    const hour = now.getHours();
    const month = now.getMonth() + 1;
    return {
      season: getSeason(month),
      isNight: hour >= 18 || hour < 6,
      timeOfDay: getTimeOfDay(hour),
      hour,
      month,
    };
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const hour = now.getHours();
      const month = now.getMonth() + 1;
      setState({
        season: getSeason(month),
        isNight: hour >= 18 || hour < 6,
        timeOfDay: getTimeOfDay(hour),
        hour,
        month,
      });
    }, 60000); // 每分钟更新

    return () => clearInterval(interval);
  }, []);

  return state;
}
