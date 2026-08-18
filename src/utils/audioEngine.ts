/**
 * audioEngine.ts — 花园音景音频引擎 v2
 *
 * 根因修复：
 *   - 每个 Audio 实例独立管理淡入淡出定时器（不再全局共享 fadeTimer）
 *   - 所有活跃实例记录在 activeMap 中，stopAll() 遍历停止全部
 *   - 请求序号 (requestToken) 防止快速连点产生并发实例
 *   - 音量直接写 audio.volume（不依赖 interval），实时生效
 *
 * 支持单选模式（1路）和搭配模式（≤3路）。
 */

/* ── Sound catalog ── */
export interface SoundDef {
  id: string;
  emoji: string;
  name: string;
  src: string;
}

// 使用 BASE_URL 构建资源路径，兼容 web（/）与 Electron file://（./）两种场景
const BASE = import.meta.env.BASE_URL;

export const SOUND_CATALOG: SoundDef[] = [
  { id: 'rain',          emoji: '🌧️', name: '细雨绵绵',   src: `${BASE}assets/audio/rain.mp3` },
  { id: 'morning-birds', emoji: '🐦', name: '清晨鸟鸣',   src: `${BASE}assets/audio/morning-birds.mp3` },
  { id: 'stream',        emoji: '🏞️', name: '溪流潺潺',   src: `${BASE}assets/audio/stream.mp3` },
  { id: 'wind',          emoji: '🍃', name: '竹林微风',   src: `${BASE}assets/audio/wind.mp3` },
  { id: 'night-forest',  emoji: '🌙', name: '夏夜虫鸣',   src: `${BASE}assets/audio/night-forest.mp3` },
  { id: 'campfire',      emoji: '🔥', name: '壁炉篝火',   src: `${BASE}assets/audio/campfire.mp3` },
  { id: 'jungle-rain',   emoji: '🌴', name: '雨林鸟语',   src: `${BASE}assets/audio/jungle-rain.mp3` },
  { id: 'waterfall',     emoji: '💧', name: '瀑布水声',   src: `${BASE}assets/audio/waterfall.mp3` },
];

/* ── Constants ── */
const FADE_OUT_MS = 300;
const FADE_IN_MS = 500;
const FADE_STEPS = 20;

/* ── Engine state ── */
/** All currently playing audio instances, keyed by soundId */
const activeMap = new Map<string, HTMLAudioElement>();
/** Per-instance fade timers, keyed by soundId */
const fadeTimers = new Map<string, ReturnType<typeof setInterval>>();
/** Request sequence token — prevents race conditions from rapid clicks */
let requestToken = 0;

/* ── Per-instance fade helpers ── */

function clearFadeFor(id: string) {
  const timer = fadeTimers.get(id);
  if (timer !== undefined) {
    clearInterval(timer);
    fadeTimers.delete(id);
  }
}

function clearAllFades() {
  for (const timer of fadeTimers.values()) {
    clearInterval(timer);
  }
  fadeTimers.clear();
}

/**
 * Fade an audio element's volume from `from` to `to` over `durationMs`.
 * Timer is bound to the soundId — does NOT interfere with other instances.
 */
function fadeVolumeFor(
  id: string,
  audio: HTMLAudioElement,
  from: number,
  to: number,
  durationMs: number,
  cb?: () => void,
) {
  clearFadeFor(id);
  const step = (to - from) / FADE_STEPS;
  const interval = durationMs / FADE_STEPS;
  let current = from;
  let count = 0;

  const timer = setInterval(() => {
    count++;
    current += step;
    if (count >= FADE_STEPS) {
      audio.volume = Math.max(0, Math.min(1, to));
      clearFadeFor(id);
      cb?.();
    } else {
      audio.volume = Math.max(0, Math.min(1, current));
    }
  }, interval);

  fadeTimers.set(id, timer);
}

/**
 * Immediately stop and clean up a single audio instance.
 */
