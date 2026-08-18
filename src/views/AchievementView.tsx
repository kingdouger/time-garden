import { useState, useEffect, useMemo, useRef } from 'react';
import {
  useAchievementStore,
  ACHIEVEMENTS,
  CATEGORIES,
  type AchievementCategory,
  type ComputedAchievement,
} from '@/stores/achievement';
import { useTimerStore } from '@/stores/timer';
import { useCurrencyStore } from '@/stores/currency';
import { useGardenStore } from '@/stores/garden';
import MotionButton from '@/components/motion/MotionButton';

type FilterKey = 'all' | AchievementCategory;

const RARITY_LABELS: Record<string, string> = {
  common: '普通', rare: '稀有', epic: '史诗', legendary: '传说',
};

function computeCurrent(id: string, pomodoros: number, totalEarned: number, totalSpent: number, plots: ReturnType<typeof useGardenStore.getState>['plots']): number {
  switch (id) {
    case 'b1': return 1;
    case 'b2': return Math.min(pomodoros, 1);
    case 'b3': return Math.min(plots.filter(p => p.plant).length, 1);
    case 'b4': return Math.min(Math.max(plots.filter(p => p.unlocked).length - 9, 0), 1);
    case 'f1': case 'f2': case 'f3': case 'f4':
      return pomodoros;
    case 'p1': case 'p4':
      return plots.filter(p => !p.plant && p.unlocked).length;
    case 'p2': {
      const types = new Set(plots.filter(p => p.plant).map(p => p.plant!.type));
      return Math.min(types.size, 3);
    }
    case 'p3':
      return plots.filter(p => p.unlocked).length;
    case 'w1': case 'w2': case 'w3':
      return totalEarned;
    case 'w4':
      return totalSpent;
    default: return 0;
  }
}

