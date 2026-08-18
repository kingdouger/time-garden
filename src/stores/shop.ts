import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import { useCurrencyStore } from './currency';
import { useGardenStore } from './garden';

export type ShopCategory = 'fertilizer' | 'seed' | 'tool' | 'deco';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface PurchaseRecord {
  id: string;
  itemId: string;
  itemName: string;
  itemIcon?: string;
  price: number;
  timestamp: string;
}

export const CATEGORIES: { id: ShopCategory; name: string; icon: string }[] = [
  { id: 'fertilizer', name: '肥料', icon: '🧪' },
  { id: 'seed', name: '种子', icon: '🌱' },
  { id: 'tool', name: '工具', icon: '🔧' },
  { id: 'deco', name: '装饰', icon: '🎨' },
];

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#9CA3AF',
  rare: '#3B82F6',
  epic: '#A855F7',
  legendary: '#F59E0B',
};

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: ShopCategory;
  rarity: Rarity;
  icon: string;
  effectType?: string;
  effectValue?: number;
}

export const ITEMS: ShopItem[] = [
  // Fertilizers
  { id: 'fert-1', name: '普通肥料', description: '加速植物生长50点', price: 30, category: 'fertilizer', rarity: 'common', icon: '🧪', effectType: 'growth', effectValue: 50 },
  { id: 'fert-2', name: '高级肥料', description: '加速植物生长150点', price: 80, category: 'fertilizer', rarity: 'rare', icon: '⚗️', effectType: 'growth', effectValue: 150 },
  { id: 'fert-3', name: '魔法肥料', description: '加速植物生长300点', price: 200, category: 'fertilizer', rarity: 'epic', icon: '✨', effectType: 'growth', effectValue: 300 },

  // Seeds (IDs match garden store PLANT_TO_SEED mapping)
  { id: 'sunflower_seed', name: '向日葵种子', description: '种下灿烂的向日葵', price: 10, category: 'seed', rarity: 'common', icon: '🌻' },
  { id: 'flower_seed', name: '花朵种子', description: '种下可爱的小花', price: 10, category: 'seed', rarity: 'common', icon: '🌸' },
  { id: 'tulip_seed', name: '郁金香种子', description: '种下优雅的郁金香', price: 15, category: 'seed', rarity: 'common', icon: '🌷' },
  { id: 'rose_seed', name: '玫瑰种子', description: '种下浪漫的玫瑰', price: 20, category: 'seed', rarity: 'common', icon: '🌹' },
  { id: 'cherry_seed', name: '樱花种子', description: '种下梦幻的樱花', price: 30, category: 'seed', rarity: 'rare', icon: '🌸' },
  { id: 'tree_seed', name: '树木种子', description: '种下高大的树木', price: 35, category: 'seed', rarity: 'rare', icon: '🌳' },
  { id: 'cactus_seed', name: '仙人掌种子', description: '种下坚韧的仙人掌', price: 40, category: 'seed', rarity: 'rare', icon: '🌵' },
  { id: 'golden_seed', name: '传说种子', description: '神秘的传说级种子', price: 50, category: 'seed', rarity: 'epic', icon: '🌺' },

  // Tools
  { id: 'tool-1', name: '金色水壶', description: '浇水效率提升2倍', price: 150, category: 'tool', rarity: 'rare', icon: '🚿' },
  { id: 'tool-2', name: '魔法剪刀', description: '收获时额外获得奖励', price: 250, category: 'tool', rarity: 'epic', icon: '✂️' },
  { id: 'tool-3', name: '时光沙漏', description: '立即完成一株植物生长', price: 800, category: 'tool', rarity: 'legendary', icon: '⏳', effectType: 'instant', effectValue: 1 },

  // Decorations
  { id: 'deco-1', name: '小栅栏', description: '可爱的花园栅栏', price: 40, category: 'deco', rarity: 'common', icon: '🏗️' },
  { id: 'deco-2', name: '花园灯', description: '照亮你的花园', price: 100, category: 'deco', rarity: 'rare', icon: '🏮' },
  { id: 'deco-3', name: '蝴蝶雕像', description: '吸引蝴蝶来访', price: 300, category: 'deco', rarity: 'epic', icon: '🦋' },
  { id: 'deco-4', name: '彩虹拱门', description: '花园中最耀眼的装饰', price: 1000, category: 'deco', rarity: 'legendary', icon: '🌈' },
];

interface ShopState {
  purchaseHistory: PurchaseRecord[];

  getItemsByCategory: (categoryId: ShopCategory) => ShopItem[];
  getItemById: (itemId: string) => ShopItem | undefined;
  purchase: (itemId: string) => boolean;
}

const persistedState = loadState<ShopState>('shop');

export const useShopStore = create<ShopState>()((set, get) => ({
  purchaseHistory: persistedState?.purchaseHistory ?? [],

  getItemsByCategory: (categoryId: ShopCategory) => {
    return ITEMS.filter((item) => item.category === categoryId);
  },

  getItemById: (itemId: string) => {
    return ITEMS.find((item) => item.id === itemId);
  },

  purchase: (itemId: string) => {
    const item = get().getItemById(itemId);
    if (!item) return false;

    const currencyStore = useCurrencyStore.getState();
    if (!currencyStore.canAfford(item.price)) return false;

    const success = currencyStore.spendTimeCoins(item.price, `购买商品: ${item.name}`);
    if (!success) return false;

    // Add item to garden inventory
    const gardenStore = useGardenStore.getState();
    gardenStore.addItem({
      id: item.id,
      name: item.name,
      count: 1,
      icon: item.icon,
      effectType: item.effectType,
      effectValue: item.effectValue,
    });

    // Record purchase
    const record: PurchaseRecord = {
      id: `purchase-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      itemId: item.id,
      itemName: item.name,
      price: item.price,
      timestamp: new Date().toISOString(),
    };

    set((state) => {
      const purchaseHistory = [record, ...state.purchaseHistory];
      const newState = { ...state, purchaseHistory };
      saveState('shop', newState);
      return newState;
    });

    return true;
  },
}));