function destroyInstance(id: string) {
  clearFadeFor(id);
  const audio = activeMap.get(id);
  if (audio) {
    audio.pause();
    audio.currentTime = 0;
    audio.src = '';
    audio.remove();
    activeMap.delete(id);
  }
}

/* ── Public API ── */

/**
 * Get a new request token. Callers should check this token
 * before proceeding with async operations to avoid stale actions.
 */
export function getToken(): number {
  return ++requestToken;
}

/**
 * Play a single sound. Fades in over FADE_IN_MS.
 * If already playing, just updates volume.
 */
export function play(
  id: string,
  perSoundVol: number,
  masterVol: number,
): void {
  // Already playing — clear any stale fade-out timer first (stop→play race),
  // then update volume immediately.
  const existing = activeMap.get(id);
  if (existing) {
    clearFadeFor(id);
    existing.volume = Math.max(0, Math.min(1, perSoundVol * masterVol));
    return;
  }

  const def = SOUND_CATALOG.find((s) => s.id === id);
  if (!def) return;

  const audio = new Audio(def.src);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;

  activeMap.set(id, audio);

  const targetVol = Math.max(0, Math.min(1, perSoundVol * masterVol));

  const onReady = () => {
    // Check if this instance is still active (might have been removed by rapid click)
    if (!activeMap.has(id)) {
      audio.src = '';
      audio.remove();
      return;
    }
    audio.play().then(() => {
      // Double-check still active after async play()
      if (!activeMap.has(id)) {
        audio.pause();
        audio.src = '';
        audio.remove();
        return;
      }
      fadeVolumeFor(id, audio, 0, targetVol, FADE_IN_MS);
    }).catch(() => {
      // Autoplay blocked or error — clean up
      destroyInstance(id);
    });
  };

  if (audio.readyState >= 2) {
    onReady();
  } else {
    audio.addEventListener('canplay', onReady, { once: true });
    // Timeout fallback: if canplay never fires, clean up
    setTimeout(() => {
      if (activeMap.has(id) && audio.readyState < 2) {
        destroyInstance(id);
      }
    }, 10000);
  }
}

/**
 * Stop a single sound with fade-out.
 */
export function stop(id: string): void {
  const audio = activeMap.get(id);
  if (!audio) return;

  // If volume is already 0 or near-0, just destroy immediately
  if (audio.volume < 0.05) {
    destroyInstance(id);
    return;
  }

  fadeVolumeFor(id, audio, audio.volume, 0, FADE_OUT_MS, () => {
    destroyInstance(id);
  });
}

/**
 * Stop ALL playing sounds immediately (no fade).
 * This is the nuclear option — guaranteed to silence everything.
 */
export function stopAll(): void {
  clearAllFades();
  for (const [id, audio] of activeMap.entries()) {
    audio.pause();
    audio.currentTime = 0;
    audio.src = '';
    audio.remove();
    activeMap.delete(id);
  }
}

/**
 * Set volume for a specific sound. Takes effect immediately (no fade timer).
 * actualVolume = perSoundVol × masterVol.
 */
export function setSoundVolume(id: string, perSoundVol: number, masterVol: number): void {
  const audio = activeMap.get(id);
  if (!audio) return;
  audio.volume = Math.max(0, Math.min(1, perSoundVol * masterVol));
}

/**
 * Set volume for ALL currently playing sounds (master volume change).
 * Each sound's actual volume = its perSoundVol × new masterVol.
 */
export function setMasterVol(
  perSoundVols: Record<string, number>,
  masterVol: number,
  mutedIds?: Record<string, boolean>,
): void {
  for (const [id, audio] of activeMap.entries()) {
    const isMuted = mutedIds?.[id] ?? false;
    const perVol = perSoundVols[id] ?? 0.7;
    audio.volume = isMuted ? 0 : Math.max(0, Math.min(1, perVol * masterVol));
  }
}

/**
 * Get all currently playing sound ids.
 */
export function getPlayingIds(): string[] {
  return Array.from(activeMap.keys());
}

/**
 * Check if a specific sound is playing.
 */
export function isPlaying(id: string): boolean {
  return activeMap.has(id);
}
