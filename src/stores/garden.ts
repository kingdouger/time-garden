import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';

// ─── 本地类型定义 ──────────────────────────────────────────────────────────────
export type PlantType = 'flower' | 'sunflower' | 'tree' | 'rose' | 'tulip' | 'cactus' | 'cherry';
export type BuildingType = 'building' | 'fountain' | 'landmark';
export type GrowthStage = 'seed' | 'sprout' | 'growing' | 'bloomed' | 'withered';

export interface PlantData {
  type: PlantType;
  growth: number;
  maxGrowth: number;
  stage: GrowthStage;
  plantedAt: number;
  watered: boolean;
}

export interface Plot {
  id: number;
  unlocked: boolean;
  plant: PlantData | null;
  building: { type: BuildingType; placedAt: number } | null;
  decoration: DecorationData | null;
  lastWatered: number | null;
  /** Timestamp of last growth event — drives the burst animation (M1) */
  lastGrewAt: number | null;
}

/** Feedback message pushed by the global completion listener (M1) */
export interface GardenFeedback {
  message: string;
  type: 'success' | 'reward' | 'info';
  at: number;
}

export interface DecorationData {
  sculptureId: string;
  name: string;
  icon: string;
  gridW: number;
  gridH: number;
}

export interface InventoryEntry {
  id: string;
  name: string;
  icon: string;
  effectType?: string;
  effectValue?: number;
  count: number;
}

export const PLANT_TYPES: Record<PlantType, { name: string; growTime: number }> = {
  flower: { name: '花朵', growTime: 300 },
  sunflower: { name: '向日葵', growTime: 400 },
  tree: { name: '树木', growTime: 600 },
  rose: { name: '玫瑰', growTime: 500 },
  tulip: { name: '郁金香', growTime: 350 },
  cactus: { name: '仙人掌', growTime: 700 },
  cherry: { name: '樱花', growTime: 550 },
};

export const BUILDING_TYPES: Record<BuildingType, { name: string }> = {
  building: { name: '小屋' },
  fountain: { name: '喷泉' },
  landmark: { name: '地标' },
};

export const GROWTH_STAGES: GrowthStage[] = [
  'seed',
  'sprout',
  'growing',
  'bloomed',
  'withered',
];

/** Maps seed inventory item IDs to the PlantType they produce.
 *  兼容两套 ID 命名：旧版 `*_seed`（商店/初始背包）与新版 `seed-*`（番茄钟奖励/雷雨掉落/市场）。
 */
export const SEED_TO_PLANT: Record<string, PlantType> = {
  sunflower_seed: 'sunflower',
  flower_seed: 'flower',
  rose_seed: 'rose',
  tulip_seed: 'tulip',
  tree_seed: 'tree',
  cactus_seed: 'cactus',
  cherry_seed: 'cherry',
  golden_seed: 'cherry',
  // ── seed-* 别名（番茄钟奖励 / 雷雨掉落 / 市场购买使用此格式）──
  'seed-sunflower': 'sunflower',
  'seed-flower': 'flower',
  'seed-rose': 'rose',
  'seed-tulip': 'tulip',
  'seed-tree': 'tree',
  'seed-cactus': 'cactus',
  'seed-cherry': 'cherry',
};

/** Reverse mapping: PlantType → seed inventory item ID */
export const PLANT_TO_SEED: Record<PlantType, string> = {
  sunflower: 'sunflower_seed',
  flower: 'flower_seed',
  rose: 'rose_seed',
  tulip: 'tulip_seed',
  tree: 'tree_seed',
  cactus: 'cactus_seed',
  cherry: 'cherry_seed',
};

/** PlantType → flower inventory item (harvested bloom) */
export const PLANT_TO_FLOWER: Record<PlantType, { id: string; name: string; icon: string }> = {
  sunflower: { id: 'flower_sunflower', name: '向日葵花', icon: '🌻' },
  flower:    { id: 'flower_flower',    name: '花朵',     icon: '🌸' },
  rose:      { id: 'flower_rose',      name: '玫瑰花',   icon: '🌹' },
  tulip:     { id: 'flower_tulip',     name: '郁金香花', icon: '🌷' },
  tree:      { id: 'flower_tree',      name: '树木',     icon: '🌳' },
  cactus:    { id: 'flower_cactus',    name: '仙人掌',   icon: '🌵' },
  cherry:    { id: 'flower_cherry',    name: '樱花',     icon: '🌸' },
};

