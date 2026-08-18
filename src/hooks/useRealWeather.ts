/**
 * useRealWeather — 基于定位的实时天气 Hook
 *
 * 使用 Open-Meteo API（免费，无需 API key）获取玩家所在地的实时天气。
 * 支持：晴天、多云、阴天、小雨
 */
import { useState, useEffect } from 'react';
import type { WeatherType } from '@/stores/weather';

interface RealWeatherState {
  weather: WeatherType;
  loading: boolean;
  error: string | null;
  temperature: number | null;
  location: { lat: number; lon: number } | null;
}

// Open-Meteo WMO 天气代码映射
function wmoToWeather(code: number): WeatherType {
  if (code === 0) return 'sunny';
  if (code >= 1 && code <= 3) return 'cloudy';
  if (code >= 45 && code <= 48) return 'overcast';
  if (code >= 51 && code <= 67) return 'light-rain';
  if (code >= 80 && code <= 82) return 'light-rain';
  return 'sunny';
}

export function useRealWeather(): RealWeatherState {
  const [state, setState] = useState<RealWeatherState>({
    weather: 'sunny',
    loading: true,
    error: null,
    temperature: null,
    location: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function fetchWeather(lat: number, lon: number) {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`
        );
        if (!res.ok) throw new Error('天气 API 请求失败');
        const data = await res.json();
        if (cancelled) return;

        const weatherCode = data.current_weather?.weathercode ?? 0;
        const temperature = data.current_weather?.temperature ?? null;

        setState({
          weather: wmoToWeather(weatherCode),
          loading: false,
          error: null,
          temperature,
          location: { lat, lon },
        });
      } catch (err) {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : '未知错误',
        }));
      }
    }

    function getLocation() {
      if (!navigator.geolocation) {
        setState((prev) => ({ ...prev, loading: false, error: '浏览器不支持定位' }));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!cancelled) {
            fetchWeather(pos.coords.latitude, pos.coords.longitude);
          }
        },
        (err) => {
          if (cancelled) return;
          // 定位失败时使用默认位置（北京）
          fetchWeather(39.9042, 116.4074);
        },
        { timeout: 10000 }
      );
    }

    getLocation();

    // 每30分钟更新一次天气
    const interval = setInterval(getLocation, 30 * 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return state;
}
