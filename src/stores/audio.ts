/**
 * audio.ts — 花园音景状态管理 v2
 *
 * 支持单选模式（默认）和搭配模式（最多3路混音）。
 * activeSoundIds: string[] — 当前播放的音 id 列表。
 *   单选模式: 0~1 个
 *   搭配模式: 0~3 个
 * mixMode: boolean — 是否开启搭配模式。
 *
 * 兼容旧版 activeSoundId 迁移。
 */
import { create } from 'zustand';
import { saveState, loadState } from '@/utils/storage';
import {
  SOUND_CATALOG,
  type SoundDef,
} from '@/utils/audioEngine';

/* ── Constants ── */
const MAX_MIX_SOUNDS = 3;
const DEFAULT_PER_SOUND_VOL = 0.7;
const DEFAULT_MASTER_VOL = 0.4;

/* ── Types ── */
interface AudioState {
  /** 总开关 */
  enabled: boolean;
  /** 当前播放的音 id 列表（单选 0~1，搭配 0~3） */
  activeSoundIds: string[];
  /** 主音量 0~1 */
  masterVolume: number;
  /** 每路音量 0~1 */
  perSoundVolume: Record<string, number>;
  /** 每路静音 */
  muted: Record<string, boolean>;
  /** 面板是否展开 */
  expanded: boolean;
  /** 搭配模式（允许同时播放多路） */
  mixMode: boolean;

  /* ── Actions ── */
  toggleEnabled: () => void;
  /** 选择/取消背景音。单选模式：切换唯一音；搭配模式：添加/移除（≤3） */
  selectSound: (id: string) => void;
  /** 显式移除某路音（搭配模式关闭按钮） */
  removeSound: (id: string) => void;
  /** 切换搭配模式。关闭时只保留第一路（如有） */
  toggleMixMode: () => void;
  setMasterVolume: (v: number) => void;
  setSoundVolume: (id: string, v: number) => void;
  toggleMute: (id: string) => void;
  toggleExpanded: () => void;
  /** 停止全部 */
  stopAll: () => void;
}

/* ── Helpers ── */
function defaultPerSoundVolume(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of SOUND_CATALOG) out[s.id] = DEFAULT_PER_SOUND_VOL;
  return out;
}

/* ── Validation ── */
function validatePersisted(raw: Record<string, unknown> | null): Partial<AudioState> | null {
  if (!raw) return null;
  const r: Partial<AudioState> = {};

  if (typeof raw.enabled === 'boolean') r.enabled = raw.enabled;

  // Migrate old activeSoundId → activeSoundIds
  if (Array.isArray(raw.activeSoundIds)) {
    r.activeSoundIds = (raw.activeSoundIds as unknown[]).filter(
      (x): x is string => typeof x === 'string',
    );
  } else if (typeof raw.activeSoundId === 'string' && raw.activeSoundId) {
    r.activeSoundIds = [raw.activeSoundId as string];
  }

  if (typeof raw.masterVolume === 'number' && raw.masterVolume >= 0 && raw.masterVolume <= 1) {
    r.masterVolume = raw.masterVolume;
  }
  if (raw.perSoundVolume && typeof raw.perSoundVolume === 'object' && !Array.isArray(raw.perSoundVolume)) {
    const psv: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw.perSoundVolume as Record<string, unknown>)) {
      if (typeof v === 'number' && v >= 0 && v <= 1) psv[k] = v;
    }
    r.perSoundVolume = psv;
  }
  if (raw.muted && typeof raw.muted === 'object' && !Array.isArray(raw.muted)) {
    const m: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(raw.muted as Record<string, unknown>)) {
      if (typeof v === 'boolean') m[k] = v;
    }
    r.muted = m;
  }
  if (typeof raw.expanded === 'boolean') r.expanded = raw.expanded;
  if (typeof raw.mixMode === 'boolean') r.mixMode = raw.mixMode;

  return r;
}