/** Icons for each seed type (兼容 `*_seed` 与 `seed-*` 两套 ID) */
export const SEED_ICONS: Record<string, string> = {
  sunflower_seed: '🌻',
  flower_seed: '🌸',
  rose_seed: '🌹',
  tulip_seed: '🌷',
  tree_seed: '🌳',
  cactus_seed: '🌵',
  cherry_seed: '🌸',
  'seed-sunflower': '🌻',
  'seed-flower': '🌸',
  'seed-rose': '🌹',
  'seed-tulip': '🌷',
  'seed-tree': '🌳',
  'seed-cactus': '🌵',
  'seed-cherry': '🌸',
};

/** Coins rewarded per harvested bloomed plant */
export const HARVEST_COIN_REWARD = 5;

/** Starting inventory for new users */
const INITIAL_INVENTORY: Record<string, InventoryEntry> = {
  sunflower_seed: { id: 'sunflower_seed', name: '向日葵种子', icon: '🌻', count: 3 },
  rose_seed: { id: 'rose_seed', name: '玫瑰种子', icon: '🌹', count: 2 },
  tulip_seed: { id: 'tulip_seed', name: '郁金香种子', icon: '🌷', count: 1 },
};

interface GardenState {
  plots: Plot[];
  gardenName: string;
  gardenLevel: number;
  gardenXp: number;
  inventory: Record<string, InventoryEntry>;
  /** M1: how many of the 3×3 starter seed array slots have been lit (0-9) */
  starterLit: number;
  /** M1: latest completion feedback message for GardenView toast display */
  lastFeedback: GardenFeedback | null;

  plant: (plotId: number, plantType: PlantType) => boolean;
  water: (plotId: number) => void;
  waterAll: () => void;
  updateGrowth: (plotId: number, amount: number) => void;
  removePlant: (plotId: number) => void;
  unlockPlot: (plotId: number) => void;
  placeBuilding: (plotId: number, buildingType: BuildingType) => void;
  placeDecoration: (plotId: number, deco: DecorationData) => boolean;
  removeDecoration: (plotId: number) => DecorationData | null;
  getGrowthPercent: (plotId: number) => number;

  addItem: (item: InventoryEntry) => void;
  removeItem: (itemId: string) => void;
  getItemCount: (itemId: string) => number;
  useItem: (itemId: string, plotId?: number) => void;

  harvestBloomed: () => { harvested: number; coins: number };
  /** 单株收获：铲除开花植物，获得花+金币；未开花则仅移除 */
  harvestPlant: (plotId: number) => { harvested: boolean; flowerName?: string; flowerIcon?: string; coins: number; removed: boolean };
  initPlots: () => void;
  /** M1: light up the next slot of the starter seed array (capped at 9) */
  lightNextStarter: () => void;
  /** M1: push a feedback message for toast display */
  pushFeedback: (message: string, type: GardenFeedback['type']) => void;
}

const createInitialPlots = (): Plot[] => {
  const plots: Plot[] = [];
  for (let i = 0; i < 36; i++) {
    plots.push({
      id: i,
      unlocked: i < 9,
      plant: null,
      building: null,
      decoration: null,
      lastWatered: null,
      lastGrewAt: null,
    });
  }
  return plots;
};

const getGrowthStage = (growth: number, maxGrowth: number): GrowthStage => {
  const percent = growth / maxGrowth;
  if (percent <= 0) return 'seed';
  if (percent < 0.25) return 'sprout';
  if (percent < 1) return 'growing';
  return 'bloomed';
};

const persistedState = loadState<GardenState>('garden');

// Migrate old saves: ensure all plots have decoration + lastGrewAt fields
if (persistedState?.plots) {
  persistedState.plots = persistedState.plots.map((p) => ({
    ...p,
    decoration: p.decoration ?? null,
    lastGrewAt: p.lastGrewAt ?? null,
  }));
}

