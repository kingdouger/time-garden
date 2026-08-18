import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import type { Difficulty } from '@/config/economy';
import { TASK_REWARD, DIFFICULTY_POMODORO_REQ } from '@/config/economy';
import type { GrantResult } from '@/stores/economy';
import { useEconomyStore } from '@/stores/economy';

export type Priority = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  priority: Priority;
  difficulty: Difficulty;
  estimatedPomodoros: number;
  completedPomodoros: number;
  pomodoros?: number;
  completed: boolean;
  rewardClaimed: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface TaskCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
}

const DEFAULT_CATEGORIES: TaskCategory[] = [
  { id: 'work', name: '工作', icon: '💼', color: '#7db4cc' },
  { id: 'study', name: '学习', icon: '📚', color: '#7ba888' },
  { id: 'life', name: '生活', icon: '🏠', color: '#c08858' },
  { id: 'health', name: '健康', icon: '💪', color: '#c87872' },
];

interface TasksState {
  tasks: Task[];
  categories: TaskCategory[];

  addTask: (task: Task) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  addPomodoroToTask: (id: string) => void;
  claimTaskReward: (taskId: string) => GrantResult;
}

const isToday = (dateStr: string): boolean => {
  const today = new Date();
  const date = new Date(dateStr);
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
};

const persistedState = loadState<TasksState>('tasks');

export const useTasksStore = create<TasksState>()((set, get) => ({
  tasks: Array.isArray(persistedState?.tasks) ? persistedState.tasks : [],
  categories: Array.isArray(persistedState?.categories)
    ? persistedState.categories
    : DEFAULT_CATEGORIES,

  addTask: (task: Task) => {
    set((state) => {
      const tasks = [...state.tasks, task];
      const newState = { ...state, tasks };
      saveState('tasks', newState);
      return newState;
    });
  },

  toggleTask: (id: string) => {
    const target = get().tasks.find((t) => t.id === id);
    const willComplete = !!target && !target.completed && !target.rewardClaimed;

    set((state) => {
      const tasks = state.tasks.map((t) => {
        if (t.id !== id) return t;
        // Prevent un-completing if reward already claimed
        if (t.completed && t.rewardClaimed) return t;
        return {
          ...t,
          completed: !t.completed,
          completedAt: !t.completed ? new Date().toISOString() : undefined,
        };
      });
      const newState = { ...state, tasks };
      saveState('tasks', newState);
      return newState;
    });

    // M1: notify the global garden feedback system
    if (willComplete) {
      window.dispatchEvent(
        new CustomEvent('task-complete', { detail: { taskId: id } }),
      );
    }
  },

  deleteTask: (id: string) => {
    set((state) => {
      const tasks = state.tasks.filter((t) => t.id !== id);
      const newState = { ...state, tasks };
      saveState('tasks', newState);
      return newState;
    });
  },

  updateTask: (id: string, patch: Partial<Task>) => {
    set((state) => {
      const tasks = state.tasks.map((t) => {
        if (t.id !== id) return t;
        // If difficulty is being changed, reset pomodoro count (anti-cheat: difficulty is locked)
        if (patch.difficulty && patch.difficulty !== t.difficulty) {
          return { ...t, ...patch, completedPomodoros: 0, pomodoros: 0 };
        }
        return { ...t, ...patch };
      });
      const newState = { ...state, tasks };
      saveState('tasks', newState);
      return newState;
    });
  },

  addPomodoroToTask: (id: string) => {
    set((state) => {
      const tasks = state.tasks.map((t) =>
        t.id === id ? { ...t, pomodoros: (t.pomodoros ?? 0) + 1 } : t
      );
      const newState = { ...state, tasks };
      saveState('tasks', newState);
      return newState;
    });
  },

  claimTaskReward: (taskId: string): GrantResult => {
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) return { ok: false, reason: '任务不存在' };
    if (!task.completed) return { ok: false, reason: '任务尚未完成' };
    if (task.rewardClaimed) return { ok: false, reason: '该任务奖励已领取' };

    // Check pomodoro threshold
    const required = DIFFICULTY_POMODORO_REQ[task.difficulty];
    const actual = task.completedPomodoros || task.pomodoros || 0;
    if (actual < required) {
      return { ok: false, reason: `还需专注 ${required - actual} 个番茄才能领取` };
    }

    // Grant via economy channel
    const reward = TASK_REWARD[task.difficulty];
    const result = useEconomyStore.getState().grantPencils(reward, { kind: 'task', refId: taskId });

    if (result.ok) {
      // Mark as claimed (prevents un-complete and re-claim)
      set((state) => {
        const tasks = state.tasks.map((t) =>
          t.id === taskId ? { ...t, rewardClaimed: true } : t
        );
        const newState = { ...state, tasks };
        saveState('tasks', newState);
        return newState;
      });
    }

    return result;
  },
}));

// Computed-like selectors
export const getTodayTasks = (): Task[] =>
  useTasksStore.getState().tasks.filter((t) => isToday(t.createdAt));

export const getCompletedToday = (): Task[] =>
  useTasksStore.getState().tasks.filter((t) => t.completed && isToday(t.createdAt));

export const getPendingTasks = (): Task[] =>
  useTasksStore.getState().tasks.filter((t) => !t.completed);

export const getCompletedTasks = (): Task[] =>
  useTasksStore.getState().tasks.filter((t) => t.completed);
