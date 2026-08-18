import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useGoalsStore, MAINLINE_GOALS } from '@/stores/goals';

/* ------------------------------------------------------------------ */
/*  M2 · 新手主线目标进度条（常驻页面顶部，全部完成后可收起）              */
/* ------------------------------------------------------------------ */
const GoalProgressBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const done = useGoalsStore((s) => s.done);
  const dismissed = useGoalsStore((s) => s.dismissed);
  const dismissGuide = useGoalsStore((s) => s.dismissGuide);

  const doneCount = MAINLINE_GOALS.filter((g) => done[g.id]).length;
  const allDone = doneCount === MAINLINE_GOALS.length;

  if (dismissed) return null;

  return (
    <div className="goal-bar animate-fadeInUp">
      <div className="goal-bar-inner">
        {/* Left — label + progress */}
        <div className="goal-bar-left">
          <span className="goal-bar-title">
            {allDone ? '🎉 新手目标全部达成！' : '🧭 新手目标'}
          </span>
          <div className="goal-bar-track" title={`${doneCount}/${MAINLINE_GOALS.length}`}>
            <div
              className="goal-bar-fill"
              style={{ width: `${(doneCount / MAINLINE_GOALS.length) * 100}%` }}
            />
          </div>
          <span className="goal-bar-count">
            {doneCount}/{MAINLINE_GOALS.length}
          </span>
        </div>

        {/* Middle — step chips */}
        <div className="goal-bar-steps">
          {MAINLINE_GOALS.map((g) => {
            const isDone = done[g.id];
            const isHere = location.pathname === g.route;
            return (
              <button
                key={g.id}
                className={`goal-step-chip ${isDone ? 'goal-step--done' : ''} ${isHere ? 'goal-step--here' : ''}`}
                title={isDone ? `${g.title}（已完成）` : g.hint}
                onClick={() => {
                  if (!isDone && !isHere) navigate(g.route);
                }}
              >
                <span className="goal-step-emoji">{isDone ? '✅' : g.emoji}</span>
                <span className="goal-step-label">{g.title}</span>
              </button>
            );
          })}
        </div>

        {/* Right — dismiss when complete */}
        {allDone && (
          <button className="btn btn-ghost btn-sm goal-bar-dismiss" onClick={dismissGuide} title="收起目标栏">
            ✕
          </button>
        )}
      </div>
    </div>
  );
};

export default GoalProgressBar;
