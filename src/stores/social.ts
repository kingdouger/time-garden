import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import { useTimerStore } from '@/stores/timer';
import { useGardenStore } from '@/stores/garden';
import { useCurrencyStore } from '@/stores/currency';

// ─── 本地类型定义 ──────────────────────────────────────────────────────────────
export interface MockUser {
  id: string;
  name: string;
  avatar: string;
  level: number;
  gardenName: string;
  lastActive: string;
  status: 'online' | 'offline' | 'away';
}

export interface Friend {
  id: string;
  name: string;
  avatar: string;
  level: number;
  gardenName: string;
  message?: string;
  timestamp?: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface FeedItem {
  id: number;
  type?: string;
  user?: string;
  author?: string;
  avatar: string;
  action?: string;
  text?: string;
  icon?: string;
  time?: string;
  timestamp?: string;
  likes: number;
  likedBy?: string[];
}

export interface Challenge {
  id: number;
  name?: string;
  title?: string;
  desc?: string;
  description?: string;
  reward: number;
  participants: number;
  icon?: string;
  status?: 'active' | 'upcoming';
  condition: ChallengeCondition;
  durationDays?: number;
}

/** 挑战条件类型 */
export type ChallengeCondition =
  | { type: 'focus_daily'; dailyTarget: number; days: number }
  | { type: 'unlock_all_plots'; target: number }
  | { type: 'friend_count'; target: number }
  | { type: 'early_focus'; earlyHour: number; days: number };

/** 挑战进度记录 */
export interface ChallengeProgress {
  challengeId: number;
  startDate: string; // 'YYYY-MM-DD'
  claimed: boolean;
  claimedAt?: string;
}

/** 挑战进度查询结果 */
export interface ChallengeStatusResult {
  current: number;
  total: number;
  percent: number;
  status: 'not_joined' | 'in_progress' | 'completed' | 'claimed' | 'expired';
}

export interface Comment {
  id: number;
  user: string;
  avatar: string;
  text: string;
  time: string;
}

export const MOCK_USERS: MockUser[] = [
  { id: 'u1', name: '小明', avatar: '🌻', level: 12, gardenName: '阳光花园', lastActive: '2025-01-15T10:30:00Z', status: 'online' },
  { id: 'u2', name: '花仙子', avatar: '🌸', level: 25, gardenName: '仙境花园', lastActive: '2025-01-15T09:00:00Z', status: 'online' },
  { id: 'u3', name: '绿意', avatar: '🌿', level: 8, gardenName: '绿意盎然', lastActive: '2025-01-14T18:00:00Z', status: 'offline' },
  { id: 'u4', name: '园艺师', avatar: '🌳', level: 30, gardenName: '大师花园', lastActive: '2025-01-15T11:00:00Z', status: 'online' },
  { id: 'u5', name: '小蝶', avatar: '🦋', level: 15, gardenName: '蝶舞花园', lastActive: '2025-01-14T20:00:00Z', status: 'away' },
  { id: 'u6', name: '向日葵', avatar: '☀️', level: 18, gardenName: '向阳花园', lastActive: '2025-01-15T08:00:00Z', status: 'online' },
  { id: 'u7', name: '雨露', avatar: '💧', level: 10, gardenName: '润雨花园', lastActive: '2025-01-13T15:00:00Z', status: 'offline' },
  { id: 'u8', name: '星辰', avatar: '⭐', level: 22, gardenName: '星光花园', lastActive: '2025-01-15T07:30:00Z', status: 'online' },
  { id: 'u9', name: '微风', avatar: '🍃', level: 6, gardenName: '清风花园', lastActive: '2025-01-14T12:00:00Z', status: 'offline' },
  { id: 'u10', name: '彩虹', avatar: '🌈', level: 20, gardenName: '七彩花园', lastActive: '2025-01-15T06:00:00Z', status: 'away' },
  { id: 'u11', name: '竹子', avatar: '🎋', level: 14, gardenName: '竹林花园', lastActive: '2025-01-14T22:00:00Z', status: 'offline' },
  { id: 'u12', name: '月光', avatar: '🌙', level: 28, gardenName: '月光花园', lastActive: '2025-01-15T05:00:00Z', status: 'online' },
];

export const GIFT_TYPES: Record<string, { name: string; price: number }> = {
  water: { name: '浇水', price: 5 },
  flower: { name: '送花', price: 15 },
  fertilizer: { name: '施肥', price: 20 },
  star: { name: '星星', price: 50 },
};

/**
 * 从 startDate（含）到今天，逐天往前检查连续达标天数
 * @param startDate 'YYYY-MM-DD'
 * @param check 接收日期字符串，返回该日是否达标
 */
function computeConsecutiveDays(startDate: string, check: (dateStr: string) => boolean): number {
  let count = 0;
  const today = new Date();
  const start = new Date(startDate + 'T00:00:00');

  // 从今天开始往前数
  const cursor = new Date(today);
  // 确保不超过今天
  if (cursor.getHours() === 0 && cursor.getMinutes() === 0) {
    // 午夜刚过可能还没产生数据，仍算今天
  }

  for (let i = 0; i < 365; i++) {
    const d = new Date(cursor);
    d.setDate(d.getDate() - i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    // 还没到开始日期，停止
    if (d < start) break;

    if (check(dateStr)) {
      count++;
    } else {
      break; // 连续中断
    }
  }
  return count;
}

interface SocialState {
  friends: Friend[];
  incomingRequests: Friend[];
  outgoingRequests: Friend[];
  feed: FeedItem[];
  leaderboard: MockUser[];
  challenges: Challenge[];
  comments: Record<number, Comment[]>;
  joinedChallenges: number[];
  challengeProgress: ChallengeProgress[];

  searchUsers: (keyword: string) => MockUser[];
  sendFriendRequest: (toUser: MockUser, message: string) => void;
  acceptIncoming: (id: string) => void;
  rejectIncoming: (id: string) => void;
  removeFriend: (id: string) => void;
  clearResolvedRequests: () => void;
  likeFeed: (id: number, userName: string) => void;
  addFeed: (item: FeedItem) => void;
  createPost: (text: string) => void;
  addComment: (feedId: number, comment: Comment) => void;
  getComments: (feedId: number) => Comment[];
  sendGift: (toUser: MockUser, gift: string) => void;
  joinChallenge: (id: number) => void;
  isChallengeJoined: (id: number) => boolean;
  getChallengeProgress: (id: number) => ChallengeStatusResult;
  claimReward: (id: number) => boolean;
}

const persistedState = loadState<SocialState>('social');

export const useSocialStore = create<SocialState>()((set, get) => ({
  friends: persistedState?.friends ?? [],
  incomingRequests: persistedState?.incomingRequests ?? [],
  outgoingRequests: persistedState?.outgoingRequests ?? [],
  feed: persistedState?.feed ?? [],
  leaderboard: [...MOCK_USERS].sort((a, b) => b.level - a.level),
  challenges: [
    { id: 1, title: '连续专注7天', description: '连续7天完成至少4个番茄钟', reward: 200, participants: 128, icon: '🍅', condition: { type: 'focus_daily', dailyTarget: 4, days: 7 }, durationDays: 14 },
    { id: 2, title: '花园大师', description: '解锁所有地块', reward: 500, participants: 45, icon: '🌻', condition: { type: 'unlock_all_plots', target: 36 } },
    { id: 3, title: '社交达人', description: '添加10位好友', reward: 150, participants: 89, icon: '🤝', condition: { type: 'friend_count', target: 10 } },
    { id: 4, title: '早起鸟儿', description: '连续5天在8点前完成首个番茄钟', reward: 300, participants: 67, icon: '🐦', condition: { type: 'early_focus', earlyHour: 8, days: 5 }, durationDays: 10 },
  ],
  comments: persistedState?.comments ?? {},
  joinedChallenges: persistedState?.joinedChallenges ?? [],
  challengeProgress: (() => {
    // 迁移旧 joinedChallenges → challengeProgress
    const existing = persistedState?.challengeProgress ?? [];
    const oldJoined = persistedState?.joinedChallenges ?? [];
    const existingIds = new Set(existing.map((p) => p.challengeId));
    const today = new Date().toISOString().slice(0, 10);
    const migrated = [
      ...existing,
      ...oldJoined
        .filter((id) => !existingIds.has(id))
        .map((id) => ({ challengeId: id, startDate: today, claimed: false })),
    ];
    return migrated;
  })(),

  searchUsers: (keyword: string) => {
    const lower = keyword.toLowerCase();
    return MOCK_USERS.filter(
      (u) =>
        u.name.toLowerCase().includes(lower) ||
        u.gardenName.toLowerCase().includes(lower)
    );
  },

  sendFriendRequest: (toUser: MockUser, message: string) => {
    const request: Friend = {
      id: toUser.id,
      name: toUser.name,
      avatar: toUser.avatar,
      level: toUser.level,
      gardenName: toUser.gardenName,
      message,
      timestamp: new Date().toISOString(),
      status: 'pending',
    };

    set((state) => {
      const outgoingRequests = [...state.outgoingRequests, request];
      const newState = { ...state, outgoingRequests };
      saveState('social', newState);
      return newState;
    });

    // Auto-accept after 3 seconds
    setTimeout(() => {
      const state = get();
      const stillPending = state.outgoingRequests.find((r) => r.id === toUser.id);
      if (!stillPending) return;

      set((s) => {
        const outgoingRequests = s.outgoingRequests.filter((r) => r.id !== toUser.id);
        const acceptedFriend: Friend = { ...request, status: 'accepted' };
        const friends = [...s.friends, acceptedFriend];
        const newState = { ...s, friends, outgoingRequests };
        saveState('social', newState);
        return newState;
      });
    }, 3000);
  },

  acceptIncoming: (id: string) => {
    set((state) => {
      const request = state.incomingRequests.find((r) => r.id === id);
      if (!request) return state;

      const incomingRequests = state.incomingRequests.filter((r) => r.id !== id);
      const acceptedFriend: Friend = { ...request, status: 'accepted' };
      const friends = [...state.friends, acceptedFriend];
      const newState = { ...state, friends, incomingRequests };
      saveState('social', newState);
      return newState;
    });
  },

  rejectIncoming: (id: string) => {
    set((state) => {
      const incomingRequests = state.incomingRequests.map((r) =>
        r.id === id ? { ...r, status: 'rejected' as const } : r
      );
      const newState = { ...state, incomingRequests };
      saveState('social', newState);
      return newState;
    });
  },

  removeFriend: (id: string) => {
    set((state) => {
      const friends = state.friends.filter((f) => f.id !== id);
      const newState = { ...state, friends };
      saveState('social', newState);
      return newState;
    });
  },

  clearResolvedRequests: () => {
    set((state) => {
      const incomingRequests = state.incomingRequests.filter((r) => r.status === 'pending');
      const outgoingRequests = state.outgoingRequests.filter((r) => r.status === 'pending');
      const newState = { ...state, incomingRequests, outgoingRequests };
      saveState('social', newState);
      return newState;
    });
  },

  likeFeed: (id: number, userName: string) => {
    set((state) => {
      const feed = state.feed.map((item) => {
        if (item.id !== id) return item;
        const likedBy = item.likedBy ?? [];
        const alreadyLiked = likedBy.includes(userName);
        return {
          ...item,
          likes: alreadyLiked ? Math.max(0, (item.likes ?? 0) - 1) : (item.likes ?? 0) + 1,
          likedBy: alreadyLiked
            ? likedBy.filter((u) => u !== userName)
            : [...likedBy, userName],
        };
      });
      const newState = { ...state, feed };
      saveState('social', newState);
      return newState;
    });
  },

  addFeed: (item: FeedItem) => {
    set((state) => {
      const feed = [item, ...state.feed];
      const newState = { ...state, feed };
      saveState('social', newState);
      return newState;
    });
  },

  createPost: (text: string) => {
    const item: FeedItem = {
      id: Date.now(),
      type: 'post',
      text,
      author: '我',
      avatar: '🌱',
      timestamp: new Date().toISOString(),
      likes: 0,
    };
    get().addFeed(item);
  },

  addComment: (feedId: number, comment: Comment) => {
    set((state) => {
      const comments = { ...state.comments };
      if (!comments[feedId]) {
        comments[feedId] = [];
      }
      comments[feedId] = [...comments[feedId], comment];
      const newState = { ...state, comments };
      saveState('social', newState);
      return newState;
    });
  },

  getComments: (feedId: number) => {
    return get().comments[feedId] ?? [];
  },

  sendGift: (_toUser: MockUser, _gift: string) => {
    // Gift sending is handled at the component level with currency store integration
    // This is a placeholder for social tracking
  },

  joinChallenge: (id: number) => {
    set((state) => {
      if (state.joinedChallenges.includes(id)) return state;
      const joinedChallenges = [...state.joinedChallenges, id];
      const today = new Date().toISOString().slice(0, 10);
      const alreadyHasProgress = state.challengeProgress.some((p) => p.challengeId === id);
      const challengeProgress = alreadyHasProgress
        ? state.challengeProgress
        : [...state.challengeProgress, { challengeId: id, startDate: today, claimed: false }];
      const newState = { ...state, joinedChallenges, challengeProgress };
      saveState('social', newState);
      return newState;
    });
  },

  isChallengeJoined: (id: number) => {
    return get().joinedChallenges.includes(id);
  },

  getChallengeProgress: (id: number): ChallengeStatusResult => {
    const state = get();
    const challenge = state.challenges.find((c) => c.id === id);
    const progress = state.challengeProgress.find((p) => p.challengeId === id);

    // 未参加
    if (!progress || !challenge) {
      return { current: 0, total: 0, percent: 0, status: 'not_joined' };
    }

    // 已领取
    if (progress.claimed) {
      return { current: 0, total: 0, percent: 100, status: 'claimed' };
    }

    const { condition } = challenge;
    let current = 0;
    let total = 1;

    switch (condition.type) {
      case 'focus_daily': {
        total = condition.days;
        current = computeConsecutiveDays(
          progress.startDate,
          (dateStr) => {
            const history = useTimerStore.getState().pomodoroHistory;
            return (history[dateStr]?.count ?? 0) >= condition.dailyTarget;
          },
        );
        break;
      }
      case 'unlock_all_plots': {
        total = condition.target;
        const plots = useGardenStore.getState().plots;
        current = plots.filter((p) => p.unlocked).length;
        break;
      }
      case 'friend_count': {
        total = condition.target;
        current = state.friends.filter((f) => f.status === 'accepted').length;
        break;
      }
      case 'early_focus': {
        total = condition.days;
        current = computeConsecutiveDays(
          progress.startDate,
          (dateStr) => {
            const history = useTimerStore.getState().pomodoroHistory;
            const record = history[dateStr];
            if (!record || record.count < 1) return false;
            if (!record.firstCompletedAt) return false;
            const hour = new Date(record.firstCompletedAt).getHours();
            return hour < condition.earlyHour;
          },
        );
        break;
      }
    }

    current = Math.min(current, total);
    const percent = Math.min(100, Math.round((current / total) * 100));

    // 已达成
    if (current >= total) {
      return { current, total, percent, status: 'completed' };
    }

    // 限时过期检查
    if (challenge.durationDays) {
      const start = new Date(progress.startDate);
      const now = new Date();
      const diffDays = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays > challenge.durationDays) {
        return { current, total, percent, status: 'expired' };
      }
    }

    return { current, total, percent, status: 'in_progress' };
  },

  claimReward: (id: number): boolean => {
    const state = get();
    const challenge = state.challenges.find((c) => c.id === id);
    const progress = state.challengeProgress.find((p) => p.challengeId === id);

    if (!challenge || !progress) return false;
    if (progress.claimed) return false; // 防重复

    // 校验条件是否达成
    const result = state.getChallengeProgress(id);
    if (result.status !== 'completed') return false;

    // 发放奖励
    useCurrencyStore.getState().earnTimeCoins(
      challenge.reward,
      `挑战奖励：${challenge.title ?? challenge.name ?? '挑战'}`,
    );

    // 标记已领取
    set((s) => {
      const challengeProgress = s.challengeProgress.map((p) =>
        p.challengeId === id
          ? { ...p, claimed: true, claimedAt: new Date().toISOString() }
          : p,
      );
      const newState = { ...s, challengeProgress };
      saveState('social', newState);
      return { challengeProgress };
    });

    return true;
  },
}));
