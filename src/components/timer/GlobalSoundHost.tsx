/**
 * GlobalSoundHost v2 — 全局音频宿主
 *
 * 挂载在 App 层，订阅 audio store 变化并驱动 audioEngine。
 * 核心职责：
 *   1. 对比 store 的 activeSoundIds 与引擎实际播放列表，diff 启停
 *   2. 音量/静音变化实时写入引擎（不依赖定时器）
 *   3. visibilitychange 恢复播放
 *   4. 卸载时 stopAll()
 *
 * 组件不渲染任何 UI。
 */
import { useEffect, useRef } from 'react';
import { useAudioStore } from '@/stores/audio';
import {
  play,
  stop,
  stopAll,
  setSoundVolume,
  setMasterVol,
  getPlayingIds,
} from '@/utils/audioEngine';

const GlobalSoundHost: React.FC = () => {
  const enabled = useAudioStore((s) => s.enabled);
  const activeSoundIds = useAudioStore((s) => s.activeSoundIds);
  const masterVolume = useAudioStore((s) => s.masterVolume);
  const perSoundVolume = useAudioStore((s) => s.perSoundVolume);
  const muted = useAudioStore((s) => s.muted);

  // Refs for latest values
  const stateRef = useRef({ enabled, activeSoundIds, masterVolume, perSoundVolume, muted });
  stateRef.current = { enabled, activeSoundIds, masterVolume, perSoundVolume, muted };

  // ── Sync activeSoundIds → engine (start/stop diff) ──
  useEffect(() => {
    const s = stateRef.current;
    if (!s.enabled) {
      stopAll();
      return;
    }

    const desired = new Set(s.activeSoundIds);
    const actual = new Set(getPlayingIds());

    // Stop sounds that are playing but no longer desired
    for (const id of actual) {
      if (!desired.has(id)) {
        stop(id);
      }
    }

    // Start sounds that are desired but not yet playing
    for (const id of desired) {
      if (!actual.has(id)) {
        const isMuted = s.muted[id] ?? false;
        if (isMuted) continue;
        const vol = s.perSoundVolume[id] ?? 0.7;
        play(id, vol, s.masterVolume);
      }
    }
  }, [enabled, activeSoundIds]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Sync volume/mute changes → engine (immediate, no fade) ──
  useEffect(() => {
    const s = stateRef.current;
    if (!s.enabled) return;

    // Update all playing sounds with current volume settings
    setMasterVol(s.perSoundVolume, s.masterVolume, s.muted);
  }, [masterVolume, perSoundVolume, muted]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Cleanup on unmount ──
  useEffect(() => {
    return () => {
      stopAll();
    };
  }, []);

  // ── Visibility change: resume audio when returning to tab ──
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState !== 'visible') return;
      const s = stateRef.current;
      if (!s.enabled || s.activeSoundIds.length === 0) return;

      const actual = new Set(getPlayingIds());
      for (const id of s.activeSoundIds) {
        if (!actual.has(id)) {
          const isMuted = s.muted[id] ?? false;
          if (isMuted) continue;
          const vol = s.perSoundVolume[id] ?? 0.7;
          play(id, vol, s.masterVolume);
        }
      }
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []);

  return null;
};

export default GlobalSoundHost;
