/**
 * SoundBar v2 — 花园音景入口组件
 *
 * 修复要点：
 *   - 顶部控制条去重：只显示当前音名 + 关闭按钮，不放第二套音量滑块
 *   - 每张卡片保留一套「音量+静音」控件
 *   - 单选模式：未选中音的卡片控件禁用
 *   - 搭配模式：最多3路，第4路被拒并提示
 *   - 主音量实时生效
 *
 * 暖色马卡龙风格。
 */
import React, { useCallback, useState } from 'react';
import { useAudioStore, SOUND_CATALOG, MAX_MIX } from '@/stores/audio';

/* ── Component ── */
const SoundBar: React.FC = () => {
  const enabled = useAudioStore((s) => s.enabled);
  const activeSoundIds = useAudioStore((s) => s.activeSoundIds);
  const masterVolume = useAudioStore((s) => s.masterVolume);
  const perSoundVolume = useAudioStore((s) => s.perSoundVolume);
  const muted = useAudioStore((s) => s.muted);
  const expanded = useAudioStore((s) => s.expanded);
  const mixMode = useAudioStore((s) => s.mixMode);

  const toggleEnabled = useAudioStore((s) => s.toggleEnabled);
  const selectSound = useAudioStore((s) => s.selectSound);
  const removeSound = useAudioStore((s) => s.removeSound);
  const toggleMixMode = useAudioStore((s) => s.toggleMixMode);
  const setMasterVolume = useAudioStore((s) => s.setMasterVolume);
  const setSoundVolume = useAudioStore((s) => s.setSoundVolume);
  const toggleMute = useAudioStore((s) => s.toggleMute);
  const toggleExpanded = useAudioStore((s) => s.toggleExpanded);
  const stopAll = useAudioStore((s) => s.stopAll);

  // Toast for "max 3 sounds" rejection
  const [mixToast, setMixToast] = useState(false);

  const handleMasterVol = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => setMasterVolume(Number(e.target.value)),
    [setMasterVolume],
  );

  const handleSelect = useCallback(
    (id: string) => {
      const s = useAudioStore.getState();
      // In mix mode, check if we'd exceed the limit
      if (s.mixMode && !s.activeSoundIds.includes(id) && s.activeSoundIds.length >= MAX_MIX) {
        setMixToast(true);
        setTimeout(() => setMixToast(false), 2000);
        return;
      }
      selectSound(id);
    },
    [selectSound],
  );

  // Build display name for collapsed bar
  const activeDefs = activeSoundIds
    .map((id) => SOUND_CATALOG.find((s) => s.id === id))
    .filter(Boolean);

  const displayName = activeDefs.length === 0
    ? '选择背景音'
    : activeDefs.length <= 2
      ? activeDefs.map((d) => `${d!.emoji} ${d!.name}`).join(' + ')
      : `${activeDefs.length} 个音景播放中`;

  const hasActive = activeSoundIds.length > 0;

  return (
    <div className="sound-bar-wrapper">
      {/* ── Collapsed bar (always visible) ── */}
      <div className="sound-bar-collapsed">
        {/* Left: toggle + current sound name */}
        <div className="sound-bar-left">
          <button
            className={`sound-bar-toggle-btn ${enabled ? 'sound-bar-toggle-on' : ''}`}
            onClick={toggleEnabled}
            title={enabled ? '关闭花园音景' : '开启花园音景'}
          >
            🎵
          </button>

          {enabled ? (
            <span className="sound-bar-current-name">
              {displayName}
            </span>
          ) : (
            <span className="sound-bar-current-name sound-bar-off-label">花园音景</span>
          )}

          {/* Close/stop button when sounds are playing */}
          {enabled && hasActive && (
            <button
              className="sound-bar-stop-btn"
              onClick={stopAll}
              title="停止全部"
            >
              ✕
            </button>
          )}
        </div>

        {/* Right: master volume + mix toggle + expand */}
        {enabled && (
          <div className="sound-bar-right">
            <span className="sound-bar-vol-icon">
              {masterVolume === 0 ? '🔇' : masterVolume < 0.4 ? '🔈' : masterVolume < 0.7 ? '🔉' : '🔊'}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={masterVolume}
              onChange={handleMasterVol}
              className="sound-bar-master-slider"
              title={`主音量 ${Math.round(masterVolume * 100)}%`}
            />
            <button
              className={`sound-bar-mix-btn ${mixMode ? 'sound-bar-mix-on' : ''}`}
              onClick={toggleMixMode}
              title={mixMode ? '关闭搭配模式' : '开启搭配模式（最多3路混音）'}
            >
              🎛️
            </button>
            <button
              className={`sound-bar-expand-btn ${expanded ? 'sound-bar-expand-open' : ''}`}
              onClick={toggleExpanded}
              title={expanded ? '收起' : '展开选择'}
            >
              ▾
            </button>
          </div>
        )}
      </div>

      {/* Mix mode toast */}
      {mixToast && (
        <div className="sound-bar-mix-toast animate-fadeIn">
          最多搭配 {MAX_MIX} 个音景
        </div>
      )}

      {/* ── Expanded panel ── */}
      {enabled && expanded && (
        <div className="sound-bar-expanded animate-fadeIn">
          {/* Mix mode hint */}
          {mixMode && (
            <div className="sound-bar-mix-hint">
              🎛️ 搭配模式已开启 — 可同时播放最多 {MAX_MIX} 个音景
              {activeSoundIds.length > 0 && (
                <span className="sound-bar-mix-count">
                  ({activeSoundIds.length}/{MAX_MIX})
                </span>
              )}
            </div>
          )}

          {/* Sound grid */}
          <div className="sound-grid">
            {SOUND_CATALOG.map((def) => {
              const isActive = activeSoundIds.includes(def.id);
              const isMuted = muted[def.id] ?? false;
              const vol = perSoundVolume[def.id] ?? 0.7;
              // In single mode: disable controls for non-active cards
              const controlsDisabled = !mixMode && !isActive;

              return (
                <div
                  key={def.id}
                  className={`sound-card ${isActive ? 'sound-card-active' : ''} ${isMuted && isActive ? 'sound-card-muted' : ''}`}
                >
                  <button
                    className="sound-card-btn"
                    onClick={() => handleSelect(def.id)}
                    title={isActive ? '停止' : `播放 ${def.name}`}
                  >
                    <span className="sound-card-emoji">{def.emoji}</span>
                    <span className="sound-card-name">{def.name}</span>
                    {isActive && <span className="sound-card-playing-dot" />}
                  </button>

                  {/* Per-sound volume + mute — disabled for non-active in single mode */}
                  <div className={`sound-card-controls ${controlsDisabled ? 'sound-card-controls-disabled' : ''}`}>
                    <button
                      className="sound-card-mute-btn"
                      onClick={() => toggleMute(def.id)}
                      title={isMuted ? '取消静音' : '静音'}
                      disabled={controlsDisabled}
                    >
                      {isMuted ? '🔇' : '🔈'}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={isMuted ? 0 : vol}
                      onChange={(e) => setSoundVolume(def.id, Number(e.target.value))}
                      className="sound-card-vol-slider"
                      disabled={controlsDisabled || isMuted}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(SoundBar);
