/**
 * RechargeModal — 充值面板「韶华当铺」
 *
 * 文艺感充值入口：余额旁"+"按钮打开，展示档位卡片、模拟支付、充值记录。
 * 纯前端阶段：支付为模拟，未来替换为真实支付 SDK。
 */
import { useState, useCallback } from 'react';
import { useCurrencyStore } from '@/stores/currency';
import { useEconomyStore } from '@/stores/economy';
import { RECHARGE_PLANS, RECHARGE_RATE } from '@/config/economy';

interface RechargeModalProps {
  onClose: () => void;
}

export default function RechargeModal({ onClose }: RechargeModalProps) {
  const balance = useCurrencyStore((s) => s.balance);
  const requestRecharge = useEconomyStore((s) => s.requestRecharge);
  const rechargeRecords = useEconomyStore((s) => s.rechargeRecords);
  const totalRecharged = useEconomyStore((s) => s.totalRecharged);

  const [confirmPlanId, setConfirmPlanId] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tab, setTab] = useState<'plans' | 'records'>('plans');

  const handleRecharge = useCallback(async (planId: string) => {
    setPaying(true);
    setConfirmPlanId(null);
    const result = await requestRecharge(planId);
    setPaying(false);
    if (result.ok) {
      setToast(`充值成功！+${result.amount} 时间铅笔 🖊️`);
      setTimeout(() => setToast(null), 3000);
    } else {
      setToast(`充值失败：${result.reason}`);
      setTimeout(() => setToast(null), 3000);
    }
  }, [requestRecharge]);

  const selectedPlan = confirmPlanId ? RECHARGE_PLANS.find((p) => p.id === confirmPlanId) : null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-panel recharge-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 520 }}
      >
        {/* Header */}
        <div className="modal-header">
          <h3>🏮 韶华当铺</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {/* Balance + rate info */}
          <div className="recharge-balance-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <span style={{ fontSize: '1.4rem' }}>🖊️</span>
              <span style={{ fontSize: '1.6rem', fontWeight: 700, color: '#4e4238' }}>{balance}</span>
              <span style={{ color: '#7a6c5c', fontSize: '0.85rem' }}>时间铅笔</span>
            </div>
            <div style={{ color: '#a89888', fontSize: '0.8rem' }}>
              兑换比例：1 元 = {RECHARGE_RATE} 时间铅笔 ✏️
              {totalRecharged > 0 && (
                <span style={{ marginLeft: '12px' }}>
                  累计充值 {totalRecharged} 元
                </span>
              )}
            </div>
          </div>

          {/* Tab switcher */}
          <div style={{ display: 'flex', gap: '0', marginBottom: '16px', borderBottom: '1px solid #e8e0d6' }}>
            <button
              className={`recharge-tab ${tab === 'plans' ? 'recharge-tab-active' : ''}`}
              onClick={() => setTab('plans')}
            >
              充值档位
            </button>
            <button
              className={`recharge-tab ${tab === 'records' ? 'recharge-tab-active' : ''}`}
              onClick={() => setTab('records')}
            >
              充值记录
            </button>
          </div>

          {/* Plans tab */}
          {tab === 'plans' && (
            <div className="recharge-plans-grid">
              {RECHARGE_PLANS.map((plan) => {
                const total = plan.pencils + (plan.bonus ?? 0);
                return (
                  <button
                    key={plan.id}
                    className="recharge-plan-card"
                    onClick={() => setConfirmPlanId(plan.id)}
                    disabled={paying}
                  >
                    {plan.bonus && plan.bonus > 0 && (
                      <span className="recharge-plan-badge">赠送 {plan.bonus}</span>
                    )}
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#c08858' }}>
                      {plan.priceYuan} 元
                    </div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#4e4238', marginTop: '4px' }}>
                      {total.toLocaleString()} 🖊️
                    </div>
                    {plan.bonus ? (
                      <div style={{ fontSize: '0.75rem', color: '#a89888', marginTop: '2px' }}>
                        {plan.pencils.toLocaleString()} + {plan.bonus} 赠送
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.75rem', color: '#a89888', marginTop: '2px' }}>
                        {plan.pencils.toLocaleString()} 铅笔
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Records tab */}
          {tab === 'records' && (
            <div className="recharge-records">
              {rechargeRecords.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '32px 0', color: '#a89888' }}>
                  <div style={{ fontSize: '2rem', marginBottom: '8px' }}>📜</div>
                  <div>暂无充值记录</div>
                </div>
              ) : (
                rechargeRecords.map((record, idx) => (
                  <div key={idx} className="recharge-record-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <span style={{ fontWeight: 600, color: '#4e4238' }}>
                          {record.priceYuan} 元
                        </span>
                        <span style={{ color: '#7a6c5c', marginLeft: '8px' }}>
                          → {record.pencils.toLocaleString()} 🖊️
                          {record.bonus > 0 && (
                            <span style={{ color: '#c08858' }}> +{record.bonus} 赠送</span>
                          )}
                        </span>
                      </div>
                      <span style={{ color: '#a89888', fontSize: '0.78rem' }}>
                        {new Date(record.timestamp).toLocaleDateString('zh-CN')}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Paying indicator */}
          {paying && (
            <div style={{ textAlign: 'center', padding: '16px 0', color: '#7ba888' }}>
              <span style={{ fontSize: '1.2rem' }}>⏳</span>
              <span style={{ marginLeft: '8px', fontWeight: 500 }}>支付处理中...</span>
            </div>
          )}

          {/* Toast */}
          {toast && (
            <div className="recharge-toast animate-fadeInUp">
              {toast}
            </div>
          )}
        </div>

        {/* Confirm dialog */}
        {selectedPlan && !paying && (
          <div className="modal-footer" style={{ flexDirection: 'column', gap: '12px' }}>
            <div style={{ textAlign: 'center', color: '#4e4238', fontSize: '0.9rem' }}>
              确认充值 <strong>{selectedPlan.priceYuan} 元</strong> → <strong>{(selectedPlan.pencils + (selectedPlan.bonus ?? 0)).toLocaleString()} 时间铅笔</strong>？
            </div>
            <div style={{ display: 'flex', gap: '12px', width: '100%' }}>
              <button className="btn btn-ghost" onClick={() => setConfirmPlanId(null)} style={{ flex: 1 }}>
                取消
              </button>
              <button
                className="btn btn-primary"
                onClick={() => handleRecharge(selectedPlan.id)}
                style={{ flex: 1 }}
              >
                确认支付
              </button>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#a89888', textAlign: 'center' }}>
              当前为模拟支付，未来将接入微信/支付宝
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
