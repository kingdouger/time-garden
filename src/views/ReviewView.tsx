import { useState, useEffect, useMemo } from 'react';
import { useGardenStore } from '@/stores/garden';
import { useCurrencyStore } from '@/stores/currency';
import { useUserStore } from '@/stores/user';
import { saveState, loadState } from '@/utils/storage';
import { formatDate } from '@/utils/time';
import MotionButton from '@/components/motion/MotionButton';
import { playReward } from '@/utils/sfx';

/* ------------------------------------------------------------------ */
/*  Types & constants                                                  */
/* ------------------------------------------------------------------ */
interface DailyReview {
  date: string;
  goal1: string;
  goal2: string;
  goal3: string;
  mood: string;
  intention: string;
  submittedAt: string;
}

const MOOD_OPTIONS = [
  { emoji: '😊', label: '开心' },
  { emoji: '😐', label: '一般' },
  { emoji: '😔', label: '低落' },
  { emoji: '😤', label: '烦躁' },
  { emoji: '🥱', label: '疲惫' },
  { emoji: '😰', label: '焦虑' },
];

const STORAGE_KEY = 'daily-reviews';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */
const getTodayStr = (): string => formatDate(new Date());

const getYesterdayStr = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatDate(d);
};

const loadReviews = (): DailyReview[] => loadState<DailyReview[]>(STORAGE_KEY) ?? [];

const saveReviews = (reviews: DailyReview[]): void => saveState(STORAGE_KEY, reviews);

