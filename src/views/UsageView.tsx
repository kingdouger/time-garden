import { useMemo, useState } from 'react';
import { useTimerStore } from '@/stores/timer';
import { useUserStore } from '@/stores/user';
import { useEconomyStore } from '@/stores/economy';
import { useCurrencyStore } from '@/stores/currency';
import { DAILY_EARN_CAP, DIFFICULTY_POMODORO_REQ, DIFFICULTY_LABELS, type Difficulty } from '@/config/economy';
import MotionButton from '@/components/motion/MotionButton';

/* ------------------------------------------------------------------ */
/*  Mock data                                                          */
/* ------------------------------------------------------------------ */
const MOCK_APPS = [
  { name: '番茄钟', icon: '🍅', minutes: 180, color: 'var(--color-primary)' },
  { name: 'VS Code', icon: '💻', minutes: 150, color: 'var(--color-info)' },
  { name: 'Notion', icon: '📝', minutes: 95, color: 'var(--text-primary)' },
  { name: '微信', icon: '💬', minutes: 78, color: '#7ba888' },
  { name: '浏览器', icon: '🌐', minutes: 62, color: 'var(--color-accent)' },
  { name: '音乐', icon: '🎵', minutes: 45, color: 'var(--color-purple)' },
  { name: '阅读', icon: '📖', minutes: 35, color: 'var(--color-warm)' },
  { name: '运动', icon: '🏃', minutes: 30, color: 'var(--color-pink)' },
];

const MOCK_WEEKLY_MINUTES = 1680;

/* 24-hour pattern */
const HOURLY_DATA = [
  2, 1, 0, 0, 0, 1,       // 0-5
  5, 15, 25, 30, 20, 15,   // 6-11
  10, 20, 25, 30, 20, 15,  // 12-17
  10, 15, 20, 18, 12, 5,   // 18-23
];

/* ── Hardcoded warm AI tips ── */
const AI_TIPS = [
  { icon: '🌞', title: '黄金时段', text: '下午2-4点是你的黄金专注时段，继续保持！把最重要的任务安排在这个时间段效果最佳。' },
  { icon: '🌿', title: '休息提醒', text: '每专注45分钟，记得站起来活动5分钟。你的花园需要浇水，你也需要喝杯水~' },
  { icon: '🌸', title: '成长趋势', text: '这周的专注时间比上周提升了15%，你的时间花园正在茁壮成长，继续加油！' },
];