export const useGardenStore = create<GardenState>()((set, get) => ({
  plots: persistedState?.plots ?? createInitialPlots(),
  gardenName: persistedState?.gardenName ?? '我的花园',
  gardenLevel: persistedState?.gardenLevel ?? 1,
  gardenXp: persistedState?.gardenXp ?? 0,
  inventory: persistedState?.inventory ?? { ...INITIAL_INVENTORY },
  starterLit: persistedState?.starterLit ?? 0,
  lastFeedback: null,

  plant: (plotId: number, plantType: PlantType) => {
    const seedId = PLANT_TO_SEED[plantType];
    const currentInventory = get().inventory;
    if (!currentInventory[seedId] || currentInventory[seedId].count <= 0) return false;

    let planted = false;
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot || !plot.unlocked || plot.plant || plot.building) return state;

      const plantInfo = PLANT_TYPES[plantType];
      plots[plotId] = {
        ...plot,
        plant: {
          type: plantType,
          growth: 0,
          maxGrowth: plantInfo.growTime,
          stage: 'seed',
          plantedAt: Date.now(),
          watered: false,
        },
      };

      // Consume one seed from inventory
      const inventory = { ...state.inventory };
      if (inventory[seedId].count <= 1) {
        delete inventory[seedId];
      } else {
        inventory[seedId] = { ...inventory[seedId], count: inventory[seedId].count - 1 };
      }

      const newState = { ...state, plots, inventory };
      saveState('garden', newState);
      planted = true;
      return newState;
    });
    return planted;
  },

  water: (plotId: number) => {
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot?.plant) return state;

      plots[plotId] = {
        ...plot,
        plant: {
          ...plot.plant,
          watered: true,
        },
        lastWatered: Date.now(),
      };

      const newState = { ...state, plots };
      saveState('garden', newState);
      return newState;
    });
  },

  waterAll: () => {
    const { plots, updateGrowth } = get();
    plots.forEach((plot, idx) => {
      if (plot.plant && plot.plant.stage !== 'bloomed') {
        updateGrowth(idx, 10);
      }
    });
    // Also mark all as watered
    set((state) => {
      const plots = state.plots.map((plot) => {
        if (!plot.plant) return plot;
        return { ...plot, watered: true, lastWatered: Date.now() };
      });
      const newState = { ...state, plots };
      saveState('garden', newState);
      return newState;
    });
  },

  updateGrowth: (plotId: number, amount: number) => {
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot?.plant) return state;

      const newGrowth = Math.min(plot.plant.growth + amount, plot.plant.maxGrowth);
      if (newGrowth === plot.plant.growth) return state; // already maxed — no burst
      const stage = getGrowthStage(newGrowth, plot.plant.maxGrowth);

      plots[plotId] = {
        ...plot,
        lastGrewAt: Date.now(),
        plant: {
          ...plot.plant,
          growth: newGrowth,
          stage,
        },
      };

      const newState = { ...state, plots };
      saveState('garden', newState);
      return newState;
    });
  },

  removePlant: (plotId: number) => {
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot) return state;

      plots[plotId] = {
        ...plot,
        plant: null,
        lastWatered: null,
      };

      const newState = { ...state, plots };
      saveState('garden', newState);
      return newState;
    });
  },

  unlockPlot: (plotId: number) => {
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot || plot.unlocked) return state;

      plots[plotId] = { ...plot, unlocked: true };

      const newState = { ...state, plots };
      saveState('garden', newState);
      return newState;
    });
  },

  placeBuilding: (plotId: number, buildingType: BuildingType) => {
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot || !plot.unlocked || plot.plant) return state;

      plots[plotId] = {
        ...plot,
        building: {
          type: buildingType,
          placedAt: Date.now(),
        },
      };

      const newState = { ...state, plots };
      saveState('garden', newState);
      return newState;
    });
  },

  placeDecoration: (plotId: number, deco: DecorationData) => {
    let success = false;
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot || !plot.unlocked || plot.plant || plot.building || plot.decoration) return state;

      // Check adjacent plots for multi-grid sculptures
      const col = plotId % 6;
      const row = Math.floor(plotId / 6);
      for (let dr = 0; dr < deco.gridH; dr++) {
        for (let dc = 0; dc < deco.gridW; dc++) {
          // 边界检查：列不能越出右边缘（防止多格雕塑"换行"摆到下一行）
          if (col + dc >= 6) return state;
          const adjIdx = (row + dr) * 6 + (col + dc);
          if (adjIdx >= 36) return state;
          const adj = plots[adjIdx];
          if (!adj || !adj.unlocked || adj.plant || adj.building || adj.decoration) return state;
        }
      }

      // Place on main plot
      plots[plotId] = { ...plot, decoration: deco };
      // Mark adjacent plots as occupied (store reference to main plot)
      for (let dr = 0; dr < deco.gridH; dr++) {
        for (let dc = 0; dc < deco.gridW; dc++) {
          if (dr === 0 && dc === 0) continue;
          const adjIdx = (row + dr) * 6 + (col + dc);
          plots[adjIdx] = {
            ...plots[adjIdx],
            decoration: { sculptureId: `occupied-by-${plotId}`, name: '', icon: '', gridW: 0, gridH: 0 },
          };
        }
      }

      const newState = { ...state, plots };
      saveState('garden', newState);
      success = true;
      return newState;
    });
    return success;
  },

  removeDecoration: (plotId: number) => {
    let removed: DecorationData | null = null;
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot?.decoration) return state;

      removed = plot.decoration;
      const isOccupied = removed.sculptureId.startsWith('occupied-by-');

      if (isOccupied) {
        // This is an adjacent cell; find the main plot
        const mainId = Number(removed.sculptureId.replace('occupied-by-', ''));
        const mainPlot = plots[mainId];
        if (mainPlot?.decoration) {
          const mainDeco = mainPlot.decoration;
          const mainCol = mainId % 6;
          const mainRow = Math.floor(mainId / 6);
          // Clear all cells occupied by this sculpture
          for (let dr = 0; dr < mainDeco.gridH; dr++) {
            for (let dc = 0; dc < mainDeco.gridW; dc++) {
              const adjIdx = (mainRow + dr) * 6 + (mainCol + dc);
              if (adjIdx < 36) plots[adjIdx] = { ...plots[adjIdx], decoration: null };
            }
          }
          removed = mainDeco;
        }
      } else {
        // Main plot; clear adjacent cells too
        const col = plotId % 6;
        const row = Math.floor(plotId / 6);
        plots[plotId] = { ...plot, decoration: null };
        for (let dr = 0; dr < (removed?.gridH ?? 1); dr++) {
          for (let dc = 0; dc < (removed?.gridW ?? 1); dc++) {
            if (dr === 0 && dc === 0) continue;
            const adjIdx = (row + dr) * 6 + (col + dc);
            if (adjIdx < 36) plots[adjIdx] = { ...plots[adjIdx], decoration: null };
          }
        }
      }

      const newState = { ...state, plots };
      saveState('garden', newState);
      return newState;
    });
    return removed;
  },

  getGrowthPercent: (plotId: number) => {
    const plot = get().plots[plotId];
    if (!plot?.plant) return 0;
    return Math.min(plot.plant.growth / plot.plant.maxGrowth, 1);
  },

  addItem: (item: InventoryEntry) => {
    set((state) => {
      const inventory = { ...state.inventory };
      if (inventory[item.id]) {
        inventory[item.id] = {
          ...inventory[item.id],
          count: inventory[item.id].count + item.count,
        };
      } else {
        inventory[item.id] = { ...item };
      }

      const newState = { ...state, inventory };
      saveState('garden', newState);
      return newState;
    });
  },

  removeItem: (itemId: string) => {
    set((state) => {
      const inventory = { ...state.inventory };
      if (!inventory[itemId]) return state;

      if (inventory[itemId].count <= 1) {
        delete inventory[itemId];
      } else {
        inventory[itemId] = {
          ...inventory[itemId],
          count: inventory[itemId].count - 1,
        };
      }

      const newState = { ...state, inventory };
      saveState('garden', newState);
      return newState;
    });
  },

  getItemCount: (itemId: string) => {
    return get().inventory[itemId]?.count ?? 0;
  },

  useItem: (itemId: string, plotId?: number) => {
    const state = get();
    const item = state.inventory[itemId];
    if (!item || item.count <= 0) return;

    if (item.effectType === 'growth') {
      if (plotId !== undefined) {
        // 目标地块生效
        const plot = state.plots[plotId];
        if (plot?.plant && plot.plant.stage !== 'bloomed') {
          state.updateGrowth(plotId, item.effectValue ?? 50);
        }
      } else {
        // 无目标 → 全园生效（兼容商店背包使用路径）
        state.plots.forEach((plot, idx) => {
          if (plot.plant && plot.plant.stage !== 'bloomed') {
            state.updateGrowth(idx, item.effectValue ?? 50);
          }
        });
      }
    }

    if (item.effectType === 'instant') {
      if (plotId !== undefined) {
        // 目标地块立即成熟
        const plot = state.plots[plotId];
        if (plot?.plant && plot.plant.stage !== 'bloomed') {
          state.updateGrowth(plotId, plot.plant.maxGrowth);
        }
      } else {
        // 无目标 → 全园所有未开花植物立即成熟
        state.plots.forEach((plot, idx) => {
          if (plot.plant && plot.plant.stage !== 'bloomed') {
            state.updateGrowth(idx, plot.plant.maxGrowth);
          }
        });
      }
    }

    set((s) => {
      const inventory = { ...s.inventory };
      if (inventory[itemId].count <= 1) {
        delete inventory[itemId];
      } else {
        inventory[itemId] = {
          ...inventory[itemId],
          count: inventory[itemId].count - 1,
        };
      }

      const newState = { ...s, inventory };
      saveState('garden', newState);
      return newState;
    });
  },

  harvestBloomed: () => {
    let harvested = 0;
    let coins = 0;
    set((state) => {
      const plots = [...state.plots];
      const inventory = { ...state.inventory };

      for (let i = 0; i < plots.length; i++) {
        const plot = plots[i];
        if (plot.plant && plot.plant.stage === 'bloomed') {
          harvested++;
          coins += HARVEST_COIN_REWARD;

          // Add the harvested seed back to inventory (count +1)
          const seedId = PLANT_TO_SEED[plot.plant.type];
          const plantInfo = PLANT_TYPES[plot.plant.type];
          if (inventory[seedId]) {
            inventory[seedId] = {
              ...inventory[seedId],
              count: inventory[seedId].count + 1,
            };
          } else {
            inventory[seedId] = {
              id: seedId,
              name: `${plantInfo.name}种子`,
              icon: SEED_ICONS[seedId] ?? '🌱',
              count: 1,
            };
          }

          plots[i] = { ...plot, plant: null, lastWatered: null };
        }
      }

      const xpGained = harvested * 10;
      const newState = { ...state, plots, inventory, gardenXp: state.gardenXp + xpGained };
      saveState('garden', newState);
      return newState;
    });
    return { harvested, coins };
  },

  harvestPlant: (plotId: number) => {
    let result: { harvested: boolean; flowerName?: string; flowerIcon?: string; coins: number; removed: boolean } = { harvested: false, coins: 0, removed: false };
    set((state) => {
      const plots = [...state.plots];
      const plot = plots[plotId];
      if (!plot?.plant) return state;

      const isBloomed = plot.plant.stage === 'bloomed';
      const inventory = { ...state.inventory };

      if (isBloomed) {
        // 开花植物：获得花 + 金币
        const flowerInfo = PLANT_TO_FLOWER[plot.plant.type];
        result = { harvested: true, flowerName: flowerInfo.name, flowerIcon: flowerInfo.icon, coins: HARVEST_COIN_REWARD, removed: true };

        // 添加花到背包
        if (inventory[flowerInfo.id]) {
          inventory[flowerInfo.id] = { ...inventory[flowerInfo.id], count: inventory[flowerInfo.id].count + 1 };
        } else {
          inventory[flowerInfo.id] = { id: flowerInfo.id, name: flowerInfo.name, icon: flowerInfo.icon, count: 1 };
        }
      } else {
        // 未开花：仅移除，无奖励
        result = { harvested: false, coins: 0, removed: true };
      }

      plots[plotId] = { ...plot, plant: null, lastWatered: null };
      const xpGained = isBloomed ? 10 : 0;
      const newState = { ...state, plots, inventory, gardenXp: state.gardenXp + xpGained };
      saveState('garden', newState);
      return newState;
    });
    return result;
  },

  initPlots: () => {
    const newState = { ...get(), plots: createInitialPlots() };
    saveState('garden', newState);
    set(newState);
  },

  /* ── M1: starter seed array — light next slot per completion (max 9) ── */
  lightNextStarter: () => {
    const { starterLit } = get();
    if (starterLit >= 9) return;
    set((state) => {
      const newState = { ...state, starterLit: state.starterLit + 1 };
      saveState('garden', newState);
      return newState;
    });
  },

  /* ── M1: push feedback message (not persisted — transient UI state) ── */
  pushFeedback: (message: string, type: GardenFeedback['type']) => {
    set((state) => ({
      ...state,
      lastFeedback: { message, type, at: Date.now() },
    }));
  },
}));