const calculateStreak = (reviews: DailyReview[]): number => {
  if (reviews.length === 0) return 0;
  const dates = new Set(reviews.map((r) => r.date));
  let streak = 0;
  const d = new Date();
  if (!dates.has(formatDate(d))) {
    d.setDate(d.getDate() - 1);
  }
  while (dates.has(formatDate(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */
export default function ReviewView() {
  const plots = useGardenStore((s) => s.plots);
  const updateGrowth = useGardenStore((s) => s.updateGrowth);
  const earnTimeCoins = useCurrencyStore((s) => s.earnTimeCoins);
  const addExp = useUserStore((s) => s.addExp);

  const [reviews, setReviews] = useState<DailyReview[]>([]);
  const [goal1, setGoal1] = useState('');
  const [goal2, setGoal2] = useState('');
  const [goal3, setGoal3] = useState('');
  const [mood, setMood] = useState('');
  const [intention, setIntention] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  /* ── init ── */
  useEffect(() => {
    const loaded = loadReviews();
    setReviews(loaded);
    const todayStr = getTodayStr();
    const todayReview = loaded.find((r) => r.date === todayStr);
    if (todayReview) {
      setGoal1(todayReview.goal1);
      setGoal2(todayReview.goal2);
      setGoal3(todayReview.goal3);
      setMood(todayReview.mood);
      setIntention(todayReview.intention);
      setSubmitted(true);
    }
  }, []);

  /* ── derived ── */
  const streak = useMemo(() => calculateStreak(reviews), [reviews]);
  const yesterdayStr = getYesterdayStr();
  const yesterdayReview = reviews.find((r) => r.date === yesterdayStr);

  const pastReviews = useMemo(() => {
    const todayStr = getTodayStr();
    return reviews.filter((r) => r.date !== todayStr).slice(0, 10);
  }, [reviews]);

  /* ── submit ── */
  const handleSubmit = () => {
    if (!mood) return;

    const todayStr = getTodayStr();
    const review: DailyReview = {
      date: todayStr,
      goal1: goal1.trim(),
      goal2: goal2.trim(),
      goal3: goal3.trim(),
      mood,
      intention: intention.trim(),
      submittedAt: new Date().toISOString(),
    };

    const updated = [review, ...reviews.filter((r) => r.date !== todayStr)];
    setReviews(updated);
    saveReviews(updated);
    setSubmitted(true);

    /* Water all plants +15 growth */
    plots.forEach((plot, idx) => {
      if (plot.plant) {
        updateGrowth(idx, 15);
      }
    });

    /* Rewards: +20 pencils, +30 exp */
    earnTimeCoins(20, '每日回顾奖励');
    addExp(30);
    playReward();

    /* Celebration animation */
    setShowCelebration(true);
    setTimeout(() => setShowCelebration(false), 2500);
  };

  /* ------------------------------------------------------------------ */
  /*  Render                                                             */
  /* ------------------------------------------------------------------ */
  return (
    <div className="page-container animate-fadeInUp">
      {/* Header */}
      <div className="mb-lg">
        <h1 className="page-title">🌙 每日回顾</h1>
        <p className="page-subtitle">回顾今天，规划明天，让花园茁壮成长</p>
      </div>

      {/* Stats row */}
      <div className="grid-3 mb-lg stagger">
        <div className="stat-card animate-fadeInUp">
          <div className="stat-icon">🔥</div>
          <div>
            <div className="stat-value">{streak} 天</div>
            <div className="stat-label">连续复盘</div>
          </div>
        </div>
        <div className="stat-card animate-fadeInUp">
          <div className="stat-icon">📝</div>
          <div>
            <div className="stat-value">{reviews.length} 次</div>
            <div className="stat-label">总回顾次数</div>
          </div>
        </div>
        <div className="stat-card animate-fadeInUp">
          <div className="stat-icon">🌿</div>
          <div>
            <div className="stat-value">{plots.filter((p) => p.plant).length} 株</div>
            <div className="stat-label">花园植物数</div>
          </div>
        </div>
      </div>

      {/* Split layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 'var(--space-lg)' }}>
        {/* ─── Left: Today's planning ─── */}
        <div>
          {/* Goals */}
          <div className="card mb-lg">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
              📌 今日三个小目标
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              <input
                className="input"
                placeholder="1. 今天最重要的事..."
                value={goal1}
                onChange={(e) => setGoal1(e.target.value)}
                disabled={submitted}
              />
              <input
                className="input"
                placeholder="2. 次要任务..."
                value={goal2}
                onChange={(e) => setGoal2(e.target.value)}
                disabled={submitted}
              />
              <input
                className="input"
                placeholder="3. 额外想完成的事..."
                value={goal3}
                onChange={(e) => setGoal3(e.target.value)}
                disabled={submitted}
              />
            </div>
          </div>

          {/* Mood */}
          <div className="card mb-lg">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
              今天的心情
            </h3>
            <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
              {MOOD_OPTIONS.map((opt) => (
                <MotionButton
                  key={opt.emoji}
                  variant="secondary"
                  onClick={() => !submitted && setMood(opt.emoji)}
                  disabled={submitted}
                  className="mood-btn"
                  style={{
                    fontSize: '1.6rem',
                    padding: '10px 16px',
                    border:
                      mood === opt.emoji
                        ? '2px solid var(--color-primary)'
                        : '1.5px solid var(--border-color)',
                    backgroundColor:
                      mood === opt.emoji ? 'rgba(109,186,122,0.12)' : 'transparent',
                    transition: 'all var(--transition-fast)',
                  }}
                  title={opt.label}
                >
                  {opt.emoji}
                </MotionButton>
              ))}
            </div>
            {mood && (
              <div className="text-secondary mt-sm" style={{ fontSize: '0.85rem' }}>
                当前心情：{MOOD_OPTIONS.find((o) => o.emoji === mood)?.label ?? mood}
              </div>
            )}
          </div>

          {/* Intention */}
          <div className="card mb-lg">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
              💭 今天的意图
            </h3>
            <textarea
              className="input"
              placeholder="今天学到了什么？有什么感悟？明天的计划是？"
              value={intention}
              onChange={(e) => setIntention(e.target.value)}
              disabled={submitted}
              rows={4}
            />
          </div>

          {/* Submit */}
          {!submitted ? (
            <MotionButton
              variant="primary"
              size="lg"
              onClick={handleSubmit}
              disabled={!mood}
              style={{ width: '100%' }}
            >
              提交复盘 🌱
            </MotionButton>
          ) : (
            <div
              className="card"
              style={{
                textAlign: 'center',
                padding: '20px',
                border: '1px solid var(--color-primary)',
                backgroundColor: 'rgba(109,186,122,0.06)',
              }}
            >
              <div style={{ fontSize: '1.5rem', marginBottom: '8px' }}>✅</div>
              <div style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                今日复盘已提交！
              </div>
              <div className="text-secondary" style={{ fontSize: '0.85rem', marginTop: '4px' }}>
                所有植物已浇水 (+15 生长值)，获得 20 🖊️ + 30 经验
              </div>
            </div>
          )}
        </div>

        {/* ─── Right: Yesterday + History ─── */}
        <div>
          {/* Yesterday review */}
          <div className="card mb-lg">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
              📅 昨日回顾
            </h3>
            {yesterdayReview ? (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-sm)',
                    marginBottom: 'var(--space-sm)',
                  }}
                >
                  <span style={{ fontSize: '1.5rem' }}>{yesterdayReview.mood}</span>
                  <span className="tag tag-green">{yesterdayReview.date}</span>
                </div>
                {(yesterdayReview.goal1 || yesterdayReview.goal2 || yesterdayReview.goal3) && (
                  <div style={{ marginBottom: 'var(--space-sm)' }}>
                    <div className="text-muted" style={{ fontSize: '0.8rem', marginBottom: '4px' }}>
                      目标：
                    </div>
                    {[yesterdayReview.goal1, yesterdayReview.goal2, yesterdayReview.goal3]
                      .filter(Boolean)
                      .map((g, i) => (
                        <div
                          key={i}
                          className="text-secondary"
                          style={{ fontSize: '0.85rem', paddingLeft: '8px' }}
                        >
                          • {g}
                        </div>
                      ))}
                  </div>
                )}
                {yesterdayReview.intention && (
                  <div>
                    <div className="text-muted" style={{ fontSize: '0.8rem', marginBottom: '4px' }}>
                      感悟：
                    </div>
                    <div
                      className="text-secondary"
                      style={{
                        fontSize: '0.85rem',
                        padding: '8px 12px',
                        backgroundColor: 'var(--bg-secondary)',
                        borderRadius: 'var(--border-radius-sm)',
                        lineHeight: 1.6,
                      }}
                    >
                      {yesterdayReview.intention}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="text-muted"
                style={{ fontSize: '0.85rem', textAlign: 'center', padding: '16px 0' }}
              >
                昨日未进行回顾
              </div>
            )}
          </div>

          {/* Review history */}
          <div className="card">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
              📜 回顾历史
            </h3>
            {pastReviews.length === 0 ? (
              <div
                className="text-muted"
                style={{ fontSize: '0.85rem', textAlign: 'center', padding: '16px 0' }}
              >
                暂无历史记录
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                {pastReviews.map((review) => (
                  <div
                    key={review.date}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-sm)',
                      padding: '8px 12px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: 'var(--border-radius-sm)',
                    }}
                  >
                    <span style={{ fontSize: '1.2rem' }}>{review.mood}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{review.date}</div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        {[review.goal1, review.goal2, review.goal3].filter(Boolean).length} 个目标
                      </div>
                    </div>
                    <span className="tag tag-green" style={{ fontSize: '0.7rem' }}>
                      已完成
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Celebration overlay ── */}
      {showCelebration && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2500,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            className="animate-celebrate"
            style={{
              fontSize: '5rem',
              textShadow: '0 4px 20px rgba(109,186,122,0.3)',
            }}
          >
            🌱
          </div>
          {/* Floating particles */}
          {['🌿', '🌸', '✨', '🌻', '💚', '🍃'].map((emoji, i) => (
            <div
              key={i}
              className="animate-celebrate"
              style={{
                position: 'absolute',
                fontSize: '2rem',
                top: `${20 + Math.random() * 60}%`,
                left: `${10 + Math.random() * 80}%`,
                animationDelay: `${i * 0.12}s`,
                opacity: 0.8,
              }}
            >
              {emoji}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
