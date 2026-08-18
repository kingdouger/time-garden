import { useState, useEffect, useCallback } from 'react';
import {
  useSocialStore,
  GIFT_TYPES,
  MOCK_USERS,
  type MockUser,
  type Friend,
} from '@/stores/social';
import { useCurrencyStore } from '@/stores/currency';
import { useUserStore } from '@/stores/user';

/* ------------------------------------------------------------------ */
/*  Toast helpers                                                      */
/* ------------------------------------------------------------------ */
interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info' | 'reward';
}

let toastId = 0;

const RANK_MEDALS: Record<number, string> = {
  0: '🥇', 1: '🥈', 2: '🥉',
};

const GIFT_ICONS: Record<string, string> = {
  water: '💧',
  flower: '🌸',
  fertilizer: '🧪',
  star: '⭐',
};

/* ------------------------------------------------------------------ */
/*  SocialView                                                         */
/* ------------------------------------------------------------------ */
export default function SocialView() {
  /* ── store selectors ── */
  const friends = useSocialStore((s) => s.friends);
  const incomingRequests = useSocialStore((s) => s.incomingRequests);
  const outgoingRequests = useSocialStore((s) => s.outgoingRequests);
  const feed = useSocialStore((s) => s.feed);
  const leaderboard = useSocialStore((s) => s.leaderboard);
  const challenges = useSocialStore((s) => s.challenges);

  const createPost = useSocialStore((s) => s.createPost);
  const likeFeed = useSocialStore((s) => s.likeFeed);
  const addComment = useSocialStore((s) => s.addComment);
  const getComments = useSocialStore((s) => s.getComments);
  const searchUsers = useSocialStore((s) => s.searchUsers);
  const sendFriendRequest = useSocialStore((s) => s.sendFriendRequest);
  const acceptIncoming = useSocialStore((s) => s.acceptIncoming);
  const rejectIncoming = useSocialStore((s) => s.rejectIncoming);
  const removeFriend = useSocialStore((s) => s.removeFriend);
  const sendGift = useSocialStore((s) => s.sendGift);
  const joinChallenge = useSocialStore((s) => s.joinChallenge);
  const isChallengeJoined = useSocialStore((s) => s.isChallengeJoined);
  const getChallengeProgress = useSocialStore((s) => s.getChallengeProgress);
  const claimReward = useSocialStore((s) => s.claimReward);

  const spendTimeCoins = useCurrencyStore((s) => s.spendTimeCoins);
  const canAfford = useCurrencyStore((s) => s.canAfford);
  const userName = useUserStore((s) => s.name);
  const userAvatar = useUserStore((s) => s.avatar);

  /* ── local state ── */
  const [postText, setPostText] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  /* modals */
  const [showFriendPanel, setShowFriendPanel] = useState(false);
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [visitTarget, setVisitTarget] = useState<MockUser | null>(null);

  /* friend panel tabs */
  const [friendTab, setFriendTab] = useState<'search' | 'incoming' | 'outgoing' | 'list'>('list');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState<MockUser[]>([]);

  /* comment toggle */
  const [openComments, setOpenComments] = useState<Record<number, boolean>>({});
  const [commentTexts, setCommentTexts] = useState<Record<number, string>>({});

  /* ── toast helpers ── */
  const showToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = ++toastId;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => setToasts((prev) => prev.slice(1)), 2800);
    return () => clearTimeout(timer);
  }, [toasts]);

  /* ── derived ── */
  const acceptedFriends = friends.filter((f) => f.status === 'accepted');

  /* ── handlers ── */
  const handlePost = useCallback(() => {
    if (!postText.trim()) return;
    createPost(postText.trim());
    setPostText('');
    showToast('发布成功！', 'success');
  }, [postText, createPost, showToast]);

  const handleLike = useCallback(
    (id: number) => { likeFeed(id, userName); },
    [likeFeed, userName],
  );

  const handleAddComment = useCallback(
    (feedId: number) => {
      const text = commentTexts[feedId]?.trim();
      if (!text) return;
      addComment(feedId, {
        id: Date.now(),
        user: userName,
        avatar: userAvatar,
        text,
        time: new Date().toISOString(),
      });
      setCommentTexts((prev) => ({ ...prev, [feedId]: '' }));
    },
    [commentTexts, addComment, userName, userAvatar],
  );

  const handleSearch = useCallback(() => {
    if (!searchKeyword.trim()) {
      setSearchResults([]);
      return;
    }
    setSearchResults(searchUsers(searchKeyword.trim()));
  }, [searchKeyword, searchUsers]);

  const handleSendRequest = useCallback(
    (user: MockUser) => {
      sendFriendRequest(user, '想和你成为好友！');
      showToast(`已向 ${user.name} 发送好友请求`, 'success');
    },
    [sendFriendRequest, showToast],
  );

  const handleAccept = useCallback(
    (id: string) => {
      acceptIncoming(id);
      showToast('已接受好友请求 🎉', 'success');
    },
    [acceptIncoming, showToast],
  );

  const handleReject = useCallback(
    (id: string) => {
      rejectIncoming(id);
    },
    [rejectIncoming],
  );

  const handleOpenVisit = useCallback((friend: Friend) => {
    const mockUser = MOCK_USERS.find((u) => u.id === friend.id);
    if (mockUser) {
      setVisitTarget(mockUser);
      setShowVisitModal(true);
    }
  }, []);

  const handleSendGift = useCallback(
    (giftKey: string) => {
      if (!visitTarget) return;
      const gift = GIFT_TYPES[giftKey];
      if (!gift) return;
      if (!canAfford(gift.price)) {
        showToast('时间铅笔不足！', 'error');
        return;
      }
      spendTimeCoins(gift.price, `给 ${visitTarget.name} 送礼物: ${gift.name}`);
      sendGift(visitTarget, giftKey);
      showToast(`${GIFT_ICONS[giftKey]} 送给 ${visitTarget.name} ${gift.name}！`, 'reward');
    },
    [visitTarget, canAfford, spendTimeCoins, sendGift, showToast],
  );

  const handleJoinChallenge = useCallback(
    (id: number, title: string) => {
      joinChallenge(id);
      showToast(`已参加挑战：${title}`, 'success');
    },
    [joinChallenge, showToast],
  );

  // 领取奖励反馈
  const [claimModal, setClaimModal] = useState<{ title: string; reward: number } | null>(null);

  const handleClaimReward = useCallback(
    (id: number) => {
      const challenge = challenges.find((c) => c.id === id);
      if (!challenge) return;
      const ok = claimReward(id);
      if (ok) {
        setClaimModal({
          title: challenge.title ?? challenge.name ?? '挑战',
          reward: challenge.reward,
        });
      } else {
        showToast('领取失败，请检查条件是否达成', 'error');
      }
    },
    [claimReward, challenges, showToast],
  );

  const toggleComment = useCallback((feedId: number) => {
    setOpenComments((prev) => ({ ...prev, [feedId]: !prev[feedId] }));
  }, []);

  /* ================================================================== */
  /*  RENDER                                                            */
  /* ================================================================== */
  return (
    <div className="page-container animate-fadeInUp">
      <h1 className="page-title">🌿 社区</h1>
      <p className="page-subtitle">和花友们一起交流、挑战、成长</p>

      <div style={{ display: 'flex', gap: 'var(--space-lg)', alignItems: 'flex-start' }}>
        {/* ============================================================ */}
        {/*  LEFT COLUMN — Feed + Challenges                             */}
        {/* ============================================================ */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* ── Post composer — Weibo-style ── */}
          <div className="card mb-lg" style={{ padding: '20px', border: '1.5px solid var(--border-color)', borderRadius: '12px', background: 'var(--bg-card)', boxShadow: '0 2px 8px rgba(160,140,110,0.06)' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--bg-garden)', border: '2px solid var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', flexShrink: 0 }}>
                {userAvatar}
              </div>
              <div style={{ flex: 1 }}>
                <textarea className="input" placeholder="分享你的花园故事...今天种了什么？" value={postText} onChange={(e) => setPostText(e.target.value)} style={{ minHeight: '80px', marginBottom: '12px', border: '1px solid var(--border-light)', borderRadius: '8px', padding: '12px', fontSize: '0.95rem', resize: 'vertical', background: 'var(--bg-primary)' }} />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-primary" onClick={handlePost} disabled={!postText.trim()} style={{ padding: '8px 24px', borderRadius: '20px', fontWeight: 600, fontSize: '0.9rem' }}>
                    发布
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ── Feed list ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {feed.length === 0 && (
              <div className="empty-state">
                <span className="empty-icon">💬</span>
                <span className="empty-title">暂无动态</span>
                <span className="empty-description">发布第一条花园动态吧！</span>
              </div>
            )}

            {feed.map((item) => {
              const comments = getComments(item.id);
              const isOpen = !!openComments[item.id];
              return (
                <div key={item.id} className="card" style={{ padding: '20px', border: '1.5px solid var(--border-color)', borderRadius: '12px', background: 'var(--bg-card)', boxShadow: '0 2px 8px rgba(160,140,110,0.06)' }}>
                  {/* Header — prominent avatar + username */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'var(--bg-garden)', border: '2px solid var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', flexShrink: 0 }}>
                      {item.avatar}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', lineHeight: 1.2 }}>
                        {item.author ?? item.user ?? '匿名'}
                      </span>
                      {item.action && (
                        <span style={{ marginLeft: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {item.action}
                        </span>
                      )}
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {item.timestamp ? (() => { const diff = Date.now() - new Date(item.timestamp).getTime(); const mins = Math.floor(diff / 60000); if (mins < 1) return '刚刚'; if (mins < 60) return mins + '分钟前'; const hours = Math.floor(mins / 60); if (hours < 24) return hours + '小时前'; const days = Math.floor(hours / 24); if (days < 30) return days + '天前'; return new Date(item.timestamp).toLocaleDateString('zh-CN'); })() : item.time ?? ''}
                      </div>
                    </div>
                  </div>

                  {/* Content */}
                  {(item.text ?? item.icon) && (
                    <p style={{ marginTop: '4px', marginBottom: '16px', color: 'var(--text-primary)', lineHeight: 1.7, fontSize: '0.95rem' }}>
                      {item.icon && <span style={{ marginRight: '6px', fontSize: '1.1rem' }}>{item.icon}</span>}
                      {item.text}
                    </p>
                  )}

                  {/* Divider */}
                  <div style={{ height: '1px', background: 'var(--border-light)', marginBottom: '12px' }} />

                  {/* Actions — Weibo-style pill buttons */}
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <button className="btn btn-sm" onClick={() => handleLike(item.id)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 16px', borderRadius: '20px', border: '1.5px solid', borderColor: (item.likedBy ?? []).includes(userName) ? 'var(--color-danger)' : 'var(--border-color)', background: (item.likedBy ?? []).includes(userName) ? 'rgba(200,120,114,0.08)' : 'transparent', color: (item.likedBy ?? []).includes(userName) ? 'var(--color-danger)' : 'var(--text-secondary)', fontWeight: 600, fontSize: '0.85rem', transition: 'all 0.2s ease', cursor: 'pointer' }}>
                      <span style={{ fontSize: '1rem' }}>{(item.likedBy ?? []).includes(userName) ? '❤️' : '🤍'}</span>
                      <span>{item.likes}</span>
                    </button>
                    <button className="btn btn-sm" onClick={() => toggleComment(item.id)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 16px', borderRadius: '20px', border: '1.5px solid var(--border-color)', background: isOpen ? 'rgba(123,168,136,0.08)' : 'transparent', color: isOpen ? 'var(--color-primary)' : 'var(--text-secondary)', fontWeight: 600, fontSize: '0.85rem', transition: 'all 0.2s ease', cursor: 'pointer' }}>
                      <span style={{ fontSize: '1rem' }}>💬</span>
                      <span>评论{comments.length > 0 ? ' ' + comments.length : ''}</span>
                    </button>
                  </div>

                  {/* Comments section */}
                  {isOpen && (
                    <div style={{ marginTop: '16px' }}>
                      {comments.map((c) => (
                        <div key={c.id} style={{ display: 'flex', gap: '10px', padding: '10px 0', borderTop: '1px solid var(--border-light)', alignItems: 'flex-start' }}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--bg-garden)', border: '1.5px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', flexShrink: 0 }}>
                            {c.avatar}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)' }}>{c.user}</span>
                            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '4px 0 0 0', lineHeight: 1.5 }}>
                              {c.text}
                            </p>
                          </div>
                        </div>
                      ))}
                      <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-sm)' }}>
                        <input
                          className="input"
                          placeholder="写评论..."
                          value={commentTexts[item.id] ?? ''}
                          onChange={(e) =>
                            setCommentTexts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onKeyDown={(e) => e.key === 'Enter' && handleAddComment(item.id)}
                          style={{ flex: 1 }}
                        />
                        <button className="btn btn-primary btn-sm" onClick={() => handleAddComment(item.id)}>
                          发送
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ── Challenge list ── */}
          <h2
            style={{
              fontSize: '1.2rem',
              fontWeight: 600,
              marginTop: 'var(--space-xl)',
              marginBottom: 'var(--space-md)',
            }}
          >
            🏆 挑战活动
          </h2>
          <div className="grid-2 stagger">
            {challenges.map((ch) => {
              const progress = getChallengeProgress(ch.id);
              const title = ch.title ?? ch.name ?? '挑战';
              return (
                <div key={ch.id} className="card animate-fadeInUp">
                  <div style={{ fontWeight: 600, marginBottom: 'var(--space-xs)', fontSize: '1rem' }}>
                    {ch.icon && <span style={{ marginRight: 'var(--space-xs)' }}>{ch.icon}</span>}
                    {title}
                  </div>
                  <p
                    className="text-secondary"
                    style={{ fontSize: '0.85rem', marginBottom: 'var(--space-sm)', lineHeight: 1.5 }}
                  >
                    {ch.description ?? ch.desc ?? ''}
                  </p>

                  {/* ── 进度条（已参加后显示） ── */}
                  {progress.status !== 'not_joined' && (
                    <div style={{ marginBottom: 'var(--space-sm)' }}>
                      <div style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        marginBottom: 4, fontSize: '0.78rem',
                      }}>
                        <span className="text-muted">
                          {ch.condition.type === 'focus_daily' || ch.condition.type === 'early_focus'
                            ? `${progress.current} / ${progress.total} 天`
                            : `${progress.current} / ${progress.total}`}
                        </span>
                        <span className="text-muted">{progress.percent}%</span>
                      </div>
                      <div style={{
                        width: '100%', height: 6, background: 'var(--bg-tertiary)',
                        borderRadius: 3, overflow: 'hidden',
                      }}>
                        <div style={{
                          width: `${progress.percent}%`,
                          height: '100%',
                          borderRadius: 3,
                          background: progress.status === 'completed'
                            ? 'var(--color-accent)'
                            : progress.status === 'expired'
                              ? '#c87872'
                              : 'linear-gradient(90deg, var(--color-primary), var(--color-accent))',
                          transition: 'width 0.4s ease',
                        }} />
                      </div>
                      {progress.status === 'expired' && (
                        <span style={{ fontSize: '0.75rem', color: '#c87872', marginTop: 2 }}>
                          挑战已过期
                        </span>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', gap: 'var(--space-xs)', flexWrap: 'wrap' }}>
                      <span className="tag tag-gold">奖励 {ch.reward} 🖊️</span>
                      <span className="tag tag-blue">{ch.participants} 人参与</span>
                    </div>

                    {/* ── 按状态渲染按钮 ── */}
                    {progress.status === 'not_joined' && (
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => handleJoinChallenge(ch.id, title)}
                      >
                        参加
                      </button>
                    )}
                    {progress.status === 'in_progress' && (
                      <button className="btn btn-sm btn-ghost" disabled>
                        已参加
                      </button>
                    )}
                    {progress.status === 'completed' && (
                      <button
                        className="btn btn-sm btn-accent"
                        onClick={() => handleClaimReward(ch.id)}
                      >
                        领取奖励
                      </button>
                    )}
                    {progress.status === 'claimed' && (
                      <button className="btn btn-sm btn-ghost" disabled>
                        已发放 ✓
                      </button>
                    )}
                    {progress.status === 'expired' && (
                      <button className="btn btn-sm btn-ghost" disabled>
                        已过期
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Claim success modal ── */}
          {claimModal && (
            <div
              className="carving-reveal-overlay"
              onClick={() => setClaimModal(null)}
            >
              <div
                className="carving-reveal-card"
                onClick={(e) => e.stopPropagation()}
                style={{ textAlign: 'center' }}
              >
                <span style={{ fontSize: '3rem' }}>🎉</span>
                <h2 style={{ margin: 'var(--space-md) 0 var(--space-xs)' }}>
                  已完成，恭喜你完成！
                </h2>
                <p style={{ color: 'var(--color-accent)', fontWeight: 600, fontSize: '1.1rem', marginBottom: 'var(--space-sm)' }}>
                  「{claimModal.title}」
                </p>
                <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: 'var(--space-md)' }}>
                  奖励已发放到您的账户：<br />
                  <strong style={{ color: 'var(--color-accent)' }}>+{claimModal.reward} 时间铅笔 🖊️</strong>
                </p>
                <button className="btn btn-primary" onClick={() => setClaimModal(null)}>
                  太棒了！
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/*  RIGHT COLUMN — Friends + Leaderboard                        */}
        {/* ============================================================ */}
        <div style={{ width: 300, flexShrink: 0 }}>
          {/* ── Friends card ── */}
          <div className="card mb-lg">
            <div className="flex-between mb-sm">
              <span style={{ fontWeight: 600 }}>👥 好友</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowFriendPanel(true)}>
                管理
              </button>
            </div>

            {acceptedFriends.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {acceptedFriends.map((f) => {
                  const mockUser = MOCK_USERS.find((u) => u.id === f.id);
                  const isOnline = mockUser?.status === 'online';
                  return (
                    <div
                      key={f.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--space-sm)',
                        padding: 'var(--space-xs) 0',
                      }}
                    >
                      <span style={{ fontSize: '1.4rem' }}>{f.avatar}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
                          <span style={{ fontWeight: 500, fontSize: '0.9rem' }}>{f.name}</span>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              display: 'inline-block',
                              background: isOnline ? 'var(--color-primary)' : 'var(--text-muted)',
                            }}
                          />
                        </div>
                        <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                          Lv.{f.level} · {isOnline ? '在线' : '离线'}
                        </span>
                      </div>
                      <button className="btn btn-ghost btn-sm" onClick={() => handleOpenVisit(f)}>
                        访问
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p
                className="text-muted"
                style={{ fontSize: '0.85rem', textAlign: 'center', padding: 'var(--space-md) 0' }}
              >
                还没有好友，快去添加吧！
              </p>
            )}
          </div>

          {/* ── Leaderboard ── */}
          <div className="card">
            <h3 style={{ fontWeight: 600, marginBottom: 'var(--space-md)' }}>🏅 排行榜</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {leaderboard.slice(0, 10).map((user, idx) => (
                <div
                  key={user.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-sm)',
                    padding: 'var(--space-xs) 0',
                  }}
                >
                  <span
                    style={{
                      fontSize: idx < 3 ? '1.3rem' : '0.85rem',
                      width: 28,
                      textAlign: 'center',
                      fontWeight: 600,
                      color: idx < 3 ? 'var(--color-accent)' : 'var(--text-muted)',
                    }}
                  >
                    {RANK_MEDALS[idx] ?? `${idx + 1}`}
                  </span>
                  <span style={{ fontSize: '1.2rem' }}>{user.avatar}</span>
                  <span style={{ flex: 1, fontWeight: 500, fontSize: '0.9rem' }}>{user.name}</span>
                  <span className="tag tag-gold" style={{ fontSize: '0.7rem' }}>
                    Lv.{user.level}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================== */}
      {/*  FRIEND MANAGEMENT PANEL (Modal)                                   */}
      {/* ================================================================== */}
      {showFriendPanel && (
        <div className="modal-overlay" onClick={() => setShowFriendPanel(false)}>
          <div className="modal-panel" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>👥 好友管理</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowFriendPanel(false)}>
                ✕
              </button>
            </div>

            {/* Sub-tabs */}
            <div
              style={{
                display: 'flex',
                gap: 'var(--space-sm)',
                padding: 'var(--space-sm) var(--space-lg)',
                borderBottom: '1px solid var(--border-light)',
                flexWrap: 'wrap',
              }}
            >
              {([
                { key: 'list' as const, label: `好友 (${acceptedFriends.length})` },
                { key: 'search' as const, label: '搜索用户' },
                { key: 'incoming' as const, label: `收到 (${incomingRequests.length})` },
                { key: 'outgoing' as const, label: `发出 (${outgoingRequests.length})` },
              ]).map((tab) => (
                <button
                  key={tab.key}
                  className={`btn btn-sm ${friendTab === tab.key ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setFriendTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="modal-body">
              {/* ── Friends list tab ── */}
              {friendTab === 'list' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {acceptedFriends.length === 0 ? (
                    <p className="text-muted" style={{ textAlign: 'center', padding: 'var(--space-lg)' }}>
                      还没有好友，去搜索添加吧！
                    </p>
                  ) : (
                    acceptedFriends.map((f) => {
                      const mockUser = MOCK_USERS.find((u) => u.id === f.id);
                      const isOnline = mockUser?.status === 'online';
                      return (
                        <div
                          key={f.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--space-sm)',
                            padding: 'var(--space-sm)',
                            borderRadius: 'var(--border-radius-sm)',
                            background: 'var(--bg-secondary)',
                          }}
                        >
                          <span style={{ fontSize: '1.6rem' }}>{f.avatar}</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
                              <span style={{ fontWeight: 500 }}>{f.name}</span>
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  display: 'inline-block',
                                  background: isOnline ? 'var(--color-primary)' : 'var(--text-muted)',
                                }}
                              />
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                              Lv.{f.level} · {f.gardenName}
                            </div>
                          </div>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setShowFriendPanel(false);
                              handleOpenVisit(f);
                            }}
                          >
                            访问花园
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              removeFriend(f.id);
                              showToast(`已删除好友 ${f.name}`, 'info');
                            }}
                          >
                            删除
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* ── Search tab ── */}
              {friendTab === 'search' && (
                <>
                  <div style={{ display: 'flex', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)' }}>
                    <input
                      className="input"
                      placeholder="搜索用户名或花园名..."
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                      style={{ flex: 1 }}
                    />
                    <button className="btn btn-primary" onClick={handleSearch}>
                      搜索
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {searchResults.map((u) => (
                      <div
                        key={u.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--space-sm)',
                          padding: 'var(--space-sm)',
                          borderRadius: 'var(--border-radius-sm)',
                          background: 'var(--bg-secondary)',
                        }}
                      >
                        <span style={{ fontSize: '1.6rem' }}>{u.avatar}</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 500 }}>{u.name}</div>
                          <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                            Lv.{u.level} · {u.gardenName}
                          </div>
                        </div>
                        <button className="btn btn-primary btn-sm" onClick={() => handleSendRequest(u)}>
                          添加好友
                        </button>
                      </div>
                    ))}
                    {searchResults.length === 0 && searchKeyword && (
                      <p className="text-muted" style={{ textAlign: 'center', padding: 'var(--space-md)' }}>
                        未找到匹配用户
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* ── Incoming requests tab ── */}
              {friendTab === 'incoming' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {incomingRequests.length === 0 ? (
                    <p className="text-muted" style={{ textAlign: 'center', padding: 'var(--space-lg)' }}>
                      暂无好友请求
                    </p>
                  ) : (
                    incomingRequests.map((req) => (
                      <div
                        key={req.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--space-sm)',
                          padding: 'var(--space-sm)',
                          borderRadius: 'var(--border-radius-sm)',
                          background: 'var(--bg-secondary)',
                        }}
                      >
                        <span style={{ fontSize: '1.6rem' }}>{req.avatar}</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 500 }}>{req.name}</div>
                          <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                            {req.message ?? '请求添加你为好友'}
                          </div>
                        </div>
                        <button className="btn btn-primary btn-sm" onClick={() => handleAccept(req.id)}>
                          接受
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleReject(req.id)}>
                          拒绝
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* ── Outgoing requests tab ── */}
              {friendTab === 'outgoing' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {outgoingRequests.length === 0 ? (
                    <p className="text-muted" style={{ textAlign: 'center', padding: 'var(--space-lg)' }}>
                      暂无发出的请求
                    </p>
                  ) : (
                    outgoingRequests.map((req) => (
                      <div
                        key={req.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--space-sm)',
                          padding: 'var(--space-sm)',
                          borderRadius: 'var(--border-radius-sm)',
                          background: 'var(--bg-secondary)',
                        }}
                      >
                        <span style={{ fontSize: '1.6rem' }}>{req.avatar}</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 500 }}>{req.name}</div>
                          <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                            {req.message ?? '等待对方确认'}
                          </div>
                        </div>
                        <span className="tag tag-blue">等待中</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/*  FRIEND GARDEN VISIT MODAL                                         */}
      {/* ================================================================== */}
      {showVisitModal && visitTarget && (
        <div className="modal-overlay" onClick={() => setShowVisitModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🌿 {visitTarget.name} 的花园</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowVisitModal(false)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {/* Garden preview */}
              <div
                style={{
                  height: 180,
                  borderRadius: 'var(--border-radius-md)',
                  background: 'var(--bg-garden)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 'var(--space-lg)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ textAlign: 'center' }}>
                  <span style={{ fontSize: '3rem' }} className="animate-float">
                    {visitTarget.avatar}
                  </span>
                  <p style={{ fontWeight: 600, marginTop: 'var(--space-sm)' }}>
                    {visitTarget.gardenName}
                  </p>
                  <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                    Lv.{visitTarget.level} · {visitTarget.name}
                  </p>
                </div>
              </div>

              {/* Gift options */}
              <h4 style={{ fontWeight: 600, marginBottom: 'var(--space-sm)' }}>🎁 送礼物</h4>
              <div className="grid-4">
                {Object.entries(GIFT_TYPES).map(([key, gift]) => (
                  <button
                    key={key}
                    className="btn"
                    style={{
                      flexDirection: 'column',
                      gap: 'var(--space-xs)',
                      padding: 'var(--space-sm)',
                    }}
                    onClick={() => handleSendGift(key)}
                  >
                    <span style={{ fontSize: '1.6rem' }}>{GIFT_ICONS[key]}</span>
                    <span style={{ fontSize: '0.8rem' }}>{gift.name}</span>
                    <span className="tag tag-gold" style={{ fontSize: '0.7rem' }}>
                      {gift.price} 🖊️
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Toast container ── */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'reward' && '🎁 '}
            {t.type === 'success' && '✅ '}
            {t.type === 'error' && '❌ '}
            {t.type === 'info' && 'ℹ️ '}
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
