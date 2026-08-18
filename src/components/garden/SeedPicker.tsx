import React, { useState, useMemo } from 'react';
import {
  useGardenStore,
  PLANT_TYPES,
  SEED_TO_PLANT,
  type PlantType,
} from '@/stores/garden';
import { useInteractionStore, type SelectedSeed } from '@/stores/interaction';

/* ------------------------------------------------------------------ */
/*  Rarity mapping                                                     */
/* ------------------------------------------------------------------ */
type Rarity = 'common' | 'uncommon' | 'rare';

const PLANT_RARITY: Record<PlantType, Rarity> = {
  flower: 'common',
  sunflower: 'common',
  tulip: 'common',
  rose: 'uncommon',
  tree: 'uncommon',
  cactus: 'rare',
  cherry: 'rare',
};

const RARITY_LABEL: Record<Rarity, string> = {
  common: '普通',
  uncommon: '优良',
  rare: '稀有',
};

const RARITY_CLASS: Record<Rarity, string> = {
  common: 'rarity-common',
  uncommon: 'rarity-uncommon',
  rare: 'rarity-rare',
};

/* ------------------------------------------------------------------ */
/*  SeedPicker                                                         */
/* ------------------------------------------------------------------ */
interface SeedPickerProps {
  onClose: () => void;
}

const SeedPicker: React.FC<SeedPickerProps> = ({ onClose }) => {
  const inventory = useGardenStore((s) => s.inventory);
  const selectSeed = useInteractionStore((s) => s.selectSeed);
  const [selected, setSelected] = useState<SelectedSeed | null>(null);

  /* ── Build seed list ── */
  const seedList = useMemo(() => {
    return Object.entries(inventory)
      .filter(([id]) => id in SEED_TO_PLANT)
      .map(([id, entry]) => {
        const plantType = SEED_TO_PLANT[id];
        const plantInfo = PLANT_TYPES[plantType];
        return {
          id,
          plantType,
          name: entry.name,
          icon: entry.icon,
          count: entry.count,
          growTime: plantInfo?.growTime ?? 0,
          rarity: PLANT_RARITY[plantType] ?? 'common',
        };
      });
  }, [inventory]);

  const handleSelect = (seed: typeof seedList[number]) => {
    if (seed.count <= 0) return;
    const sel: SelectedSeed = {
      id: seed.id,
      plantType: seed.plantType,
      name: seed.name,
      icon: seed.icon,
    };
    setSelected(sel);
  };

  const handleConfirm = () => {
    if (!selected) return;
    selectSeed(selected);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel seed-picker-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h3>选择种子</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {seedList.length === 0 ? (
            <div className="seed-picker-empty">
              <div className="seed-picker-empty-icon">🌱</div>
              <p>还没有种子</p>
              <p className="seed-picker-hint">完成番茄钟获得奖励种子，或去商店购买</p>
            </div>
          ) : (
            <>
              <div className="seed-grid">
                {seedList.map((seed) => {
                  const isSelected = selected?.id === seed.id;
                  return (
                    <button
                      key={seed.id}
                      className={`seed-card ${isSelected ? 'seed-card--selected' : ''} ${seed.count <= 0 ? 'seed-card--disabled' : ''}`}
                      onClick={() => handleSelect(seed)}
                      disabled={seed.count <= 0}
                    >
                      {/* Rarity badge */}
                      <span className={`seed-rarity ${RARITY_CLASS[seed.rarity]}`}>
                        {RARITY_LABEL[seed.rarity]}
                      </span>
                      {/* Icon */}
                      <span className="seed-card-icon">{seed.icon}</span>
                      {/* Name */}
                      <span className="seed-card-name">{seed.name}</span>
                      {/* Grow time */}
                      <span className="seed-card-time">
                        {seed.growTime}s
                      </span>
                      {/* Count */}
                      <span className={`seed-card-count ${seed.count <= 0 ? 'text-muted' : 'text-green'}`}>
                        x{seed.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Hint when only 1 seed */}
              {seedList.length <= 1 && (
                <div className="seed-picker-hint">
                  完成更多番茄钟来解锁新种子
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {selected && (
          <div className="modal-footer">
            <button className="btn btn-primary seed-plant-btn" onClick={handleConfirm}>
              种植到地块 {selected.icon}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SeedPicker;
