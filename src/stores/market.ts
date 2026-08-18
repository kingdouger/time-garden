/**
 * 美好时光 — 玩家交易市场 Store
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import type { Rarity } from '@/stores/shop';
import { useCurrencyStore } from '@/stores/currency';
import { useGardenStore, SEED_TO_PLANT } from '@/stores/garden';
import { useCarvingStore } from '@/stores/carving';
import { MOCK_USERS } from '@/stores/social';
import { ITEMS } from '@/stores/shop';
import { useUserStore } from '@/stores/user';

/* ── Types ── */
export type TradeItemType = 'seed' | 'fruit' | 'item' | 'sculpture';
export type TradeStatus = 'on_sale' | 'sold' | 'expired';

export interface MarketListing {
  id: string;
  itemType: TradeItemType;
  itemId: string;
  itemName: string;
  itemIcon: string;
  rarity?: Rarity;
  quantity: number;
  price: number;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  listedAt: number;
  expiresAt: number;
  status: TradeStatus;
}

export interface OrderRecord {
  id: string;
  listingId: string;
  itemName: string;
  itemIcon: string;
  price: number;
  at: number;
}

/* ── Constants ── */
const LISTING_DURATION_MS = 24 * 60 * 60 * 1000; // 24h
const LISTING_FEE_RATE = 0.05; // 5% 手续费

