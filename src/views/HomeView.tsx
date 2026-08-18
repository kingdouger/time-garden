import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTimerStore } from '@/stores/timer';
import { useCurrencyStore } from '@/stores/currency';
import { useGardenStore, PlantType } from '@/stores/garden';
import { useTasksStore } from '@/stores/tasks';
import { useUserStore } from '@/stores/user';
import { getGreeting } from '@/utils/time';

/* ─── Plant emoji mapping ─── */
const PLANT_EMOJI: Record<PlantType, string> = {
  flower: '🌸',
  sunflower: '🌻',
  tree: '🌳',
  rose: '🌹',
  tulip: '🌷',
  cactus: '🌵',
  cherry: '🌸',
};

const STAGE_EMOJI: Record<string, string> = {
  seed: '🟤',
  sprout: '🌱',
  growing: '🌿',
  bloomed: '',  // use plant-type emoji
  withered: '🍂',
};

function getPlantEmoji(type: PlantType, stage: string): string {
  if (stage === 'bloomed') return PLANT_EMOJI[type] ?? '🌸';
  return STAGE_EMOJI[stage] ?? '🌱';
}

/* ─── Floating decorations ─── */
const FLOATING_DECOR = [
  { emoji: '🌸', top: '8%', left: '5%', delay: '0s', size: '1.8rem' },
  { emoji: '🌿', top: '15%', right: '8%', delay: '0.8s', size: '1.6rem' },
  { emoji: '☁️', top: '5%', right: '25%', delay: '1.5s', size: '2rem' },
  { emoji: '🌸', bottom: '12%', left: '12%', delay: '2s', size: '1.4rem' },
  { emoji: '🍃', bottom: '8%', right: '10%', delay: '0.4s', size: '1.5rem' },
];

/* ─── Time-of-day greeting suffix ─── */
function getGreetingSuffix(): string {
  const h = new Date().getHours();
  if (h < 6) return '注意休息哦 🌙';
  if (h < 12) return '今天也要好好专注哦 ☀️';
  if (h < 14) return '午休后来一轮专注吧 🌤️';
  if (h < 18) return '下午也要加油哦 🌈';
  return '晚上也要珍惜时间哦 🌟';
}

