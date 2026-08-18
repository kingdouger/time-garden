import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrencyStore, PLOT_UNLOCK_PRICE } from '@/stores/currency';
import { useGardenStore } from '@/stores/garden';
import { ITEMS } from '@/stores/shop';
import { KNIFE_EXCHANGE_RATE } from '@/stores/carving';
import MotionButton from '@/components/motion/MotionButton';
import AnimatedNumber from '@/components/motion/AnimatedNumber';

/* ------------------------------------------------------------------ */
/*  M2 · 攒钱目标浮层                                                    */
/*  点击顶栏铅笔余额打开：展示最近可及的消费目标 + 还差多少铅笔             */
/* ------------------------------------------------------------------ */

interface SavingGoal {
  icon: string;
  name: string;
  price: number;
  route: string;
  desc: string;
}

interface Props {
  onClose: () => void;
}

const BalanceGoalModal: React.FC<Props> = ({ onClose }) => {
  const navigate = useNavigate();
  const balance = useCurrencyStore((s) => s.balance);
  const plots = useGardenStore((s) => s.plots);

  const goals = useMemo<SavingGoal[]>(() => {
    const list: SavingGoal[] = [];

    // ① 商店里最便宜的（尚未买得起的）商品 → 给一个最近的消费出口
    const affordable = ITEMS.filter((i) => i.price > balance);
    const cheapest = [...ITEMS].sort((a, b) => a.price - b.price)[0];
    const target = affordable.length > 0 ? affordable.sort((a, b) => a.price - b.price)[0] : null;
    if (target) {
      list.push({
        icon: target.icon,
        name: target.name,
        price: target.price,
        route: '/shop',
        desc: '商店里离你最近的好物',
      });
    } else if (cheapest) {
      list.push({
        icon: cheapest.icon,
        name: cheapest.name,
        price: cheapest.price,
        route: '/shop',
        desc: '商店里离你最近的好物',
      });
    }

    // ② 地块扩张（如果还有锁定地块）
    if (plots.some((p) => !p.unlocked)) {
      list.push({
        icon: '🟩',
        name: '扩张一块花园地块',
        price: PLOT_UNLOCK_PRICE,
        route: '/garden',
        desc: '更大的花园，更多的植物',
      });
    }

    // ③ 雕刻刻刀
    list.push({
      icon: '🔪',
      name: '兑换 1 把刻刀',
      price: KNIFE_EXCHANGE_RATE,
      route: '/carving',
      desc: '开启雕刻创作之路',
    });

    // ④ 一个稍远的愿望目标
    const wish = ITEMS.find((i) => i.id === 'tool-3') ?? ITEMS[ITEMS.length - 1];
    list.push({
      icon: wish.icon,
      name: `${wish.name}（远期愿望）`,
      price: wish.price,
      route: '/shop',
      desc: wish.description,
    });

    // 按差额从小到大排序
    return list.sort((a, b) => a.price - b.price);
  }, [balance, plots]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <h3>🎯 攒钱目标</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          {/* Current balance */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px',
              background: '#fdf6ec',
              borderRadius: '12px',
              marginBottom: '16px',
            }}
          >
            <span style={{ fontSize: '1.4rem' }}>🖊️</span>
            <span style={{ fontSize: '1.5rem', fontWeight: 700, color: '#c08a2d' }}>
              <AnimatedNumber value={balance} />
            </span>
            <span style={{ color: '#7a6c5c', fontSize: '0.85rem' }}>时间铅笔 · 当前余额</span>
          </div>

          {/* Goal list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {goals.map((g) => {
              const shortfall = g.price - balance;
              const affordableNow = shortfall <= 0;
              const pct = Math.min((balance / g.price) * 100, 100);
              return (
                <div
                  key={g.name}
                  className="card"
                  style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '1.5rem' }}>{g.icon}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#4e4238' }}>{g.name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#a89888' }}>{g.desc}</div>
                    </div>
                    {affordableNow ? (
                      <MotionButton variant="primary" size="sm" onClick={() => { onClose(); navigate(g.route); }}>
                        去买 →
                      </MotionButton>
                    ) : (
                      <span className="tag tag-gold" style={{ whiteSpace: 'nowrap' }}>
                        还差 {shortfall} 🖊️
                      </span>
                    )}
                  </div>
                  {/* Saving progress */}
                  <div
                    style={{
                      height: 6,
                      borderRadius: 3,
                      background: '#f0e8da',
                      overflow: 'hidden',
                    }}
                    title={`${balance}/${g.price} 铅笔`}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${pct}%`,
                        background: affordableNow ? '#7ba888' : '#f5b942',
                        borderRadius: 3,
                        transition: 'width 0.5s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p style={{ marginTop: '14px', fontSize: '0.78rem', color: '#a89888', textAlign: 'center' }}>
            完成番茄钟 🍅、做任务 ✅、提交复盘 📝 都能攒下时间铅笔
          </p>
        </div>
      </div>
    </div>
  );
};

export default BalanceGoalModal;
