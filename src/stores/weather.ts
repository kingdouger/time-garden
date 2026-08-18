/**
 * 天气系统 Store — 星露谷式每日一换 + 次日预告 + 玩法影响
 *
 * 天气类型 8 种 + 特殊 2 种 + 昼夜维度
 * 每日 00:00 后首次进入花园时生成当天天气，同一天内保持不变
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';

/* ── 类型定义 ── */
export type WeatherType =
  | 'sunny'
  | 'cloudy'
  | 'overcast'
  | 'light-rain'
  | 'heavy-rain'
  | 'thunderstorm'
  | 'snow'
  | 'fog';

export type SpecialWeather = 'rainbow' | 'meteor-shower' | null;

interface WeatherRecord {
  date: string;
  weather: WeatherType;
  forecast: WeatherType;
  special: SpecialWeather;
  autoWatered: boolean;
  meteorWished: boolean;
}

interface WeatherState {
  current: WeatherType;
  forecast: WeatherType;
  special: SpecialWeather;
  isNight: boolean;
  autoWatered: boolean;
  meteorWished: boolean;
  date: string;

  /** 生长倍率（大雨 1.1 / 雪天 0.8 / 雾天 1.05 / 其他 1.0） */
  growthMultiplier: number;
  /** 收获 XP 倍率（晴天 1.1 / 其他 1.0） */
  harvestXpMultiplier: number;

  /** 初始化/刷新天气（每日首次进入时调用） */
  refreshWeather: (gardenHealth: number) => void;
  /** 标记自动浇水已完成 */
  markAutoWatered: () => void;
  /** 标记流星许愿已使用 */
  markMeteorWished: () => void;
}

/* ── 工具函数 ── */
function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function isNightNow(): boolean {
  const h = new Date().getHours();
  return h >= 18 || h < 6;
}

/** 基于日期字符串的伪随机数生成器（同一天结果一致） */
function seededRandom(dateStr: string, salt = ''): () => number {
  let h = 0;
  const s = dateStr + salt;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(31, h) + s.charCodeAt(i) | 0;
  }
  return () => {
    h ^= h << 13;
    h ^= h >> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
}

/** 加权随机选取 */
function weightedPick<T>(items: T[], weights: number[], rand: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/** 根据花园健康度生成天气 */
function generateWeatherForDate(
  dateStr: string,
  gardenHealth: number,
  salt = '',
): WeatherType {
  const rand = seededRandom(dateStr, salt);

  // 花园健康度影响权重
  const h = Math.max(0, Math.min(1, gardenHealth));
  const weights: Record<WeatherType, number> = {
    sunny:        15 + h * 25,
    cloudy:       20 + h * 10,
    overcast:     12,
    'light-rain': 12 + (1 - h) * 10,
    'heavy-rain': 8  + (1 - h) * 8,
    thunderstorm: 3  + (1 - h) * 5,
    snow:         5,
    fog:          6,
  };

  const types = Object.keys(weights) as WeatherType[];
  return weightedPick(types, types.map((t) => weights[t]), rand);
}

/** 生成特殊天气（独立低概率掷骰） */
function generateSpecial(dateStr: string, weather: WeatherType): SpecialWeather {
  const rand = seededRandom(dateStr, 'special');
  const roll = rand();

  // 彩虹：雨后或晴天 6%
  if ((weather === 'light-rain' || weather === 'heavy-rain' || weather === 'sunny') && roll < 0.06) {
    return 'rainbow';
  }
  // 流星雨：仅夜间 2%（在 store 层判断 isNight）
  if (roll < 0.02) {
    return 'meteor-shower';
  }
  return null;
}

/** 天气 → 生长倍率 */
function getGrowthMultiplier(w: WeatherType): number {
  switch (w) {
    case 'heavy-rain': return 1.1;
    case 'thunderstorm': return 1.1;
    case 'snow': return 0.8;
    case 'fog': return 1.05;
    default: return 1.0;
  }
}

/** 天气 → 收获 XP 倍率 */
function getHarvestXpMultiplier(w: WeatherType): number {
  return w === 'sunny' ? 1.1 : 1.0;
}

/* ── 天气展示信息 ── */
export const WEATHER_INFO: Record<WeatherType, { icon: string; label: string; effect: string }> = {
  sunny:        { icon: '☀️', label: '晴朗',   effect: '收获 XP +10%' },
  cloudy:       { icon: '⛅', label: '多云',   effect: '无特殊效果' },
  overcast:     { icon: '☁️', label: '阴天',   effect: '无特殊效果' },
  'light-rain': { icon: '🌦️', label: '小雨',  effect: '全园自动浇水' },
  'heavy-rain': { icon: '🌧️', label: '大雨',  effect: '自动浇水 + 生长 +10%' },
  thunderstorm: { icon: '⛈️', label: '雷雨',  effect: '自动浇水 + 生长 +10% + 稀有掉落' },
  snow:         { icon: '❄️', label: '下雪',   effect: '生长放缓 -20%' },
  fog:          { icon: '🌫️', label: '起雾',   effect: '生长 +5%' },
};

/* ── 持久化 ── */
const STORAGE_KEY = 'weather';
const persisted = loadState<WeatherRecord>(STORAGE_KEY);

export const useWeatherStore = create<WeatherState>((set, get) => ({
  current: persisted?.weather ?? 'sunny',
  forecast: persisted?.forecast ?? 'cloudy',
  special: persisted?.special ?? null,
  isNight: isNightNow(),
  autoWatered: persisted?.autoWatered ?? false,
  meteorWished: persisted?.meteorWished ?? false,
  date: persisted?.date ?? todayStr(),
  growthMultiplier: persisted ? getGrowthMultiplier(persisted.weather) : 1.0,
  harvestXpMultiplier: persisted ? getHarvestXpMultiplier(persisted.weather) : 1.0,

  refreshWeather: (gardenHealth: number) => {
    const today = todayStr();
    const state = get();

    // 同一天不重复生成
    if (state.date === today) {
      // 仅更新昼夜
      set({ isNight: isNightNow() });
      return;
    }

    const weather = generateWeatherForDate(today, gardenHealth);
    const forecast = generateWeatherForDate(today, gardenHealth, 'forecast');
    const special = generateSpecial(today, weather);

    const record: WeatherRecord = {
      date: today,
      weather,
      forecast,
      special,
      autoWatered: false,
      meteorWished: false,
    };
    saveState(STORAGE_KEY, record);

    set({
      current: weather,
      forecast,
      special,
      isNight: isNightNow(),
      autoWatered: false,
      meteorWished: false,
      date: today,
      growthMultiplier: getGrowthMultiplier(weather),
      harvestXpMultiplier: getHarvestXpMultiplier(weather),
    });
  },

  markAutoWatered: () => {
    set({ autoWatered: true });
    const s = get();
    const record: WeatherRecord = {
      date: s.date,
      weather: s.current,
      forecast: s.forecast,
      special: s.special,
      autoWatered: true,
      meteorWished: s.meteorWished,
    };
    saveState(STORAGE_KEY, record);
  },

  markMeteorWished: () => {
    set({ meteorWished: true });
    const s = get();
    const record: WeatherRecord = {
      date: s.date,
      weather: s.current,
      forecast: s.forecast,
      special: s.special,
      autoWatered: s.autoWatered,
      meteorWished: true,
    };
    saveState(STORAGE_KEY, record);
  },
}));

/* ── 自动刷新昼夜（每分钟检查一次） ── */
setInterval(() => {
  useWeatherStore.setState({ isNight: isNightNow() });
}, 60_000);