export default function HomeView() {
  const todayMinutes = useTimerStore((s) => s.todayMinutes);
  const balance = useCurrencyStore((s) => s.balance);
  const plots = useGardenStore((s) => s.plots);
  const tasks = useTasksStore((s) => s.tasks);
  const name = useUserStore((s) => s.name);

  const [greeting, setGreeting] = useState(getGreeting());

  useEffect(() => {
    setGreeting(getGreeting());
  }, []);

  /* ─── Derived data ─── */
  const plantedCount = plots.filter((p) => p.plant !== null).length;
  const completedToday = tasks.filter((t) => {
    if (!t.completed || !t.completedAt) return false;
    const d = new Date(t.completedAt);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }).length;

  /* ─── Quick stats ─── */
  const quickStats = [
    { icon: '🍅', label: '今日专注', value: `${todayMinutes} 分钟` },
    { icon: '🖊️', label: '时间铅笔', value: `${balance}` },
    { icon: '🌱', label: '花园植物', value: `${plantedCount} 株` },
    { icon: '✅', label: '今日完成', value: `${completedToday} 个` },
  ];

  /* ─── Garden preview (first 6 planted plots, or first 6 unlocked) ─── */
  const gardenPreview = plots
    .filter((p) => p.unlocked && p.plant)
    .slice(0, 6);

  // Fill remaining slots with empty unlocked plots for a 6-cell grid
  const emptySlots = Math.max(0, 6 - gardenPreview.length);
  const previewCells: { emoji: string; label: string; hasPlant: boolean }[] = [
    ...gardenPreview.map((p) => ({
      emoji: getPlantEmoji(p.plant!.type, p.plant!.stage),
      label: p.plant!.type,
      hasPlant: true,
    })),
    ...Array.from({ length: emptySlots }, () => ({
      emoji: '·',
      label: '空地',
      hasPlant: false,
    })),
  ];

  /* ─── AI gardener message ─── */
  const aiMessages = [
    '每一朵花开，都是你专注的印记。今天的花园因你的努力而更加美丽。',
    '阳光洒在花瓣上，微风轻拂过绿叶。你的每一分专注，都在让这个世界变得更温柔。',
    '时间是最珍贵的种子，而你正在用它培育出最美的花园。',
    '不要着急，每一株植物都有自己的花期。你的努力，终会迎来满园芬芳。',
  ];
  const dayIndex = new Date().getDate() % aiMessages.length;
  const aiMessage = aiMessages[dayIndex];

  return (
    <div className="page-container">
      {/* ─── Hero Section ─── */}
      <section
        className="card animate-fadeInUp"
        style={{
          textAlign: 'center',
          padding: '48px 24px 40px',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(180deg, var(--bg-garden) 0%, var(--bg-card) 100%)',
        }}
      >
        {/* Floating decorations */}
        {FLOATING_DECOR.map((d, i) => (
          <span
            key={i}
            className="animate-float"
            style={{
              position: 'absolute',
              opacity: 0.25,
              animationDelay: d.delay,
              fontSize: d.size,
              top: d.top,
              left: d.left,
              right: d.right,
              bottom: d.bottom,
              pointerEvents: 'none',
            }}
          >
            {d.emoji}
          </span>
        ))}

        <div style={{ position: 'relative', zIndex: 1 }}>
          <h1
            className="page-title"
            style={{ fontSize: '2rem', marginBottom: '8px', lineHeight: 1.4 }}
          >
            {greeting}，{name}！
          </h1>
          <p
            className="page-subtitle"
            style={{ fontSize: '1.05rem', marginBottom: '28px', color: 'var(--text-secondary)' }}
          >
            {getGreetingSuffix()}
          </p>

          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/timer" className="btn btn-primary btn-lg">
              🍅 开始专注
            </Link>
            <Link to="/garden" className="btn btn-outline btn-lg">
              🌻 我的花园
            </Link>
          </div>
        </div>
      </section>

      {/* ─── Quick Stats ─── */}
      <section className="mt-xl">
        <div className="grid-4 stagger">
          {quickStats.map((stat) => (
            <div key={stat.label} className="stat-card animate-fadeInUp">
              <div className="stat-icon">{stat.icon}</div>
              <div>
                <div className="stat-value">{stat.value}</div>
                <div className="stat-label">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Two-column: Garden Preview + AI Message ─── */}
      <section className="mt-xl">
        <div className="grid-2">
          {/* Garden Preview */}
          <div className="card animate-fadeInUp" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                🌿 今日花园
              </h2>
              <Link to="/garden" className="btn btn-ghost btn-sm">
                查看全部
              </Link>
            </div>
            {gardenPreview.length === 0 ? (
              <div className="empty-state" style={{ padding: '24px 12px' }}>
                <div className="empty-icon">🌱</div>
                <div className="empty-title">花园还是空的</div>
                <div className="empty-description">完成一个专注，种下你的第一株植物吧！</div>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '10px',
                }}
              >
                {previewCells.map((cell, i) => (
                  <div
                    key={i}
                    style={{
                      aspectRatio: '1',
                      borderRadius: 'var(--border-radius-md)',
                      background: cell.hasPlant ? 'var(--bg-garden)' : 'var(--bg-secondary)',
                      border: cell.hasPlant
                        ? '1.5px solid var(--color-primary-light)'
                        : '1.5px dashed var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.8rem',
                      transition: 'transform 0.2s ease',
                    }}
                  >
                    <span className={cell.hasPlant ? 'animate-float' : ''} style={{ animationDelay: `${i * 0.3}s` }}>
                      {cell.emoji}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AI Gardener Message */}
          <div className="card animate-fadeInUp" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
              <div
                className="animate-float"
                style={{
                  fontSize: '2.8rem',
                  lineHeight: 1,
                  flexShrink: 0,
                }}
              >
                🧑‍🌾
              </div>
              <div>
                <div
                  style={{
                    fontWeight: 600,
                    color: 'var(--color-primary-dark)',
                    marginBottom: '8px',
                    fontSize: '0.95rem',
                  }}
                >
                  园丁寄语
                </div>
                <p
                  style={{
                    color: 'var(--text-secondary)',
                    lineHeight: 1.8,
                    fontSize: '0.95rem',
                    fontStyle: 'italic',
                  }}
                >
                  「{aiMessage}」
                </p>
              </div>
            </div>

            {/* Mini encouragement */}
            <div
              style={{
                marginTop: '20px',
                padding: '12px 16px',
                background: 'var(--bg-secondary)',
                borderRadius: 'var(--border-radius-md)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <span style={{ fontSize: '1.3rem' }}>💡</span>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                {todayMinutes === 0
                  ? '新的一天，来种下一颗专注的种子吧！'
                  : todayMinutes < 30
                    ? '好的开始是成功的一半，继续加油！'
                    : todayMinutes < 120
                      ? '已经专注了不少时间，花园在茁壮成长！'
                      : '太厉害了！今天是专注满满的一天！'}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
