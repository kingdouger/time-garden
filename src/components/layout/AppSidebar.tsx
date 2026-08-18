import React, { useState, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SettingsModal from './SettingsModal';

const MENU_ITEMS = [
  { path: '/',         label: '首页',   icon: '🏠' },
  { path: '/dashboard', label: '数据',   icon: '📊' },
  { path: '/garden',   label: '花园',   icon: '🌱' },
  { path: '/timer',    label: '专注',   icon: '⏱️' },
  { path: '/tasks',    label: '任务',   icon: '📋' },
  { path: '/achievements', label: '成就', icon: '🏆' },
  { path: '/review',   label: '复盘',   icon: '📖' },
  { path: '/social',   label: '社区',   icon: '👥' },
  { path: '/shop',     label: '商店',   icon: '🛒' },
  { path: '/carving',  label: '雕刻',   icon: '🗿' },
  { path: '/market',   label: '市场',   icon: '💱' },
  { path: '/usage',    label: '统计',   icon: '📈' },
];

const AppSidebar: React.FC = () => {
  const location = useLocation();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const isActive = (path: string) =>
    path === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(path);

  return (
    <>
      <aside className="sidebar wc-sidebar">
        {/* Logo */}
        <Link
          to="/"
          title="时间花园"
          className="wc-sidebar-logo"
        >
          <span className="wc-sidebar-logo-icon">🌱</span>
        </Link>

        {/* Navigation icons */}
        <nav className="wc-sidebar-nav">
          {MENU_ITEMS.map((item) => {
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                title={item.label}
                className={`wc-nav-item${active ? ' wc-nav-active' : ''}`}
              >
                <span className="wc-nav-icon">{item.icon}</span>
                <span className="wc-nav-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Settings gear — bottom */}
        <button
          type="button"
          title="设置"
          onClick={openSettings}
          className="wc-nav-item wc-settings-btn"
        >
          <span className="wc-nav-icon">⚙️</span>
        </button>
      </aside>

      <SettingsModal open={settingsOpen} onClose={closeSettings} />
    </>
  );
};

export default AppSidebar;