export default function AchievementView() {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [toastVisible, setToastVisible] = useState<Record<string, boolean>>({});
  const displayedRef = useRef<Set<string>>(new Set());

  const toasts = useAchievementStore((s) => s.toasts);
  const dismissToast = useAchievementStore((s) => s.dismissToast);
  const checkUnlocks = useAchievementStore((s) => s.checkUnlocks);
  const unlockedIds = useAchievementStore((s) => s.unlockedIds);

  // Read source stores for progress computation
  const completedPomodoros = useTimerStore((s) => s.completedPomodoros);
  const totalEarned = useCurrencyStore((s) => s.totalEarned);
  const totalSpent = useCurrencyStore((s) => s.totalSpent);
  const plots = useGardenStore((s) => s.plots);

  // Compute all achievements with live progress
  const achievements = useMemo<ComputedAchievement[]>(() => {
    return ACHIEVEMENTS.map((def) => {
      const current = computeCurrent(def.id, completedPomodoros, totalEarned, totalSpent, plots);
      return {
        ...def,
        current,
        progress: Math.min(current / def.target, 1),
        unlocked: unlockedIds.includes(def.id),
      };
    });
  }, [completedPomodoros, totalEarned, totalSpent, plots, unlockedIds]);

  // Check for new unlocks whenever computed data changes
  useEffect(() => {
    checkUnlocks();
  }, [completedPomodoros, totalEarned, totalSpent, plots, checkUnlocks]);

  // Handle toast display with animation timing
  useEffect(() => {
    for (const toast of toasts) {
      if (!displayedRef.current.has(toast.id)) {
        displayedRef.current.add(toast.id);
        setToastVisible((prev) => ({ ...prev, [toast.id]: true }));

        setTimeout(() => {
          setToastVisible((prev) => ({ ...prev, [toast.id]: false }));
        }, 2500);

        setTimeout(() => {
          dismissToast(toast.id);
        }, 2900);
      }
    }
  }, [toasts, dismissToast]);

  // Filter & group
  const filtered = filter === 'all'
    ? achievements
    : achievements.filter((a) => a.category === filter);

  const grouped = CATEGORIES.map((cat) => ({
    ...cat,
    items: achievements.filter((a) => a.category === cat.key),
  }));

  // Next goal — closest to unlocking
  const nextGoal = useMemo(() => {
    const locked = achievements.filter((a) => !a.unlocked);
    if (locked.length === 0) return null;
    return locked.reduce((best, a) => a.progress > best.progress ? a : best);
  }, [achievements]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const totalPercent = Math.round((unlockedCount / achievements.length) * 100);

  return (
    <div className="achievement-page">
      {/* ─── Header ─── */}
      <div className="achievement-header">
        <div className="achievement-header-content">
          <h1 className="achievement-header-title">🏆 成就殿堂</h1>
          <p className="achievement-header-sub">
            已解锁 {unlockedCount}/{achievements.length} · {totalPercent}%
          </p>
          <div className="achievement-header-bar">
            <div
              className="achievement-header-fill"
              style={{ width: `${totalPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* ─── Next Goal Banner ─── */}
      {nextGoal && (
        <div className="next-goal-banner">
          <div className="next-goal-left">
            <span className="next-goal-icon">{nextGoal.icon}</span>
            <div>
              <div className="next-goal-label">下一个目标</div>
              <div className="next-goal-name">{nextGoal.name}</div>
              <div className="next-goal-desc">{nextGoal.desc}</div>
            </div>
          </div>
          <div className="next-goal-progress">
            <div className="next-goal-bar">
              <div
                className="next-goal-fill"
                style={{ width: `${nextGoal.progress * 100}%` }}
              />
            </div>
            <span className="next-goal-text">
              {nextGoal.current}/{nextGoal.target}
            </span>
          </div>
        </div>
      )}

      {/* ─── Filter Tabs ─── */}
      <div className="achievement-filters">
        <MotionButton
          variant={filter === 'all' ? 'primary' : 'ghost'}
          className={`filter-tab${filter === 'all' ? ' active' : ''}`}
          onClick={() => setFilter('all')}
        >
          全部
        </MotionButton>
        {CATEGORIES.map((cat) => (
          <MotionButton
            key={cat.key}
            variant={filter === cat.key ? 'primary' : 'ghost'}
            className={`filter-tab${filter === cat.key ? ' active' : ''}`}
            onClick={() => setFilter(cat.key)}
            style={
              filter === cat.key
                ? { background: cat.color, borderColor: cat.color }
                : undefined
            }
          >
            {cat.icon} {cat.label}
          </MotionButton>
        ))}
      </div>

      {/* ─── Content ─── */}
      {filter === 'all' ? (
        <div className="achievement-categories">
          {grouped.map((cat) => (
            <section key={cat.key} className="achievement-category">
              <div
                className="category-header"
                style={{ background: cat.gradient }}
              >
                <span className="category-icon">{cat.icon}</span>
                <div>
                  <h2 className="category-title">{cat.label}</h2>
                  <p className="category-count">
                    {cat.items.filter((a) => a.unlocked).length}/{cat.items.length} 已解锁
                  </p>
                </div>
              </div>
              <div className="achievement-grid">
                {cat.items.map((ach) => (
                  <AchievementCard key={ach.id} achievement={ach} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="achievement-grid">
          {filtered.map((ach) => (
            <AchievementCard key={ach.id} achievement={ach} />
          ))}
        </div>
      )}

      {/* ─── Unlock Toasts ─── */}
      <div className="achievement-toasts">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`achievement-toast${toastVisible[toast.id] ? ' show' : ' hide'}`}
          >
            <span className="achievement-toast-icon">{toast.icon}</span>
            <div className="achievement-toast-text">
              <div className="achievement-toast-label">成就解锁!</div>
              <div className="achievement-toast-name">{toast.name}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Achievement Card ──────────────────────────────────────────────────────────

function AchievementCard({ achievement: ach }: { achievement: ComputedAchievement }) {
  const pct = Math.round(ach.progress * 100);

  return (
    <div
      className={[
        'achievement-card',
        `rarity-${ach.rarity}`,
        ach.unlocked ? 'unlocked' : 'locked',
      ].join(' ')}
    >
      {/* Icon area */}
      <div className="achievement-icon-wrap">
        <span className="achievement-icon">{ach.icon}</span>
        {!ach.unlocked && (
          <div className="achievement-lock-overlay">
            <span className="lock-icon">🔒</span>
          </div>
        )}
        {ach.unlocked && <div className="achievement-check">✓</div>}
      </div>

      {/* Info */}
      <div className="achievement-info">
        <div className="achievement-name">{ach.name}</div>
        <div className="achievement-desc">{ach.desc}</div>
        <div className="achievement-meta">
          <span className={`rarity-tag rarity-${ach.rarity}`}>
            {RARITY_LABELS[ach.rarity]}
          </span>
        </div>
      </div>

      {/* Progress */}
      <div className="achievement-progress-wrap">
        <div className="achievement-progress">
          <div
            className="achievement-progress-fill"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="achievement-progress-text">
          {ach.current}/{ach.target}
        </span>
      </div>
    </div>
  );
}
