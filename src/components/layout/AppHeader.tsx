import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrencyStore } from '@/stores/currency';
import { useUserStore } from '@/stores/user';
import { useAuthStore } from '@/stores/auth';
import RechargeModal from '@/components/RechargeModal';
import BalanceGoalModal from '@/components/layout/BalanceGoalModal';
import TimeBottle from '@/components/layout/TimeBottle';

const LOGIN_METHOD_LABELS: Record<string, string> = {
  wechat: '微信登录',
  sms: '手机验证码',
  developer: '开发者模式',
};

const AppHeader: React.FC = () => {
  const navigate = useNavigate();
  const balance = useCurrencyStore((s) => s.balance);
  const avatar = useUserStore((s) => s.avatar);
  const name = useUserStore((s) => s.name);
  const loginMethod = useAuthStore((s) => s.loginMethod);
  const role = useAuthStore((s) => s.role);
  const logout = useAuthStore((s) => s.logout);

  const [showMenu, setShowMenu] = useState(false);
  const [showRecharge, setShowRecharge] = useState(false);
  const [showGoals, setShowGoals] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  /* ── Close menu on outside click ── */
  useEffect(() => {
    if (!showMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showMenu]);

  const handleLogout = () => {
    logout();
    setShowMenu(false);
    navigate('/login', { replace: true });
  };

  return (
    <>
    <header className="app-header wc-header">
      {/* Left — Logo */}
      <div className="wc-header-brand">
        <span className="wc-header-logo">🌱</span>
        <span className="wc-header-title">时间花园</span>
      </div>

      {/* Spacer */}
      <div className="wc-header-spacer" />

      {/* Right — Currency badge + Avatar with menu */}
      <div className="wc-header-actions">
        <div className="wc-header-balance">
          <TimeBottle balance={balance} onClick={() => setShowGoals(true)} />
          <button
            className="btn btn-sm recharge-entry-btn wc-recharge-btn"
            onClick={() => setShowRecharge(true)}
            title="充值时间铅笔"
          >
            +
          </button>
        </div>

        {/* Avatar + developer badge + dropdown */}
        <div ref={menuRef} className="wc-avatar-wrap">
          <div
            className="wc-avatar"
            onClick={() => setShowMenu((v) => !v)}
          >
            <span className="wc-avatar-emoji">{avatar}</span>
            {/* Developer badge dot */}
            {role === 'developer' && (
              <span className="wc-dev-badge">D</span>
            )}
          </div>

          {/* ── Dropdown menu ── */}
          {showMenu && (
            <div className="wc-dropdown">
              {/* Account info */}
              <div className="wc-dropdown-account">
                <div className="wc-dropdown-account-inner">
                  <span className="wc-dropdown-avatar">{avatar}</span>
                  <div>
                    <div className="wc-dropdown-name">
                      {name}
                      {role === 'developer' && (
                        <span className="wc-dev-tag">开发者</span>
                      )}
                    </div>
                    <div className="wc-dropdown-method">
                      {loginMethod ? LOGIN_METHOD_LABELS[loginMethod] ?? '已登录' : '已登录'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Logout button */}
              <button
                className="btn btn-ghost wc-logout-btn"
                onClick={handleLogout}
              >
                退出登录
              </button>
            </div>
          )}
        </div>
      </div>
    </header>

      {/* Recharge Modal */}
      {showRecharge && <RechargeModal onClose={() => setShowRecharge(false)} />}

      {/* Saving Goals Modal (M2) */}
      {showGoals && <BalanceGoalModal onClose={() => setShowGoals(false)} />}
    </>
  );
};

export default AppHeader;
