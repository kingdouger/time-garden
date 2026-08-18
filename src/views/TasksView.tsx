import { useState, useMemo } from 'react';
import { useTasksStore } from '@/stores/tasks';
import type { Task, Priority } from '@/stores/tasks';
import { useUserStore } from '@/stores/user';
import MotionButton from '@/components/motion/MotionButton';
import { playReward, playLevelUp } from '@/utils/sfx';
import {
  type Difficulty,
  DIFFICULTY_LABELS,
  DIFFICULTY_EMOJI,
  TASK_REWARD,
  DIFFICULTY_POMODORO_REQ,
} from '@/config/economy';

// ─── Constants ────────────────────────────────────────────────────────────────

const FILTER_OPTIONS = [
  { id: 'all', name: '全部', icon: '📋' },
  { id: 'work', name: '工作', icon: '💼' },
  { id: 'study', name: '学习', icon: '📚' },
  { id: 'life', name: '生活', icon: '🏠' },
  { id: 'health', name: '健康', icon: '💪' },
];

const PRIORITY_CONFIG: Record<Priority, { emoji: string; label: string; tagClass: string }> = {
  high: { emoji: '🔴', label: '高', tagClass: 'tag-red' },
  medium: { emoji: '🟡', label: '中', tagClass: 'tag-gold' },
  low: { emoji: '🟢', label: '低', tagClass: 'tag-green' },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function TasksView() {
  const tasks = useTasksStore((s) => s.tasks);
  const categories = useTasksStore((s) => s.categories);
  const addTask = useTasksStore((s) => s.addTask);
  const toggleTask = useTasksStore((s) => s.toggleTask);
  const deleteTask = useTasksStore((s) => s.deleteTask);
  const claimTaskReward = useTasksStore((s) => s.claimTaskReward);

  const addExp = useUserStore((s) => s.addExp);

  const [filterCategory, setFilterCategory] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [celebratingTaskId, setCelebratingTaskId] = useState<string | null>(null);
  const [claimToast, setClaimToast] = useState<string | null>(null);

  // ─── Form State ─────────────────────────────────────────────────────────────
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('work');
  const [formPriority, setFormPriority] = useState<Priority>('medium');
  const [formDifficulty, setFormDifficulty] = useState<Difficulty>('normal');
  const [formPomodoros, setFormPomodoros] = useState(1);

  // ─── Stats ──────────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const allTasks = useTasksStore.getState().tasks.filter((t) => t.id && t.title?.trim());
    const total = allTasks.length;
    const completed = allTasks.filter((t) => t.completed).length;
    const pending = total - completed;
    return { total, completed, pending };
  }, [tasks]);

  // ─── Filtered Tasks ─────────────────────────────────────────────────────────
  // Filter out dirty data: tasks with no id or blank title (historical artifact)
  const cleanTasks = useMemo(() => {
    return tasks.filter((t) => t.id && t.title?.trim());
  }, [tasks]);

  const { pendingList, completedList } = useMemo(() => {
    const source = filterCategory === 'all' ? cleanTasks : cleanTasks.filter((t) => t.categoryId === filterCategory);
    const pending = source.filter((t) => !t.completed);
    const completed = source.filter((t) => t.completed);
    return { pendingList: pending, completedList: completed };
  }, [cleanTasks, filterCategory]);

  // ─── Handlers ───────────────────────────────────────────────────────────────

  const handleToggle = (task: Task) => {
    if (!task.completed) {
      // Just exp reward for completing (no direct pencil — pencils come from claimTaskReward)
      addExp(10);
      playLevelUp();
      setCelebratingTaskId(task.id);
      setTimeout(() => setCelebratingTaskId(null), 1500);
    }
    toggleTask(task.id);
  };

  const handleClaim = (task: Task) => {
    const result = claimTaskReward(task.id);
    if (result.ok) {
      playReward();
      setClaimToast(`+${result.amount} 时间铅笔 🖊️`);
      setTimeout(() => setClaimToast(null), 3000);
    } else {
      setClaimToast(result.reason);
      setTimeout(() => setClaimToast(null), 3000);
    }
  };

  const handleCreate = () => {
    if (!formTitle.trim()) return;

    const newTask: Task = {
      id: String(Date.now()),
      title: formTitle.trim(),
      description: formDescription.trim(),
      categoryId: formCategory,
      priority: formPriority,
      difficulty: formDifficulty,
      estimatedPomodoros: formPomodoros,
      completedPomodoros: 0,
      pomodoros: 0,
      completed: false,
      rewardClaimed: false,
      createdAt: new Date().toISOString(),
    };

    addTask(newTask);
    resetForm();
    setShowModal(false);
  };

  const resetForm = () => {
    setFormTitle('');
    setFormDescription('');
    setFormCategory('work');
    setFormPriority('medium');
    setFormDifficulty('normal');
    setFormPomodoros(1);
  };

  const getCategoryInfo = (categoryId: string) =>
    categories.find((c) => c.id === categoryId) ?? {
      id: categoryId,
      name: categoryId,
      icon: '📌',
      color: '#888',
    };

  const hasAnyTasks = pendingList.length > 0 || completedList.length > 0;

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="page-container animate-fadeInUp">
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '24px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h1 className="page-title">📋 任务管理</h1>
          <p className="page-subtitle">完成任务并领取时间铅笔奖励</p>
        </div>
        <MotionButton variant="primary" size="lg" onClick={() => setShowModal(true)}>
          + 添加任务
        </MotionButton>
      </div>

      {/* ─── Stats Pills ─── */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <span className="tag" style={{ fontSize: '0.9rem', padding: '6px 14px' }}>
          📝 总任务: {stats.total}
        </span>
        <span className="tag tag-green" style={{ fontSize: '0.9rem', padding: '6px 14px' }}>
          ✅ 已完成: {stats.completed}
        </span>
        <span className="tag tag-blue" style={{ fontSize: '0.9rem', padding: '6px 14px' }}>
          ⏳ 待完成: {stats.pending}
        </span>
      </div>

      {/* ─── Category Filter ─── */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px' }}>
        {FILTER_OPTIONS.map((opt) => (
          <MotionButton
            key={opt.id}
            variant={filterCategory === opt.id ? 'primary' : 'secondary'}
            size="sm"
            className={filterCategory === opt.id ? '' : 'btn-outline'}
            onClick={() => setFilterCategory(opt.id)}
          >
            {opt.icon} {opt.name}
          </MotionButton>
        ))}
      </div>

      {/* ─── Icon Legend (图例) ─── */}
      <div
        style={{
          display: 'flex',
          gap: '14px',
          flexWrap: 'wrap',
          marginBottom: '24px',
          padding: '8px 14px',
          background: '#faf5ec',
          border: '1px dashed #e8dcc8',
          borderRadius: '10px',
          fontSize: '0.78rem',
          color: '#7a6c5c',
          alignItems: 'center',
        }}
      >
        <span style={{ fontWeight: 600, color: '#4e4238' }}>图例：</span>
        <span>🌱 专注未开始</span>
        <span>🌿 专注进行中</span>
        <span>🌳 番茄已达标</span>
        <span>✅ 奖励已领取</span>
        <span>序号 = 任务顺序</span>
      </div>

      {/* ─── Task List ─── */}
      {!hasAnyTasks ? (
        <div className="empty-state-enhanced">
          <div className="empty-illustration">🌱📝</div>
          <div className="empty-title">还没有任务</div>
          <div className="empty-description">
            播下第一颗"任务种子"，用番茄专注浇灌它，
            收获时间铅笔 🖊️ 奖励吧。
          </div>
          <MotionButton variant="primary" size="lg" onClick={() => setShowModal(true)}>
            🌱 创建第一个任务
          </MotionButton>
        </div>
      ) : (
        <>
          {/* Pending Tasks */}
          {pendingList.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
              {pendingList.map((task, idx) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  index={idx + 1}
                  getCategoryInfo={getCategoryInfo}
                  onToggle={handleToggle}
                  onDelete={deleteTask}
                  onClaim={handleClaim}
                  isCelebrating={celebratingTaskId === task.id}
                />
              ))}
            </div>
          )}

          {/* Completed Tasks */}
          {completedList.length > 0 && (
            <div>
              <div
                style={{
                  color: '#a89888',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  marginBottom: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span style={{ flex: 1, height: '1px', background: '#e8e0d6' }} />
                ✅ 已完成 ({completedList.length})
                <span style={{ flex: 1, height: '1px', background: '#e8e0d6' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {completedList.map((task, idx) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    index={pendingList.length + idx + 1}
                    getCategoryInfo={getCategoryInfo}
                    onToggle={handleToggle}
                    onDelete={deleteTask}
                    onClaim={handleClaim}
                    isCelebrating={false}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ─── Claim Toast ─── */}
      {claimToast && (
        <div className="claim-toast animate-fadeInUp">
          {claimToast}
        </div>
      )}

      {/* ─── New Task Modal ─── */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h3>✨ 添加新任务</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowModal(false)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              {/* Title */}
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    color: '#4e4238',
                    marginBottom: '6px',
                    fontSize: '0.9rem',
                    fontWeight: 500,
                  }}
                >
                  任务标题 <span style={{ color: '#c08858' }}>*</span>
                </label>
                <input
                  className="input"
                  placeholder="输入任务标题..."
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  autoFocus
                />
              </div>

              {/* Description */}
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    color: '#4e4238',
                    marginBottom: '6px',
                    fontSize: '0.9rem',
                    fontWeight: 500,
                  }}
                >
                  任务描述
                </label>
                <textarea
                  className="input"
                  placeholder="添加任务描述（可选）..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={3}
                />
              </div>

              {/* Category */}
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    color: '#4e4238',
                    marginBottom: '6px',
                    fontSize: '0.9rem',
                    fontWeight: 500,
                  }}
                >
                  分类
                </label>
                <select
                  className="input"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.icon} {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Difficulty */}
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    color: '#4e4238',
                    marginBottom: '6px',
                    fontSize: '0.9rem',
                    fontWeight: 500,
                  }}
                >
                  任务难度
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {(['easy', 'normal', 'hard'] as const).map((d) => {
                    const selected = formDifficulty === d;
                    return (
                      <MotionButton
                        key={d}
                        type="button"
                        variant={selected ? 'primary' : 'secondary'}
                        size="sm"
                        className={`difficulty-btn ${selected ? '' : 'btn-outline'}`}
                        onClick={() => setFormDifficulty(d)}
                        style={{ flex: 1 }}
                      >
                        <div>{DIFFICULTY_EMOJI[d]} {DIFFICULTY_LABELS[d]}</div>
                        <div style={{ fontSize: '0.7rem', opacity: 0.8, marginTop: '2px' }}>
                          +{TASK_REWARD[d]} 🖊️ · ≥{DIFFICULTY_POMODORO_REQ[d]}🍅
                        </div>
                      </MotionButton>
                    );
                  })}
                </div>
              </div>

              {/* Priority */}
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    color: '#4e4238',
                    marginBottom: '6px',
                    fontSize: '0.9rem',
                    fontWeight: 500,
                  }}
                >
                  优先级
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {(['low', 'medium', 'high'] as const).map((p) => {
                    const config = PRIORITY_CONFIG[p];
                    const selected = formPriority === p;
                    return (
                      <MotionButton
                        key={p}
                        type="button"
                        variant={selected ? 'primary' : 'secondary'}
                        size="sm"
                        className={selected ? '' : 'btn-outline'}
                        onClick={() => setFormPriority(p)}
                        style={{ flex: 1 }}
                      >
                        {config.emoji} {config.label}
                      </MotionButton>
                    );
                  })}
                </div>
              </div>

              {/* Estimated Pomodoros */}
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    color: '#4e4238',
                    marginBottom: '6px',
                    fontSize: '0.9rem',
                    fontWeight: 500,
                  }}
                >
                  预估番茄数
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="number"
                    className="input"
                    min={1}
                    max={20}
                    value={formPomodoros}
                    onChange={(e) =>
                      setFormPomodoros(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                    }
                    style={{ width: 80, textAlign: 'center' }}
                  />
                  <span style={{ color: '#7a6c5c', fontSize: '0.85rem' }}>
                    🍅 {formPomodoros} 个番茄（约 {formPomodoros * 25} 分钟）
                  </span>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <MotionButton variant="ghost" onClick={() => setShowModal(false)}>
                取消
              </MotionButton>
              <MotionButton
                variant="primary"
                onClick={handleCreate}
                disabled={!formTitle.trim()}
              >
                创建任务
              </MotionButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Task Card Sub-component ──────────────────────────────────────────────────

interface TaskCardProps {
  task: Task;
  index: number;
  getCategoryInfo: (id: string) => { id: string; name: string; icon: string; color: string };
  onToggle: (task: Task) => void;
  onDelete: (id: string) => void;
  onClaim: (task: Task) => void;
  isCelebrating: boolean;
}

function TaskCard({ task, index, getCategoryInfo, onToggle, onDelete, onClaim, isCelebrating }: TaskCardProps) {
  const cat = getCategoryInfo(task.categoryId);
  const prio = PRIORITY_CONFIG[task.priority];
  const isCompleted = task.completed;
  const isClaimed = task.rewardClaimed;
  const difficulty = task.difficulty ?? 'normal';
  const diffEmoji = DIFFICULTY_EMOJI[difficulty];
  const diffLabel = DIFFICULTY_LABELS[difficulty];
  const reward = TASK_REWARD[difficulty];
  const requiredPomodoros = DIFFICULTY_POMODORO_REQ[difficulty];
  const actualPomodoros = task.completedPomodoros || task.pomodoros || 0;
  const canClaim = isCompleted && !isClaimed && actualPomodoros >= requiredPomodoros;
  const needsMore = isCompleted && !isClaimed && actualPomodoros < requiredPomodoros;

  return (
    <div
      className="card"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        padding: '14px 18px',
        opacity: isCompleted ? (isClaimed ? 0.45 : 0.75) : 1,
        transition: 'all 0.3s ease',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Celebration overlay */}
      {isCelebrating && (
        <div
          className="animate-celebrate"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(90deg, #7ba88811, #f5e6c822, #7ba88811)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}

      {/* Custom Checkbox */}
      <button
        onClick={() => onToggle(task)}
        style={{
          width: 24,
          height: 24,
          borderRadius: '6px',
          border: `2px solid ${isCompleted ? '#7ba888' : '#d4c9bc'}`,
          background: isCompleted ? '#7ba888' : 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: isClaimed ? 'default' : 'pointer',
          flexShrink: 0,
          transition: 'all 0.2s ease',
          position: 'relative',
          zIndex: 1,
          padding: 0,
        }}
        title={isClaimed ? '奖励已领取' : isCompleted ? '标记为未完成' : '标记为完成'}
        disabled={isClaimed}
      >
        {isCompleted && (
          <span style={{ color: '#fff', fontSize: '14px', lineHeight: 1 }}>✓</span>
        )}
      </button>

      {/* Sequence badge */}
      <span
        className="task-seq-badge"
        style={{
          minWidth: 26,
          height: 26,
          borderRadius: '50%',
          background: isCompleted ? '#eee6da' : '#f5e6c8',
          color: isCompleted ? '#a89888' : '#c08a2d',
          fontSize: '0.75rem',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          position: 'relative',
          zIndex: 1,
        }}
        title={`第 ${index} 项`}
      >
        {index}
      </span>

      {/* Task Content */}
      <div style={{ flex: 1, minWidth: 0, position: 'relative', zIndex: 1 }}>
        <div
          style={{
            fontWeight: 600,
            fontSize: '0.95rem',
            textDecoration: isCompleted ? 'line-through' : 'none',
            color: isCompleted ? '#a89888' : '#4e4238',
            marginBottom: '4px',
          }}
        >
          {task.title?.trim() || '未命名任务'}
          {isCelebrating && ' 🎉'}
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Category tag */}
          <span
            className="tag"
            style={{
              backgroundColor: `${cat.color}22`,
              color: cat.color,
              borderColor: `${cat.color}44`,
              fontSize: '0.75rem',
            }}
          >
            {cat.icon} {cat.name}
          </span>
          {/* Priority */}
          <span className={`tag ${prio.tagClass}`} style={{ fontSize: '0.75rem' }}>
            {prio.emoji} {prio.label}
          </span>
          {/* Difficulty */}
          <span className="tag task-difficulty-tag" style={{ fontSize: '0.75rem' }}>
            {diffEmoji} {diffLabel}
          </span>
          {/* Pomodoro progress — sapling imagery + text label (M3) */}
          <span
            className={`tag ${actualPomodoros >= requiredPomodoros ? 'tag-green' : 'tag-sapling'}`}
            style={{ fontSize: '0.75rem' }}
            title={`已完成 ${actualPomodoros} / 需要 ${requiredPomodoros} 个番茄专注`}
          >
            {actualPomodoros >= requiredPomodoros ? '🌳' : actualPomodoros > 0 ? '🌿' : '🌱'}{' '}
            {actualPomodoros}/{requiredPomodoros} 番茄
          </span>
          {/* Claimed badge */}
          {isClaimed && (
            <span className="tag task-claimed-tag" style={{ fontSize: '0.75rem' }}>
              ✅ 已领取
            </span>
          )}
        </div>
        {/* Needs more pomodoros hint */}
        {needsMore && (
          <div style={{ color: '#a89888', fontSize: '0.75rem', marginTop: '4px' }}>
            还需专注 {requiredPomodoros - actualPomodoros} 个番茄才能领取奖励
          </div>
        )}
      </div>

      {/* Claim button (for completed, unclaimed tasks) */}
      {isCompleted && !isClaimed && (
        <button
          className={`btn btn-sm ${canClaim ? 'btn-claim-reward' : 'btn-outline'}`}
          onClick={() => canClaim && onClaim(task)}
          disabled={!canClaim}
          title={canClaim ? `领取 +${reward} 时间铅笔` : `还需 ${requiredPomodoros - actualPomodoros} 个番茄`}
          style={{
            flexShrink: 0,
            position: 'relative',
            zIndex: 1,
            whiteSpace: 'nowrap',
          }}
        >
          +{reward} 🖊️
        </button>
      )}

      {/* Delete button (visible on hover via group) */}
      <button
        className="btn btn-ghost btn-sm task-delete-btn"
        onClick={() => onDelete(task.id)}
        title="删除任务"
        style={{
          color: '#c0392b',
          opacity: 0.4,
          transition: 'opacity 0.2s ease',
          position: 'relative',
          zIndex: 1,
          flexShrink: 0,
        }}
        onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
        onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.4')}
      >
        ✕
      </button>
    </div>
  );
}
