import { useState, useEffect, useMemo } from 'react';
import { useUserStore, getExpToNext } from '@/stores/user';
import { useTimerStore } from '@/stores/timer';
import { useTasksStore, getCompletedTasks } from '@/stores/tasks';
import { useGardenStore } from '@/stores/garden';
import { useCurrencyStore } from '@/stores/currency';
import { formatDate } from '@/utils/time';
import AnimatedNumber from '@/components/motion/AnimatedNumber';

/* ─── Weekly mock data ─── */
const MOCK_WEEKLY = [
  { day: '周一', minutes: 120 },
  { day: '周二', minutes: 85 },
  { day: '周三', minutes: 150 },
  { day: '周四', minutes: 60 },
  { day: '周五', minutes: 200 },
  { day: '周六', minutes: 175 },
  { day: '周日', minutes: 0 },  // will be replaced by todayMinutes
];

/* ─── SVG Bar Chart ─── */
function WeeklyChart({ todayMinutes }: { todayMinutes: number }) {
  const data = useMemo(() => {
    const arr = [...MOCK_WEEKLY];
    arr[arr.length - 1].minutes = todayMinutes;
    return arr;
  }, [todayMinutes]);

  const maxVal = Math.max(...data.map((d) => d.minutes), 1);
  const barWidth = 36;
  const gap = 16;
  const chartHeight = 160;
  const labelHeight = 28;
  const valueHeight = 20;
  const totalWidth = data.length * barWidth + (data.length - 1) * gap;
  const svgHeight = chartHeight + labelHeight + valueHeight;

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${svgHeight}`}
      width="100%"
      style={{ maxWidth: totalWidth, display: 'block', margin: '0 auto' }}
    >
      {data.map((d, i) => {
        const barH = (d.minutes / maxVal) * chartHeight;
        const x = i * (barWidth + gap);
        const y = valueHeight + (chartHeight - barH);
        const isToday = i === data.length - 1;

        return (
          <g key={d.day}>
            {/* Bar with rounded top */}
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={Math.max(barH, 2)}
              rx={8}
              ry={8}
              fill={isToday ? 'var(--color-primary)' : 'var(--color-primary-light)'}
              opacity={isToday ? 1 : 0.7}
            />
            {/* Value label */}
            <text
              x={x + barWidth / 2}
              y={valueHeight - 4}
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="11"
              fontWeight="500"
            >
              {d.minutes > 0 ? `${d.minutes}m` : ''}
            </text>
            {/* Day label */}
            <text
              x={x + barWidth / 2}
              y={valueHeight + chartHeight + 18}
              textAnchor="middle"
              fill={isToday ? 'var(--color-primary-dark)' : 'var(--text-secondary)'}
              fontSize="12"
              fontWeight={isToday ? '600' : '400'}
            >
              {d.day}
            </text>
            {/* Today indicator dot */}
            {isToday && (
              <circle
                cx={x + barWidth / 2}
                cy={valueHeight + chartHeight + 24}
                r={2.5}
                fill="var(--color-primary)"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ─── Main Component ─── */
export default function DashboardView() {
  const { name, avatar, level, exp, joinDate, bio } = useUserStore();
  const totalSeconds = useTimerStore((s) => s.totalSeconds);
  const todayMinutes = useTimerStore((s) => s.todayMinutes);
  const tasks = useTasksStore((s) => s.tasks);
  const plots = useGardenStore((s) => s.plots);
  const { balance, totalEarned, transactions } = useCurrencyStore();

  const [expToNext, setExpToNext] = useState(getExpToNext());

  useEffect(() => {
    setExpToNext(getExpToNext());
  }, [level]);

  /* ─── Derived data ─── */
  const totalHours = Math.floor(totalSeconds / 3600);
  const completedTasks = tasks.filter((t) => t.completed).length;
  const harvestedCount = plots.filter((p) => !p.plant && p.unlocked).length;
  const streakDays = 3; // hardcoded for now
  const expPercent = expToNext > 0 ? Math.round((exp / expToNext) * 100) : 0;
  const recentTransactions = transactions.slice(0, 5);

  /* ─── Stat cards ─── */
  const statCards = [
    { icon: '🍅', label: '总专注', value: `${totalHours} 小时`, color: 'var(--color-danger)' },
    { icon: '🖊️', label: '总收入', value: `${totalEarned}`, color: 'var(--color-accent)' },
    { icon: '📝', label: '任务完成', value: `${completedTasks} 个`, color: 'var(--color-info)' },
    { icon: '🌱', label: '植物收获', value: `${harvestedCount} 株`, color: 'var(--color-primary)' },
    { icon: '📅', label: '连续天数', value: `${streakDays} 天`, color: 'var(--color-purple)' },
    { icon: '🏆', label: '等级', value: `Lv.${level}`, color: 'var(--color-accent)' },
  ];

  return (
    <div className="page-container">
      {/* ─── User Profile Card ─── */}
      <section className="card animate-fadeInUp" style={{ padding: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          {/* Avatar */}
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: 'var(--bg-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2.8rem',
              flexShrink: 0,
              border: '3px solid var(--color-primary-light)',
            }}
          >
            {avatar}
          </div>

          {/* Info */}
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {name}
              </h2>
              <span className="tag tag-green">Lv.{level}</span>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '12px' }}>
              {bio}
            </p>

            {/* EXP progress */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="progress-bar" style={{ flex: 1 }}>
                <div
                  className="progress-fill"
                  style={{
                    width: `${expPercent}%`,
                    background: 'linear-gradient(90deg, var(--color-primary-light), var(--color-primary))',
                  }}
                />
              </div>
              <span
                style={{
                  color: 'var(--text-muted)',
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap',
                  fontWeight: 500,
                }}
              >
                {exp} / {expToNext} EXP
              </span>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '8px' }}>
              加入于 {formatDate(joinDate)}
            </p>
          </div>
        </div>
      </section>

      {/* ─── 6 Stat Cards ─── */}
      <section className="mt-xl">
        <h2 className="page-title" style={{ fontSize: '1.4rem' }}>数据概览</h2>
        <p className="page-subtitle">你的专注，一点一滴都在积累</p>
        <div className="grid-3 stagger">
          {statCards.map((stat) => (
            <div key={stat.label} className="stat-card animate-fadeInUp">
              <div className="stat-icon">{stat.icon}</div>
              <div>
                <div className="stat-value" style={{ color: stat.color }}>
                  {stat.value}
                </div>
                <div className="stat-label">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Weekly Focus Chart ─── */}
      <section className="mt-xl">
        <h2 className="page-title" style={{ fontSize: '1.4rem' }}>本周专注</h2>
        <p className="page-subtitle">看看这一周的专注趋势吧</p>
        <div className="card" style={{ padding: '28px 24px' }}>
          <WeeklyChart todayMinutes={todayMinutes} />
          <div
            style={{
              marginTop: '16px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '0.85rem',
            }}
          >
            本周累计专注{' '}
            <span style={{ fontWeight: 600, color: 'var(--color-primary-dark)' }}>
              {Math.round(
                (MOCK_WEEKLY.slice(0, 6).reduce((s, d) => s + d.minutes, 0) / 60 * 10
              ) / 10 + todayMinutes / 60)}
            </span>
            {' '}小时
          </div>
        </div>
      </section>

      {/* ─── Recent Transactions ─── */}
      <section className="mt-xl">
        <div className="card animate-fadeInUp" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              💰 最近交易
            </h3>
            <a href="#/achievements" style={{ fontSize: '0.85rem', color: 'var(--color-primary)' }}>
              查看成就 →
            </a>
          </div>
          {recentTransactions.length === 0 ? (
            <div className="empty-state" style={{ padding: '28px 8px' }}>
              <div className="empty-icon">🖊️</div>
              <div className="empty-title">暂无交易</div>
              <div className="empty-description">完成专注即可获得时间铅笔</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {recentTransactions.map((txn) => {
                const isEarn = txn.type === 'earn';
                return (
                  <div
                    key={txn.id}
                    className="flex-between"
                    style={{
                      padding: '12px 0',
                      borderBottom: '1px solid var(--border-light)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          background: isEarn ? '#e8f8ea' : '#fde8e4',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1rem',
                          flexShrink: 0,
                        }}
                      >
                        {isEarn ? '📈' : '📉'}
                      </span>
                      <div>
                        <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                          {txn.reason}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {formatDate(txn.timestamp)}
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: '0.95rem',
                        color: isEarn ? 'var(--color-primary-dark)' : 'var(--color-danger)',
                      }}
                    >
                      {isEarn ? '+' : '-'}{txn.amount}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ─── Balance Summary ─── */}
      <section className="mt-xl mb-xl">
        <div
          className="card animate-fadeInUp"
          style={{
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
            background: 'linear-gradient(135deg, var(--bg-garden) 0%, var(--bg-card) 100%)',
            border: '1px solid var(--color-primary-light)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '2rem' }}>🖊️</span>
            <div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>当前余额</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                <AnimatedNumber value={balance} /> 时间铅笔
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '24px' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>累计获得</div>
              <div style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{totalEarned}</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>累计花费</div>
              <div style={{ fontWeight: 600, color: 'var(--color-danger)' }}>
                {totalEarned - balance}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
