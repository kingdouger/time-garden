/**
 * 美好时光 — 玩家交易市场页面
 * 路由: /market
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useCurrencyStore } from '@/stores/currency';
import { useGardenStore, SEED_TO_PLANT } from '@/stores/garden';
import { useCarvingStore } from '@/stores/carving';
import {
  useMarketStore,
  type TradeItemType,
  type MarketListing,
  LISTING_FEE_RATE,
} from '@/stores/market';
import type { Rarity } from '@/stores/shop';
import { SCULPTURE_SELL_PRICE } from '@/data/sculptures';
import AnimatedNumber from '@/components/motion/AnimatedNumber';

/* ── Rarity helpers ── */
const RARITY_TAG_CLASS: Record<Rarity, string> = {
  common: 'tag', rare: 'tag tag-blue', epic: 'tag tag-purple', legendary: 'tag tag-gold',
};
const RARITY_LABEL: Record<Rarity, string> = {
  common: '普通', rare: '稀有', epic: '史诗', legendary: '传说',
};

const TYPE_LABELS: Record<TradeItemType, string> = {
  seed: '种子', fruit: '果实', item: '道具', sculpture: '雕塑',
};

/* ── Toast ── */
interface ToastItem { id: number; message: string; type: 'reward' | 'success' | 'error' | 'info' }
let toastId = 0;

type Tab = 'browse' | 'sell' | 'orders';

