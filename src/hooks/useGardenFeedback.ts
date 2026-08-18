/**
 * useGardenFeedback — M1 花园即时反馈系统（全局）
 *
 * 挂载一次（App 层），监听 pomodoro-complete / task-complete 事件：
 *   1. 1 秒内驱动花园所有在长植物成长（天气倍率生效）
 *   2. 点亮 3×3 新手成长种子阵（前 9 次产出按序点亮）
 *   3. 推送反馈消息（GardenView 负责 toast 展示）
 *   4. 播放轻量音效
 *
 * 此前成长逻辑写在 GardenView 的 useEffect 里，只有花园页挂载时才生效；
 * 现在无论用户在哪个页面完成任务/番茄钟，花园都会立刻发生变化。
 */
import { useEffect, useRef } from 'react';
import { useGardenStore } from '@/stores/garden';
import { useWeatherStore } from '@/stores/weather';
import { useGoalsStore } from '@/stores/goals';
import { playPlant, playHarvest } from '@/utils/sfx';

const POMODORO_GROWTH_BONUS = 15;
const TASK_GROWTH_BONUS = 25;

/** Shared growth routine for both completion sources */
function applyCompletionGrowth(baseBonus: number, sourceLabel: string): void {
  const garden = useGardenStore.getState();
  const weatherState = useWeatherStore.getState();
  const gm = weatherState.growthMultiplier;
  const bonus = Math.round(baseBonus * gm);

  let plantCount = 0;
  let newBloomed = 0;
  garden.plots.forEach((plot, idx) => {
    if (plot.plant && plot.plant.stage !== 'bloomed') {
      const newGrowth = Math.min(plot.plant.growth + bonus, plot.plant.maxGrowth);
      if (newGrowth >= plot.plant.maxGrowth) newBloomed++;
      garden.updateGrowth(idx, bonus);
      plantCount++;
    }
  });

  /* M1: light up next slot of the starter seed array (only when something grew,
     or when the garden is empty — the array still shows accumulation rhythm) */
  garden.lightNextStarter();

  /* Feedback message — GardenView shows it as a toast if mounted */
  if (newBloomed > 0) {
    garden.pushFeedback(`${newBloomed} 株植物开花了！快去收获吧！`, 'reward');
    playHarvest();
  } else if (plantCount > 0) {
    garden.pushFeedback(
      `${sourceLabel}！${plantCount} 株植物成长 +${bonus}${gm !== 1 ? ` (天气×${gm})` : ''}`,
      'reward',
    );
    playPlant();
  } else {
    garden.pushFeedback(`${sourceLabel}！去种下新的种子吧 🌱`, 'info');
  }

  /* 雷雨天 20% 概率掉落稀有种子（保留既有行为） */
  if (weatherState.current === 'thunderstorm' && Math.random() < 0.2) {
    const rareSeeds = [
      { id: 'seed-rose', name: '玫瑰种子', icon: '🌹' },
      { id: 'seed-cherry', name: '樱花种子', icon: '🌸' },
    ];
    const picked = rareSeeds[Math.floor(Math.random() * rareSeeds.length)];
    garden.addItem({ ...picked, count: 1 });
    garden.pushFeedback(`⛈️ 雷雨掉落了 ${picked.name}！`, 'reward');
  }
}

export function useGardenFeedback(): void {
  const mountedRef = useRef(false);

  useEffect(() => {
    if (mountedRef.current) return; // StrictMode double-mount guard
    mountedRef.current = true;

    const onPomodoro = () => {
      applyCompletionGrowth(POMODORO_GROWTH_BONUS, '番茄钟完成');
      useGoalsStore.getState().markDone('pomodoro');
    };
    const onTask = () => applyCompletionGrowth(TASK_GROWTH_BONUS, '任务完成');

    window.addEventListener('pomodoro-complete', onPomodoro);
    window.addEventListener('task-complete', onTask);
    return () => {
      window.removeEventListener('pomodoro-complete', onPomodoro);
      window.removeEventListener('task-complete', onTask);
      mountedRef.current = false;
    };
  }, []);
}