/* ── Helpers ── */
function genListingId(): string {
  return `lst-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
function genOrderId(): string {
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ── Mock market generation ── */
function generateMockListings(): MarketListing[] {
  const sellers = MOCK_USERS.slice(0, 8);
  const listings: MarketListing[] = [];

  // 种子
  const seedItems = [
    { id: 'seed-sunflower', name: '向日葵种子', icon: '🌻', rarity: 'common' as Rarity },
    { id: 'seed-rose', name: '玫瑰种子', icon: '🌹', rarity: 'rare' as Rarity },
    { id: 'seed-tulip', name: '郁金香种子', icon: '🌷', rarity: 'common' as Rarity },
    { id: 'seed-cherry', name: '樱花种子', icon: '🌸', rarity: 'rare' as Rarity },
  ];
  for (let i = 0; i < 5; i++) {
    const seed = seedItems[i % seedItems.length];
    const seller = sellers[i % sellers.length];
    const basePrice = seed.rarity === 'rare' ? 15 : 8;
    const price = Math.round(basePrice * (0.7 + Math.random() * 0.6));
    listings.push({
      id: genListingId(),
      itemType: 'seed',
      itemId: seed.id,
      itemName: seed.name,
      itemIcon: seed.icon,
      rarity: seed.rarity,
      quantity: 1 + Math.floor(Math.random() * 3),
      price,
      sellerId: seller.id,
      sellerName: seller.name,
      sellerAvatar: seller.avatar,
      listedAt: Date.now() - Math.random() * 12 * 3600 * 1000,
      expiresAt: Date.now() + LISTING_DURATION_MS,
      status: 'on_sale',
    });
  }

  // 道具
  const shopItems = ITEMS.filter((it) => it.category === 'tool' || it.category === 'fertilizer');
  for (let i = 0; i < 4; i++) {
    const item = shopItems[i % shopItems.length];
    const seller = sellers[(i + 3) % sellers.length];
    listings.push({
      id: genListingId(),
      itemType: 'item',
      itemId: item.id,
      itemName: item.name,
      itemIcon: item.icon,
      rarity: item.rarity,
      quantity: 1,
      price: Math.round(item.price * (0.8 + Math.random() * 0.4)),
      sellerId: seller.id,
      sellerName: seller.name,
      sellerAvatar: seller.avatar,
      listedAt: Date.now() - Math.random() * 8 * 3600 * 1000,
      expiresAt: Date.now() + LISTING_DURATION_MS,
      status: 'on_sale',
    });
  }

  // 雕塑
  const mockSculptures = [
    { name: '呆萌小猫', icon: '🐱', rarity: 'common' as Rarity },
    { name: '灵狐仙子', icon: '🦊', rarity: 'epic' as Rarity },
    { name: '优雅仙鹤', icon: '🦢', rarity: 'legendary' as Rarity },
  ];
  for (let i = 0; i < 3; i++) {
    const sc = mockSculptures[i];
    const seller = sellers[(i + 5) % sellers.length];
    const prices = { common: 20, rare: 50, epic: 120, legendary: 350 };
    listings.push({
      id: genListingId(),
      itemType: 'sculpture',
      itemId: `mock-sc-${i}`,
      itemName: sc.name,
      itemIcon: sc.icon,
      rarity: sc.rarity,
      quantity: 1,
      price: prices[sc.rarity] + Math.floor(Math.random() * 20),
      sellerId: seller.id,
      sellerName: seller.name,
      sellerAvatar: seller.avatar,
      listedAt: Date.now() - Math.random() * 6 * 3600 * 1000,
      expiresAt: Date.now() + LISTING_DURATION_MS,
      status: 'on_sale',
    });
  }

  return listings;
}

/* ── State ── */
interface MarketState {
  listings: MarketListing[];
  myOrders: OrderRecord[];
  initialized: boolean;

  getListings: (filter?: { itemType?: TradeItemType; keyword?: string }) => MarketListing[];
  listItem: (input: Omit<MarketListing, 'id' | 'listedAt' | 'expiresAt' | 'status' | 'sellerId' | 'sellerName' | 'sellerAvatar'>) => boolean;
  buyItem: (listingId: string) => boolean;
  cancelListing: (listingId: string) => void;
  refreshExpired: () => void;
  initMarket: () => void;
}

const persisted = loadState<MarketState>('market');

export const useMarketStore = create<MarketState>((set, get) => ({
  listings: persisted?.listings ?? [],
  myOrders: persisted?.myOrders ?? [],
  initialized: persisted?.initialized ?? false,

  initMarket: () => {
    if (get().initialized) return;
    const mockListings = generateMockListings();
    set({ listings: mockListings, initialized: true });
  },

  getListings: (filter) => {
    let result = get().listings.filter((l) => l.status === 'on_sale');
    if (filter?.itemType) result = result.filter((l) => l.itemType === filter.itemType);
    if (filter?.keyword) {
      const kw = filter.keyword.toLowerCase();
      result = result.filter((l) => l.itemName.toLowerCase().includes(kw) || l.sellerName.toLowerCase().includes(kw));
    }
    return result.sort((a, b) => b.listedAt - a.listedAt);
  },

  listItem: (input) => {
    const user = useUserStore.getState();
    const listing: MarketListing = {
      ...input,
      id: genListingId(),
      listedAt: Date.now(),
      expiresAt: Date.now() + LISTING_DURATION_MS,
      status: 'on_sale',
      sellerId: 'self',
      sellerName: user.name,
      sellerAvatar: user.avatar,
    };
    set((s) => ({ listings: [...s.listings, listing] }));
    return true;
  },

  buyItem: (listingId) => {
    const state = get();
    const listing = state.listings.find((l) => l.id === listingId);
    if (!listing || listing.status !== 'on_sale') return false;

    const currencyStore = useCurrencyStore.getState();
    if (!currencyStore.canAfford(listing.price)) return false;

    // 扣款
    const ok = currencyStore.spendTimeCoins(listing.price, `在美好时光购买: ${listing.itemName}`);
    if (!ok) return false;

    // 物品进对应容器
    if (listing.itemType === 'seed') {
      const gardenStore = useGardenStore.getState();
      // addItem 内部会把传入 count 累加到现有数量，因此这里只传本次购买数量
      gardenStore.addItem({ id: listing.itemId, name: listing.itemName, icon: listing.itemIcon, count: listing.quantity });
    } else if (listing.itemType === 'sculpture') {
      // 雕塑进 carving store
      const carvingStore = useCarvingStore.getState();
      carvingStore.addSculpture({
        id: listing.itemId,
        type: 'deco',
        name: listing.itemName,
        icon: listing.itemIcon,
        rarity: listing.rarity ?? 'common',
        gridW: 1,
        gridH: 1,
        source: 'random',
        createdAt: Date.now(),
      });
    } else if (listing.itemType === 'item') {
      const gardenStore = useGardenStore.getState();
      gardenStore.addItem({ id: listing.itemId, name: listing.itemName, icon: listing.itemIcon, count: listing.quantity });
    }

    // 标记售出 + 记录订单
    const order: OrderRecord = {
      id: genOrderId(),
      listingId: listing.id,
      itemName: listing.itemName,
      itemIcon: listing.itemIcon,
      price: listing.price,
      at: Date.now(),
    };

    set((s) => ({
      listings: s.listings.map((l) => l.id === listingId ? { ...l, status: 'sold' as TradeStatus } : l),
      myOrders: [...s.myOrders, order],
    }));

    return true;
  },

  cancelListing: (listingId) => {
    set((s) => ({
      listings: s.listings.map((l) => l.id === listingId ? { ...l, status: 'expired' as TradeStatus } : l),
    }));
  },

  refreshExpired: () => {
    const now = Date.now();
    set((s) => {
      const updated = s.listings.map((l) => {
        if (l.status === 'on_sale' && l.expiresAt < now) return { ...l, status: 'expired' as TradeStatus };
        return l;
      });
      // 补充新的模拟条目保持市场活跃
      const onSaleCount = updated.filter((l) => l.status === 'on_sale').length;
      let newListings = updated;
      if (onSaleCount < 8) {
        const newMocks = generateMockListings().slice(0, 12 - onSaleCount);
        newListings = [...updated, ...newMocks];
      }
      return { listings: newListings };
    });
  },
}));

/* ── 持久化 ── */
useMarketStore.subscribe((state) => {
  saveState('market', {
    listings: state.listings,
    myOrders: state.myOrders,
    initialized: state.initialized,
  });
});

export { LISTING_FEE_RATE, LISTING_DURATION_MS };