/* ── Migration from old timer.soundEnabled ── */
function migrateOldSoundEnabled(): boolean | undefined {
  try {
    const timerRaw = localStorage.getItem('time-garden-timer');
    if (!timerRaw) return undefined;
    const t = JSON.parse(timerRaw);
    if (typeof t.soundEnabled === 'boolean') return t.soundEnabled;
  } catch { /* ignore */ }
  return undefined;
}

/* ── Init ── */
const persisted = validatePersisted(loadState<Record<string, unknown>>('audio'));
const oldSoundEnabled = !persisted ? migrateOldSoundEnabled() : undefined;

/* ── Store ── */
export const useAudioStore = create<AudioState>()((set, get) => ({
  enabled: persisted?.enabled ?? oldSoundEnabled ?? false,
  activeSoundIds: persisted?.activeSoundIds ?? [],
  masterVolume: persisted?.masterVolume ?? DEFAULT_MASTER_VOL,
  perSoundVolume: { ...defaultPerSoundVolume(), ...persisted?.perSoundVolume },
  muted: persisted?.muted ?? {},
  expanded: persisted?.expanded ?? false,
  mixMode: persisted?.mixMode ?? false,

  toggleEnabled: () => {
    const s = get();
    if (s.enabled) {
      set({ enabled: false, activeSoundIds: [] });
    } else {
      set({ enabled: true });
    }
  },

  selectSound: (id: string) => {
    const s = get();
    if (!s.enabled) return;

    const ids = s.activeSoundIds;
    const isAlreadyActive = ids.includes(id);

    if (s.mixMode) {
      // ── Mix mode ──
      if (isAlreadyActive) {
        // Remove this sound
        set({ activeSoundIds: ids.filter((x) => x !== id) });
      } else {
        // Add, but max 3
        if (ids.length >= MAX_MIX_SOUNDS) return; // rejected — UI shows toast
        set({ activeSoundIds: [...ids, id] });
      }
    } else {
      // ── Single mode ──
      if (isAlreadyActive) {
        // Toggle off
        set({ activeSoundIds: [] });
      } else {
        // Replace with this one
        set({ activeSoundIds: [id] });
      }
    }
  },

  removeSound: (id: string) => {
    set((s) => ({
      activeSoundIds: s.activeSoundIds.filter((x) => x !== id),
    }));
  },

  toggleMixMode: () => {
    const s = get();
    const newMix = !s.mixMode;
    if (!newMix) {
      // Exiting mix mode: keep only the first sound (if any)
      const keep = s.activeSoundIds.length > 0 ? [s.activeSoundIds[0]] : [];
      set({ mixMode: false, activeSoundIds: keep });
    } else {
      set({ mixMode: true });
    }
  },

  setMasterVolume: (v: number) => {
    set({ masterVolume: Math.max(0, Math.min(1, v)) });
  },

  setSoundVolume: (id: string, v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    set((s) => ({
      perSoundVolume: { ...s.perSoundVolume, [id]: clamped },
    }));
  },

  toggleMute: (id: string) => {
    set((s) => ({
      muted: { ...s.muted, [id]: !s.muted[id] },
    }));
  },

  toggleExpanded: () => {
    set((s) => ({ expanded: !s.expanded }));
  },

  stopAll: () => {
    set({ activeSoundIds: [] });
  },
}));

/* ── Persistence ── */
useAudioStore.subscribe((state) => {
  saveState('audio', {
    enabled: state.enabled,
    activeSoundIds: state.activeSoundIds,
    masterVolume: state.masterVolume,
    perSoundVolume: state.perSoundVolume,
    muted: state.muted,
    expanded: state.expanded,
    mixMode: state.mixMode,
  });
});

/* ── Selectors ── */
export const getActiveSoundDefs = (): SoundDef[] => {
  const ids = useAudioStore.getState().activeSoundIds;
  return ids
    .map((id) => SOUND_CATALOG.find((s) => s.id === id))
    .filter((d): d is SoundDef => d !== undefined);
};

export const MAX_MIX = MAX_MIX_SOUNDS;
export { SOUND_CATALOG };