/* ── M9 · Ledger rebuild button (developer tool) ── */
function LedgerRebuildButton() {
  const [state, setState] = useState<'idle' | 'ok' | 'warn'>('idle');
  const balance = useCurrencyStore((s) => s.balance);

  const handleRebuild = () => {
    const corrected = useEconomyStore.getState().recomputeBalance();
    if (corrected === balance) {
      setState('ok');
    } else {
      setState('warn');
    }
    setTimeout(() => setState('idle'), 3000);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <MotionButton variant="ghost" size="sm" onClick={handleRebuild} style={{ fontSize: '0.78rem' }}>
        {state === 'ok' ? '✅ 账本正常' : state === 'warn' ? '⚠️ 已纠正' : '🔧 重建账本'}
      </MotionButton>
      <span style={{ fontSize: '0.72rem', color: '#a89888' }}>
        {state === 'idle' && '防篡改：从流水重建余额'}
        {state === 'ok' && '余额与账本一致'}
        {state === 'warn' && '检测到异常，已自动纠正'}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */
export default function UsageView() {
  const todayMinutes = useTimerStore((s) => s.todayMinutes);
  const totalSeconds = useTimerStore((s) => s.totalSeconds);
  const completedPomodoros = useTimerStore((s) => s.completedPomodoros);
  const userName = useUserStore((s) => s.name);

  /* ── derived ── */
  const maxHourly = useMemo(() => Math.max(...HOURLY_DATA, 1), []);
  const currentHour = new Date().getHours();

  const totalAppMinutes = useMemo(
    () => MOCK_APPS.reduce((sum, a) => sum + a.minutes, 0),
    [],
  );

  const dailyAverage = useMemo(() => Math.round(MOCK_WEEKLY_MINUTES / 7), []);

  const bestDay = useMemo(() => {
    const maxIdx = HOURLY_DATA.indexOf(maxHourly);
    return `${maxIdx}:00`;
  }, [maxHourly]);

  /* ------------------------------------------------------------------ */
  /*  Render                                                             */
  /* ------------------------------------------------------------------ */
  return (
    <div className="page-container animate-fadeInUp">
      {/* Header */}
      <div className="mb-lg">
        <h1 className="page-title">📊 使用统计</h1>
        <p className="page-subtitle">{userName}，这是你今天的时间使用概览</p>
      </div>

      {/* ── 4 stat cards ── */}
      <div className="grid-4 mb-lg stagger">
        <div className="stat-card animate-fadeInUp">
          <div className="stat-icon">🍅</div>
          <div>
            <div className="stat-value">{todayMinutes}<span style={{ fontSize: '0.8rem', fontWeight: 400 }}> 分钟</span></div>
            <div className="stat-label">今日专注</div>
          </div>
        </div>

        <div className="stat-card animate-fadeInUp">
          <div className="stat-icon">📅</div>
          <div>
            <div className="stat-value">{MOCK_WEEKLY_MINUTES}<span style={{ fontSize: '0.8rem', fontWeight: 400 }}> 分钟</span></div>
            <div className="stat-label">本周总计</div>
          </div>
        </div>

        <div className="stat-card animate-fadeInUp">
          <div className="stat-icon">📈</div>
          <div>
            <div className="stat-value">{dailyAverage}<span style={{ fontSize: '0.8rem', fontWeight: 400 }}> 分钟</span></div>
            <div className="stat-label">日均专注</div>
          </div>
        </div>

        <div className="stat-card animate-fadeInUp">
          <div className="stat-icon">🏆</div>
          <div>
            <div className="stat-value">{bestDay}</div>
            <div className="stat-label">最佳时段</div>
          </div>
        </div>
      </div>

      {/* ── Hourly focus timeline (bar chart) ── */}
      <div className="card mb-lg">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
          🕐 今日专注时间线
        </h3>

        {/* SVG bar chart */}
        <div style={{ width: '100%', overflowX: 'auto' }}>
          <svg
            viewBox="0 0 720 160"
            style={{ width: '100%', minWidth: 500, height: 'auto' }}
            preserveAspectRatio="xMidYMid meet"
          >
            {/* Grid lines */}
            {[0, 25, 50, 75, 100].map((pct) => {
              const y = 140 - (pct / 100) * 120;
              return (
                <line
                  key={pct}
                  x1="30"
                  y1={y}
                  x2="710"
                  y2={y}
                  stroke="var(--border-light)"
                  strokeWidth="0.5"
                />
              );
            })}

            {/* Bars */}
            {HOURLY_DATA.map((value, hour) => {
              const barWidth = 24;
              const gap = (680 - 24 * 24) / 23;
              const x = 30 + hour * (barWidth + gap);
              const barHeight = (value / maxHourly) * 120;
              const y = 140 - barHeight;
              const isCurrent = hour === currentHour;
              const isPast = hour < currentHour;

              let fill = 'var(--bg-tertiary)';
              if (isCurrent) fill = 'var(--color-accent)';
              else if (isPast && value > 0) fill = 'var(--color-primary)';
              else if (isPast) fill = 'var(--color-primary-light)';

              return (
                <g key={hour}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(barHeight, 2)}
                    rx="3"
                    fill={fill}
                    opacity={isPast || isCurrent ? 1 : 0.4}
                  >
                    <title>{`${hour}:00 — ${value} 分钟`}</title>
                  </rect>
                  {/* Value label */}
                  {value > 0 && (isPast || isCurrent) && (
                    <text
                      x={x + barWidth / 2}
                      y={y - 4}
                      textAnchor="middle"
                      fontSize="8"
                      fill="var(--text-muted)"
                    >
                      {value}
                    </text>
                  )}
                  {/* Hour label */}
                  {hour % 3 === 0 && (
                    <text
                      x={x + barWidth / 2}
                      y={155}
                      textAnchor="middle"
                      fontSize="9"
                      fill="var(--text-muted)"
                    >
                      {hour}时
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Legend */}
        <div
          style={{
            display: 'flex',
            gap: 'var(--space-md)',
            marginTop: 'var(--space-sm)',
            justifyContent: 'center',
          }}
        >
          {[
            { color: 'var(--color-primary)', label: '已过时段' },
            { color: 'var(--color-accent)', label: '当前时段' },
            { color: 'var(--bg-tertiary)', label: '未来时段', opacity: 0.4 },
          ].map((item) => (
            <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem' }}>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 3,
                  backgroundColor: item.color,
                  opacity: item.opacity ?? 1,
                }}
              />
              <span className="text-muted">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)' }}>
        {/* ── App usage list ── */}
        <div className="card">
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
            📱 应用使用时间
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
            {MOCK_APPS.map((app) => {
              const percent = totalAppMinutes > 0 ? (app.minutes / totalAppMinutes) * 100 : 0;
              return (
                <div key={app.name}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '4px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                      <span style={{ fontSize: '1.1rem' }}>{app.icon}</span>
                      <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{app.name}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                      <span className="text-secondary" style={{ fontSize: '0.8rem' }}>
                        {app.minutes} 分钟
                      </span>
                      <span className="text-muted" style={{ fontSize: '0.7rem', width: 36, textAlign: 'right' }}>
                        {percent.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${percent}%`, backgroundColor: app.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── AI suggestions ── */}
        <div className="card">
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
            💡 温暖小贴士
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
            {AI_TIPS.map((tip, idx) => (
              <div
                key={idx}
                style={{
                  padding: '14px 16px',
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: 'var(--border-radius-sm)',
                  borderLeft: `3px solid ${
                    idx === 0 ? 'var(--color-accent)' : idx === 1 ? 'var(--color-primary)' : 'var(--color-info)'
                  }`,
                  lineHeight: 1.6,
                  fontSize: '0.85rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                  {tip.icon} {tip.title}
                </div>
                {tip.text}
              </div>
            ))}
          </div>

          {/* M9 · Economy health panel */}
          <div
            className="mt-lg"
            style={{
              padding: '14px 16px',
              background: 'linear-gradient(135deg, var(--bg-card), var(--bg-secondary))',
              borderRadius: 'var(--border-radius-sm)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '10px', fontSize: '0.9rem' }}>
              🏦 经济统计面板
            </div>

            {/* ── Today's earnings breakdown ── */}
            {(() => {
              const breakdown = useEconomyStore.getState().getTodayEarnedBreakdown();
              const earned = breakdown.total;
              const pct = Math.min((earned / DAILY_EARN_CAP) * 100, 100);
              return (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#7a6c5c' }}>
                      <span>今日产出 <strong style={{ color: '#4e4238' }}>{earned}</strong> / {DAILY_EARN_CAP} 🖊️</span>
                      <span>{Math.round(pct)}%</span>
                    </div>
                    <div style={{ height: 7, background: '#eee2cd', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: pct >= 100 ? '#c08858' : '#7ba888', borderRadius: 4, transition: 'width 0.5s ease' }} />
                    </div>
                    <div style={{ display: 'flex', gap: '14px', fontSize: '0.78rem', color: '#a89888' }}>
                      <span>🍅 番茄 {breakdown.pomodoros}</span>
                      <span>✅ 任务 {breakdown.tasks}</span>
                      <span>💰 充值 {breakdown.recharge}</span>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* ── Difficulty → pomodoro threshold legend ── */}
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontSize: '0.8rem', color: '#7a6c5c', marginBottom: '6px' }}>番茄门槛（图例）</div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                  <span key={d} className="tag" style={{ fontSize: '0.75rem', background: '#faf5ec', border: '1px solid #e8dcc8', color: '#7a6c5c' }}>
                    {DIFFICULTY_LABELS[d]} ≥ {DIFFICULTY_POMODORO_REQ[d]} 🍅
                  </span>
                ))}
              </div>
            </div>

            {/* ── Ledger rebuild button ── */}
            <LedgerRebuildButton />
          </div>
        </div>
      </div>
    </div>
  );
}
