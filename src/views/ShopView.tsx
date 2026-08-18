import { useState, useEffect, useCallback } from 'react';
import { useShopStore, CATEGORIES, ITEMS, type ShopCategory, type Rarity } from '@/stores/shop';
import { useGardenStore } from '@/stores/garden';
import { useCurrencyStore } from '@/stores/currency';
import MotionButton from '@/components/motion/MotionButton';
import AnimatedNumber from '@/components/motion/AnimatedNumber';
import { playPurchase, playError } from '@/utils/sfx';

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const RARITY_TAG_CLASS: Record<Rarity, string> = {
  common: 'tag',
  rare: 'tag tag-blue',
  epic: 'tag tag-purple',
  legendary: 'tag tag-gold',
};

const RARITY_LABEL: Record<Rarity, string> = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
};

/* ------------------------------------------------------------------ */
/*  Toast types                                                        */
/* ------------------------------------------------------------------ */
interface ToastItem {
  id: number;
  message: string;
  type: 'reward' | 'success' | 'error' | 'info';
}

let toastId = 0;

/* ------------------------------------------------------------------ */
/*  ShopView                                                           */
/* ------------------------------------------------------------------ */
export default function ShopView() {
  /* ── tab state ── */
  const [activeTab, setActiveTab] = useState<'shop' | 'backpack' | 'history'>('shop');

  /* ── shop state ── */
  const [selectedCategory, setSelectedCategory] = useState<ShopCategory>('seed');
  const purchaseHistory = useShopStore((s) => s.purchaseHistory);
  const getItemsByCategory = useShopStore((s) => s.getItemsByCategory);
  const purchase = useShopStore((s) => s.purchase);

  /* ── garden state ── */
  const inventory = useGardenStore((s) => s.inventory);
  const useItem = useGardenStore((s) => s.useItem);

  /* ── currency ── */
  const balance = useCurrencyStore((s) => s.balance);

  /* ── toast state ── */
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = ++toastId;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => {
      setToasts((prev) => prev.slice(1));
    }, 2800);
    return () => clearTimeout(timer);
  }, [toasts]);

  /* ── derived ── */
  const shopItems = getItemsByCategory(selectedCategory);
  const inventoryEntries = Object.values(inventory);

  /* ── handlers ── */
  const handlePurchase = useCallback(
    (itemId: string, itemName: string, itemIcon: string) => {
      const ok = purchase(itemId);
      if (ok) {
        playPurchase();
        showToast(`${itemIcon} +1 ${itemName}`, 'reward');
      } else {
        playError();
        showToast('时间铅笔不足，购买失败', 'error');
      }
    },
    [purchase, showToast],
  );

  const handleUseItem = useCallback(
    (itemId: string, itemName: string, itemIcon: string) => {
      useItem(itemId);
      showToast(`${itemIcon} 使用了 ${itemName}`, 'success');
    },
    [useItem, showToast],
  );

  /* ── tab labels ── */
  const tabs: { key: typeof activeTab; label: string; icon: string }[] = [
    { key: 'shop', label: '商店', icon: '🛒' },
    { key: 'backpack', label: '背包', icon: '🎒' },
    { key: 'history', label: '购买记录', icon: '📜' },
  ];

  return (
    <div className="page-container animate-fadeInUp">
      <h1 className="page-title">🛒 商店</h1>
      <p className="page-subtitle">
        我的时间铅笔：
        <span style={{ color: 'var(--color-accent)', fontWeight: 700 }}>
          <AnimatedNumber value={balance} /> 🖊️
        </span>
      </p>

      {/* ── Nearest goal banner (M2 consumption-exit visibility) ── */}
      {(() => {
        const unaffordable = ITEMS.filter((i) => i.price > balance);
        if (unaffordable.length === 0) return null;
        const nearest = unaffordable.sort((a, b) => a.price - b.price)[0];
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
              距解锁 <strong style={{ color: '#4e4238' }}>{nearest.icon} {nearest.name}</strong> 还差{' '}
              <strong style={{ color: '#c08858' }}>{nearest.price - balance} 铅笔</strong>
            </span>
            <span style={{ marginLeft: 'auto', fontSize: '0.78rem', color: '#a89888' }}>
              去专注攒铅笔 →
            </span>
          </div>
        );
      })()}

      {/* ── Tab bar ── */}
      <div style={{ display: 'flex', gap: 'var(--space-sm)', marginBottom: 'var(--space-lg)' }}>
        {tabs.map((t) => (
          <MotionButton
            key={t.key}
            variant={activeTab === t.key ? 'primary' : 'ghost'}
            onClick={() => setActiveTab(t.key)}
          >
            {t.icon} {t.label}
          </MotionButton>
        ))}
      </div>

      {/* ================================================================ */}
      {/*  SHOP TAB                                                        */}
      {/* ================================================================ */}
      {activeTab === 'shop' && (
        <>
          {/* Category bar */}
          <div
            style={{
              display: 'flex',
              gap: 'var(--space-sm)',
              marginBottom: 'var(--space-lg)',
              flexWrap: 'wrap',
            }}
          >
            {CATEGORIES.map((cat) => (
              <MotionButton
                key={cat.id}
                variant={selectedCategory === cat.id ? 'accent' : 'secondary'}
                size="sm"
                className={selectedCategory === cat.id ? '' : 'btn-outline'}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.icon} {cat.name}
              </MotionButton>
            ))}
          </div>

          {/* Item grid */}
          {shopItems.length > 0 ? (
            <div className="grid-4 stagger">
              {shopItems.map((item) => {
                const canAfford = balance >= item.price;
                return (
                  <div
                    key={item.id}
                    className="card animate-fadeInUp"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                      gap: 'var(--space-sm)',
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Rarity glow for legendary */}
                    {item.rarity === 'legendary' && (
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background:
                            'radial-gradient(circle at 50% 30%, rgba(245,185,66,0.08) 0%, transparent 70%)',
                          pointerEvents: 'none',
                        }}
                      />
                    )}

                    <span style={{ fontSize: '2.4rem' }} className="animate-float">
                      {item.icon}
                    </span>

                    <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{item.name}</span>

                    <span className="text-muted" style={{ fontSize: '0.78rem', lineHeight: 1.5 }}>
                      {item.description}
                    </span>

                    {/* Rarity + Price row */}
                    <div style={{ display: 'flex', gap: 'var(--space-xs)', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <span className={RARITY_TAG_CLASS[item.rarity]}>
                        {RARITY_LABEL[item.rarity]}
                      </span>
                      <span className="tag tag-gold">
                        {item.price} 🖊️
                      </span>
                    </div>

                    {/* Buy button */}
                    <MotionButton
                      variant={canAfford ? 'primary' : 'ghost'}
                      size="sm"
                      style={{ marginTop: 'auto', width: '100%' }}
                      disabled={!canAfford}
                      onClick={() => handlePurchase(item.id, item.name, item.icon)}
                      title={canAfford ? `购买 ${item.name}` : `还差 ${item.price - balance} 时间铅笔`}
                    >
                      {canAfford ? '购买' : `还差 ${item.price - balance} 🖊️`}
                    </MotionButton>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">🛒</span>
              <span className="empty-title">该分类暂无商品</span>
              <span className="empty-description">看看其他分类吧~</span>
            </div>
          )}
        </>
      )}

      {/* ================================================================ */}
      {/*  BACKPACK TAB                                                    */}
      {/* ================================================================ */}
      {activeTab === 'backpack' && (
        <>
          {inventoryEntries.length > 0 ? (
            <div className="grid-4 stagger">
              {inventoryEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="card animate-fadeInUp"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    gap: 'var(--space-sm)',
                  }}
                >
                  <span style={{ fontSize: '2.4rem' }}>{entry.icon}</span>
                  <span style={{ fontWeight: 600 }}>{entry.name}</span>
                  <span className="tag tag-green">x{entry.count}</span>
                  {entry.effectType && (
                    <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                      效果：+{entry.effectValue ?? '?'} 生长值
                    </span>
                  )}
                  <MotionButton
                    variant="secondary"
                    size="sm"
                    className="btn-outline"
                    style={{ marginTop: 'auto', width: '100%' }}
                    onClick={() => handleUseItem(entry.id, entry.name, entry.icon)}
                  >
                    使用
                  </MotionButton>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">🎒</span>
              <span className="empty-title">背包空空如也</span>
              <span className="empty-description">去商店逛逛吧 🛒</span>
            </div>
          )}
        </>
      )}

      {/* ================================================================ */}
      {/*  HISTORY TAB                                                     */}
      {/* ================================================================ */}
      {activeTab === 'history' && (
        <>
          {purchaseHistory.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              {purchaseHistory.map((record, idx) => (
                <div
                  key={record.id}
                  className="card animate-fadeInUp"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 20px',
                    animationDelay: `${idx * 0.04}s`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                    <span style={{ fontSize: '1.4rem' }}>{record.itemIcon ?? '📦'}</span>
                    <span style={{ fontWeight: 500 }}>{record.itemName}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
                    <span className="tag tag-gold">{record.price} 🖊️</span>
                    <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                      {new Date(record.timestamp).toLocaleString('zh-CN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">📜</span>
              <span className="empty-title">还没有购买记录</span>
              <span className="empty-description">去购买一些物品装扮你的花园吧~</span>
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
            {t.type === 'info' && 'ℹ️ '}
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