export default function MarketView() {
  /* ── Store hooks ── */
  const balance = useCurrencyStore((s) => s.balance);
  const inventory = useGardenStore((s) => s.inventory);
  const removeItem = useGardenStore((s) => s.removeItem);
  const sculptures = useCarvingStore((s) => s.sculptures);
  const removeSculpture = useCarvingStore((s) => s.removeSculpture);

  const {
    listings, myOrders, initialized,
    getListings, listItem, buyItem, cancelListing, refreshExpired, initMarket,
  } = useMarketStore();

  /* ── Local state ── */
  const [tab, setTab] = useState<Tab>('browse');
  const [typeFilter, setTypeFilter] = useState<TradeItemType | ''>('');
  const [keyword, setKeyword] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // 上架表单
  const [sellItemType, setSellItemType] = useState<TradeItemType>('seed');
  const [sellItemId, setSellItemId] = useState('');
  const [sellPrice, setSellPrice] = useState(10);
  const [sellQuantity, setSellQuantity] = useState(1);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = ++toastId;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => setToasts((prev) => prev.slice(1)), 2800);
    return () => clearTimeout(timer);
  }, [toasts]);

  /* ── Init market on first visit ── */
  useEffect(() => {
    initMarket();
    refreshExpired();
  }, [initMarket, refreshExpired]);

  /* ── Filtered & sorted listings ── */
  const filteredListings = useMemo(() => {
    let result = getListings(typeFilter ? { itemType: typeFilter, keyword: keyword || undefined } : { keyword: keyword || undefined });
    if (sortBy === 'price-asc') result = [...result].sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') result = [...result].sort((a, b) => b.price - a.price);
    return result;
  }, [getListings, typeFilter, keyword, sortBy]);

  /* ── My active listings ── */
  const myListings = useMemo(
    () => listings.filter((l) => l.sellerId === 'self' && l.status === 'on_sale'),
    [listings]
  );

  /* ── Available items to sell ── */
  const sellableItems = useMemo(() => {
    if (sellItemType === 'seed') {
      // 可种植种子 = ID 在 SEED_TO_PLANT 中（兼容 *_seed 与 seed-* 两种格式）
      return Object.values(inventory).filter((e) => e.id in SEED_TO_PLANT && e.count > 0);
    }
    if (sellItemType === 'item') {
      // 道具 = 不在种子映射中的物品
      return Object.values(inventory).filter((e) => !(e.id in SEED_TO_PLANT) && e.count > 0);
    }
    if (sellItemType === 'sculpture') {
      return sculptures.map((s) => ({ id: s.id, name: s.name, icon: s.icon, count: 1, rarity: s.rarity }));
    }
    return [];
  }, [sellItemType, inventory, sculptures]);

  /* ── Handlers ── */
  const handleBuy = useCallback((listing: MarketListing) => {
    const ok = buyItem(listing.id);
    if (ok) {
      showToast(`🎉 购买成功：${listing.itemName}`, 'reward');
    } else {
      showToast('时间铅笔不足，购买失败', 'error');
    }
  }, [buyItem, showToast]);

  const handleCancelListing = useCallback((listing: MarketListing) => {
    cancelListing(listing.id);
    showToast(`已下架：${listing.itemName}`, 'info');
  }, [cancelListing, showToast]);

  const handleListForSale = useCallback(() => {
    if (!sellItemId) { showToast('请选择要出售的物品', 'error'); return; }
    if (sellPrice <= 0) { showToast('价格必须大于 0', 'error'); return; }

    const item = sellableItems.find((e) => e.id === sellItemId);
    if (!item) { showToast('物品不存在', 'error'); return; }

    // 从背包扣除
    if (sellItemType === 'sculpture') {
      removeSculpture(sellItemId);
    } else {
      // Verify item exists before removing
      const entry = inventory[sellItemId];
      if (!entry || entry.count <= 0) { showToast('物品不足', 'error'); return; }
      removeItem(sellItemId);
    }

    const rarity = 'rarity' in item ? (item as any).rarity : undefined;
    const success = listItem({
      itemType: sellItemType,
      itemId: sellItemId,
      itemName: item.name,
      itemIcon: item.icon,
      rarity,
      quantity: sellItemType === 'sculpture' ? 1 : sellQuantity,
      price: sellPrice,
    });

    if (success) {
      showToast(`📤 已上架：${item.name}，售价 ${sellPrice} ✏️`, 'success');
      setSellItemId('');
    } else {
      showToast('上架失败', 'error');
    }
  }, [sellItemId, sellPrice, sellQuantity, sellItemType, sellableItems, removeItem, removeSculpture, listItem, showToast]);

  /* ── Tab labels ── */
  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'browse', label: '逛市场', icon: '🛍️' },
    { key: 'sell', label: '我的出售', icon: '📤' },
    { key: 'orders', label: '购买记录', icon: '📜' },
  ];

  const typeFilters: { value: TradeItemType | ''; label: string }[] = [
    { value: '', label: '全部' },
    { value: 'seed', label: '🌱 种子' },
    { value: 'fruit', label: '🍎 果实' },
    { value: 'item', label: '🔧 道具' },
    { value: 'sculpture', label: '🗿 雕塑' },
  ];

  return (
    <div className="page-container animate-fadeInUp">
      <h1 className="page-title">💱 美好时光</h1>
      <p className="page-subtitle">
        玩家交易市场 · 我的时间铅笔：
        <span style={{ color: 'var(--color-accent)', fontWeight: 700 }}>
          <AnimatedNumber value={balance} /> 🖊️
        </span>
      </p>

      {/* ── Nearest goal banner (M2) ── */}
      {(() => {
        const unaffordable = filteredListings.filter((l) => l.price > balance);
        if (unaffordable.length === 0) return null;
        const nearest = [...unaffordable].sort((a, b) => a.price - b.price)[0];
        return (
          <div
            className="saving-goal-banner animate-fadeInUp"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 16px',
              marginBottom: 'var(--space-lg)',
              background: 'linear-gradient(90deg, #fdf6ec, #fef9f0)',
              border: '1px solid #f0e2c8',
              borderRadius: '12px',
              fontSize: '0.85rem',
              color: '#7a6c5c',
            }}
          >
            <span style={{ fontSize: '1.3rem' }}>🎯</span>
            <span>
              距解锁 <strong style={{ color: '#4e4238' }}>{nearest.itemIcon} {nearest.itemName}</strong> 还差{' '}
              <strong style={{ color: '#c08858' }}>{nearest.price - balance} 铅笔</strong>
            </span>
          </div>
        );
      })()}

      {/* ── Tab bar ── */}
      <div style={{ display: 'flex', gap: 'var(--space-sm)', marginBottom: 'var(--space-lg)' }}>
        {tabs.map((t) => (
          <button key={t.key} className={`btn ${tab === t.key ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab(t.key)}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* ================================================================ */}
      {/*  BROWSE TAB                                                      */}
      {/* ================================================================ */}
      {tab === 'browse' && (
        <>
          {/* Filters */}
          <div style={{ display: 'flex', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)', flexWrap: 'wrap', alignItems: 'center' }}>
            {typeFilters.map((f) => (
              <button
                key={f.value}
                className={`btn btn-sm ${typeFilter === f.value ? 'btn-accent' : 'btn-outline'}`}
                onClick={() => setTypeFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
            <input
              type="text"
              className="input-field"
              placeholder="搜索物品或卖家..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ flex: 1, minWidth: 160, maxWidth: 280 }}
            />
            <select
              className="input-field"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              style={{ maxWidth: 140 }}
            >
              <option value="newest">最新上架</option>
              <option value="price-asc">价格从低到高</option>
              <option value="price-desc">价格从高到低</option>
            </select>
          </div>

          {/* Listings grid */}
          {filteredListings.length > 0 ? (
            <div className="grid-4 stagger">
              {filteredListings.map((listing) => {
                const canAfford = balance >= listing.price;
                return (
                  <div key={listing.id} className="card animate-fadeInUp" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', position: 'relative', overflow: 'hidden' }}>
                    {listing.rarity === 'legendary' && (
                      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 30%, rgba(245,185,66,0.08) 0%, transparent 70%)', pointerEvents: 'none' }} />
                    )}
                    {/* Seller info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)', fontSize: '0.8rem' }}>
                      <span>{listing.sellerAvatar}</span>
                      <span className="text-muted">{listing.sellerName}</span>
                    </div>
                    {/* Item */}
                    <div style={{ textAlign: 'center' }}>
                      <span style={{ fontSize: '2.4rem' }}>{listing.itemIcon}</span>
                      <div style={{ fontWeight: 600, marginTop: 4 }}>{listing.itemName}</div>
                      {listing.quantity > 1 && <span className="tag tag-green">×{listing.quantity}</span>}
                    </div>
                    {/* Rarity + price */}
                    <div style={{ display: 'flex', gap: 'var(--space-xs)', justifyContent: 'center', flexWrap: 'wrap' }}>
                      {listing.rarity && <span className={RARITY_TAG_CLASS[listing.rarity]}>{RARITY_LABEL[listing.rarity]}</span>}
                      <span className="tag tag-gold">{listing.price} 🖊️</span>
                    </div>
                    {/* Buy button */}
                    <button
                      className={`btn btn-sm ${canAfford ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ marginTop: 'auto', width: '100%' }}
                      disabled={!canAfford}
                      onClick={() => handleBuy(listing)}
                    >
                      {canAfford ? '购买' : `还差 ${listing.price - balance} 🖊️`}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">🏪</span>
              <span className="empty-title">市场还没人摆摊</span>
              <span className="empty-description">快来上架第一件宝贝吧～</span>
            </div>
          )}
        </>
      )}

      {/* ================================================================ */}
      {/*  SELL TAB                                                        */}
      {/* ================================================================ */}
      {tab === 'sell' && (
        <>
          {/* Listing form */}
          <div className="card" style={{ marginBottom: 'var(--space-lg)', maxWidth: 560 }}>
            <h3 style={{ marginBottom: 'var(--space-md)' }}>上架出售</h3>

            {/* Item type selector */}
            <div style={{ display: 'flex', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)' }}>
              {(['seed', 'item', 'sculpture'] as TradeItemType[]).map((t) => (
                <button
                  key={t}
                  className={`btn btn-sm ${sellItemType === t ? 'btn-accent' : 'btn-outline'}`}
                  onClick={() => { setSellItemType(t); setSellItemId(''); }}
                >
                  {TYPE_LABELS[t]}
                </button>
              ))}
            </div>

            {/* Item selector */}
            {sellableItems.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)' }}>
                {sellableItems.map((item) => (
                  <label key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="sell-item"
                      checked={sellItemId === item.id}
                      onChange={() => setSellItemId(item.id)}
                    />
                    <span style={{ fontSize: '1.4rem' }}>{item.icon}</span>
                    <span>{item.name}</span>
                    <span className="text-muted">×{item.count}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-muted" style={{ marginBottom: 'var(--space-md)' }}>
                没有可出售的{TYPE_LABELS[sellItemType]}
              </p>
            )}

            {/* Price */}
            <div style={{ display: 'flex', gap: 'var(--space-md)', marginBottom: 'var(--space-md)', alignItems: 'center' }}>
              <label style={{ fontWeight: 500 }}>售价</label>
              <input
                type="number"
                className="input-field"
                value={sellPrice}
                onChange={(e) => setSellPrice(Number(e.target.value))}
                min={1}
                style={{ width: 100 }}
              />
              <span className="text-muted">✏️（手续费 {Math.round(LISTING_FEE_RATE * 100)}%）</span>
            </div>

            <button
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={!sellItemId}
              onClick={handleListForSale}
            >
              上架出售
            </button>
          </div>

          {/* My active listings */}
          <h3 style={{ marginBottom: 'var(--space-md)' }}>正在出售 ({myListings.length})</h3>
          {myListings.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              {myListings.map((listing) => (
                <div key={listing.id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                    <span style={{ fontSize: '1.4rem' }}>{listing.itemIcon}</span>
                    <span style={{ fontWeight: 500 }}>{listing.itemName}</span>
                    <span className="tag tag-gold">{listing.price} 🖊️</span>
                  </div>
                  <button className="btn btn-sm btn-outline" onClick={() => handleCancelListing(listing)}>
                    下架
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">📤</span>
              <span className="empty-title">还没有上架物品</span>
              <span className="empty-description">在上方选择物品上架出售吧～</span>
            </div>
          )}
        </>
      )}

      {/* ================================================================ */}
      {/*  ORDERS TAB                                                      */}
      {/* ================================================================ */}
      {tab === 'orders' && (
        <>
          {myOrders.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              {[...myOrders].reverse().map((order, idx) => (
                <div key={order.id} className="card animate-fadeInUp" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', animationDelay: `${idx * 0.04}s` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                    <span style={{ fontSize: '1.4rem' }}>{order.itemIcon}</span>
                    <span style={{ fontWeight: 500 }}>{order.itemName}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
                    <span className="tag tag-gold">{order.price} 🖊️</span>
                    <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                      {new Date(order.at).toLocaleString('zh-CN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">📜</span>
              <span className="empty-title">还没有购买记录</span>
              <span className="empty-description">去市场逛逛，发现好物吧～</span>
            </div>
          )}
        </>
      )}

      {/* ── Toast container ── */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'reward' && '🎁 '}
            {t.type === 'success' && '✅ '}
            {t.type === 'error' && '❌ '}
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
