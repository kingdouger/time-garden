/**
 * WeatherCardPortal — 天气卡片弹出层（Portal + fixed 定位）
 *
 * 通过 ReactDOM.createPortal 渲染到 document.body，脱离 .page-container
 * 的局部层叠上下文，确保卡片始终处于页面最顶层，不被花园地图/特效遮挡。
 */
import React, { useEffect, useRef, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { WEATHER_INFO, type WeatherType, type SpecialWeather } from '@/stores/weather';

interface WeatherCardPortalProps {
  /** 触发按钮的 DOM 元素引用（用于定位卡片弹出位置） */
  anchorRef: React.RefObject<HTMLElement | null>;
  /** 当前天气 */
  weather: WeatherType;
  /** 明日预报 */
  forecast: WeatherType;
  /** 特殊天气 */
  special: SpecialWeather;
  /** 是否夜间 */
  isNight: boolean;
  /** 昼夜交替开关 */
  dayNightEnabled: boolean;
  toggleDayNight: () => void;
  /** 天气粒子开关 */
  weatherParticlesEnabled: boolean;
  toggleWeatherParticles: () => void;
  /** 关闭回调 */
  onClose: () => void;
}

const WeatherCardPortal: React.FC<WeatherCardPortalProps> = ({
  anchorRef,
  weather,
  forecast,
  special,
  isNight,
  dayNightEnabled,
  toggleDayNight,
  weatherParticlesEnabled,
  toggleWeatherParticles,
  onClose,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, right: 0 });

  /* ── 计算卡片位置（基于锚点按钮的视口坐标） ── */
  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = 300; // 预估卡片宽度
    const cardH = 320; // 预估卡片高度
    const gap = 8;

    // 默认：卡片右缘对齐按钮右缘，从按钮下方弹出
    let right = vw - rect.right;
    let top = rect.bottom + gap;

    // 窄屏（≤768px）：卡片居中，确保不超出视口
    if (vw <= 768) {
      right = (vw - cardW) / 2;
      // 如果按钮下方空间不足，在按钮上方展开
      if (top + cardH > vh - 80) {
        // 80px 为底部导航高度
        top = Math.max(8, rect.top - cardH - gap);
      }
    } else {
      // 宽屏：确保不超出右侧视口
      if (right < 16) right = 16;
      // 确保不超出底部视口
      if (top + cardH > vh - 16) {
        top = Math.max(8, rect.top - cardH - gap);
      }
    }

    setPosition({ top, right });
  }, [anchorRef]);

  useEffect(() => {
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [updatePosition]);

  /* ── Esc 关闭 ── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  /* ── 遮罩点击关闭 ── */
  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose],
  );

  const weatherInfo = WEATHER_INFO[weather];
  const forecastInfo = WEATHER_INFO[forecast];

  const cardStyle: React.CSSProperties = {
    position: 'fixed',
    top: position.top,
    right: position.right,
    zIndex: 3000,
    minWidth: 260,
    maxWidth: 320,
    padding: 'var(--space-md)',
    background: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--border-radius-md)',
    boxShadow: 'var(--shadow-lg)',
    animation: 'fadeInUp 0.25s ease',
  };

  return createPortal(
    <>
      {/* 透明遮罩：拦截地图交互 + 点击外部关闭 */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 2990,
          background: 'transparent',
        }}
        onClick={handleBackdropClick}
        aria-hidden="true"
      />
      {/* 天气卡片 */}
      <div ref={cardRef} className="card weather-card" style={cardStyle}>
        {/* 标题行 */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 'var(--space-sm)',
          }}
        >
          <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>今日天气</span>
          <button
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            style={{ padding: '2px 6px', lineHeight: 1 }}
          >
            ✕
          </button>
        </div>

        {/* 天气图标 + 描述 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-sm)',
            marginBottom: 'var(--space-sm)',
          }}
        >
          <span style={{ fontSize: '2rem' }}>{weatherInfo.icon}</span>
          <div>
            <div style={{ fontWeight: 600 }}>{weatherInfo.label}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {weatherInfo.effect}
            </div>
          </div>
        </div>

        {/* 特殊天气提示 */}
        {special && (
          <div
            style={{
              fontSize: '0.82rem',
              color: 'var(--color-accent)',
              marginBottom: 'var(--space-sm)',
              fontWeight: 500,
            }}
          >
            {special === 'rainbow'
              ? '🌈 今日有彩虹！种植/收获额外奖励'
              : '🌠 今夜流星雨！点击许愿'}
          </div>
        )}

        {/* 明日预报 */}
        <div
          style={{
            borderTop: '1px solid var(--border-light)',
            paddingTop: 'var(--space-sm)',
            marginTop: 'var(--space-xs)',
          }}
        >
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            明日预报：{forecastInfo.icon} {forecastInfo.label}
          </div>
        </div>

        {/* 设置开关 */}
        <div
          style={{
            borderTop: '1px solid var(--border-light)',
            paddingTop: 'var(--space-sm)',
            marginTop: 'var(--space-sm)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <span>昼夜交替</span>
            <input type="checkbox" checked={dayNightEnabled} onChange={toggleDayNight} />
          </label>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <span>天气粒子效果</span>
            <input
              type="checkbox"
              checked={weatherParticlesEnabled}
              onChange={toggleWeatherParticles}
            />
          </label>
        </div>
      </div>
    </>,
    document.body,
  );
};

export default WeatherCardPortal;
