/**
 * FocusGoalCard — 每日目标 + 连续专注天数
 */
import React from 'react';
import { getRecentDays } from '@/stores/timer';

interface FocusGoalCardProps {
  completedPomodoros: number;
  dailyGoal: number;
  streak: number;
  onSetGoal: (goal: number) => void;
}

const FocusGoalCard: React.FC<FocusGoalCardProps> = ({
  completedPomodoros, dailyGoal, streak, onSetGoal,
}) => {
  const goalReached = completedPomodoros >= dailyGoal;
  const progress = Math.min(completedPomodoros / dailyGoal, 1);
  const recentDays = getRecentDays(7);

  return (
    <div className="card focus-goal-card">
      {/* Daily goal */}
      <div style={{ marginBottom: '16px' }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginBottom: '8px',
        }}>
          <span style={{ color: '#4e4238', fontWeight: 600, fontSize: '0.9rem' }}>
            🎯 今日目标
          </span>
          <span style={{
            color: goalReached ? '#7ba888' : '#c08858',
            fontWeight: 700, fontSize: '0.95rem',
          }}>
            🍅 {completedPomodoros}/{dailyGoal}
            {goalReached && ' ✨'}
          </span>
        </div>
        {/* Progress bar */}
        <div className="goal-progress-bar">
          <div
            className="goal-progress-fill"
            style={{
              width: `${progress * 100}%`,
              background: goalReached
                ? 'linear-gradient(90deg, #7ba888, #8ed49a)'
                : 'linear-gradient(90deg, #c08858, #f0a070)',
            }}
          />
        </div>
        {goalReached && (
          <div style={{
            textAlign: 'center', color: '#7ba888', fontSize: '0.85rem',
            marginTop: '6px', fontWeight: 600,
          }}>
            🌼 今日目标已达成！
          </div>
        )}
        {/* Goal adjuster */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          marginTop: '8px', justifyContent: 'center',
        }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => onSetGoal(Math.max(1, dailyGoal - 1))}
            style={{ padding: '2px 8px', fontSize: '0.8rem' }}
          >
            −
          </button>
          <span style={{ color: '#7a6c5c', fontSize: '0.8rem' }}>目标 {dailyGoal} 个番茄</span>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => onSetGoal(Math.min(20, dailyGoal + 1))}
            style={{ padding: '2px 8px', fontSize: '0.8rem' }}
          >
            +
          </button>
        </div>
      </div>

      {/* Streak */}
      <div style={{
        textAlign: 'center', padding: '10px 0',
        borderTop: '1px solid #f0ebe3',
      }}>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#c08858' }}>
          🔥 {streak}
        </div>
        <div style={{ color: '#7a6c5c', fontSize: '0.8rem' }}>
          连续专注天数
        </div>
      </div>

      {/* 7-day mini chart */}
      <div style={{
        display: 'flex', gap: '4px', justifyContent: 'center',
        marginTop: '12px', alignItems: 'flex-end',
      }}>
        {recentDays.map((d) => {
          const maxCount = Math.max(dailyGoal, ...recentDays.map(r => r.count), 1);
          const height = Math.max(4, (d.count / maxCount) * 40);
          const isToday = d.date === recentDays[recentDays.length - 1].date;
          return (
            <div key={d.date} style={{ textAlign: 'center' }}>
              <div
                style={{
                  width: '18px', height: `${height}px`,
                  background: d.count >= dailyGoal
                    ? '#7ba888'
                    : d.count > 0 ? '#c08858' : '#e8ddd0',
                  borderRadius: '4px 4px 0 0',
                  transition: 'height 0.3s ease',
                }}
                title={`${d.date}: ${d.count} 个番茄`}
              />
              <div style={{
                fontSize: '0.6rem', color: isToday ? '#4e4238' : '#a89888',
                marginTop: '2px', fontWeight: isToday ? 600 : 400,
              }}>
                {isToday ? '今' : d.date.slice(8)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(FocusGoalCard);
