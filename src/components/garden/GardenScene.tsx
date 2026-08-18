import React, { useState, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  useGardenStore,
  type PlantType,
  type GrowthStage,
  type BuildingType,
  type DecorationData,
} from '@/stores/garden';
import { useInteractionStore } from '@/stores/interaction';
import { useWeatherStore, type WeatherType } from '@/stores/weather';
import { useSettingsStore } from '@/stores/settings';
import Gardener from '@/components/garden/Gardener';
import PlantSprite from '@/components/garden/PlantSprite';
import Pasture from '@/components/garden/Pasture';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
interface GardenSceneProps {
  onPlotClick?: (plotId: number) => void;
  onItemDrop?: (plotId: number) => void;
  itemDragActive?: boolean;
  /** Sculpture being placed — enables ghost preview on hover */
  placingSculpture?: { id: string; name: string; icon: string; gridW: number; gridH: number } | null;
  /** Currently picked-up sculpture (being repositioned) — similar ghost preview */
  movingSculpture?: { id: string; name: string; icon: string; gridW: number; gridH: number; fromPlotId: number } | null;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const PLOT_SIZE = 82;
const PLOT_GAP = 14;
const GRID_COLS = 6;
const GRID_ROWS = 6;
const CANVAS_PAD = 60;
/** Base canvas size for the 6x6 garden grid (top-left quadrant) */
const GARDEN_GRID_W = CANVAS_PAD * 2 + GRID_COLS * PLOT_SIZE + (GRID_COLS - 1) * PLOT_GAP;
const GARDEN_GRID_H = CANVAS_PAD * 2 + GRID_ROWS * PLOT_SIZE + (GRID_ROWS - 1) * PLOT_GAP;

const BLOOM_EMOJI: Record<PlantType, string> = {
  flower: '🌸', sunflower: '🌻', tree: '🌳', rose: '', tulip: '🌷', cactus: '🌵', cherry: '🌸',
};

const BUILDING_EMOJI: Record<BuildingType, string> = {
  building: '🏠', fountain: '⛲', landmark: '🗼',
};

/** Compute top-left position of a plot by index */
export function plotPosition(index: number) {
  const col = index % GRID_COLS;
  const row = Math.floor(index / GRID_COLS);
  return {
    x: CANVAS_PAD + col * (PLOT_SIZE + PLOT_GAP),
    y: CANVAS_PAD + row * (PLOT_SIZE + PLOT_GAP),
  };
}

/** Centre of a plot */
export function plotCenter(index: number) {
  const p = plotPosition(index);
  return { x: p.x + PLOT_SIZE / 2, y: p.y + PLOT_SIZE / 2 };
}

/* ------------------------------------------------------------------ */
/*  Edge decoration data                                               */
/* ------------------------------------------------------------------ */
const EDGE_DECORATIONS = [
  { emoji: '🌲', x: 20, y: 60 }, { emoji: '🌲', x: 50, y: 30 },
  { emoji: '🪨', x: GARDEN_GRID_W - 60, y: 80 }, { emoji: '🌲', x: GARDEN_GRID_W - 40, y: 180 },
  { emoji: '🌸', x: 30, y: GARDEN_GRID_H - 80 }, { emoji: '🌲', x: 60, y: GARDEN_GRID_H - 50 },
  { emoji: '🪨', x: GARDEN_GRID_W - 70, y: GARDEN_GRID_H - 60 }, { emoji: '🌲', x: GARDEN_GRID_W - 40, y: GARDEN_GRID_H - 120 },
  { emoji: '🌼', x: GARDEN_GRID_W / 2 - 30, y: 25 }, { emoji: '🌿', x: GARDEN_GRID_W / 2 + 20, y: 35 },
  { emoji: '🪵', x: 15, y: GARDEN_GRID_H / 2 }, { emoji: '🪵', x: GARDEN_GRID_W - 25, y: GARDEN_GRID_H / 2 },
  { emoji: '🌲', x: 15, y: GARDEN_GRID_H / 2 - 80 }, { emoji: '🌲', x: GARDEN_GRID_W - 30, y: GARDEN_GRID_H / 2 + 80 },
  { emoji: '🍀', x: GARDEN_GRID_W / 2 - 60, y: GARDEN_GRID_H - 30 }, { emoji: '🍀', x: GARDEN_GRID_W / 2 + 50, y: GARDEN_GRID_H - 25 },
];

/* ------------------------------------------------------------------ */
/*  Plot Cell Component                                                */
/* ------------------------------------------------------------------ */
interface PlotCellProps {
  plotId: number;
  index: number;
  unlocked: boolean;
  plant: { type: PlantType; stage: GrowthStage; growth: number; maxGrowth: number } | null;
  building: { type: BuildingType } | null;
  decoration: DecorationData | null;
  onClick?: (plotId: number) => void;
  onRemoveDeco?: (plotId: number) => void;
  isPlantable: boolean;
  isHovered: boolean;
  fogCleared: boolean;
  isItemTarget?: boolean;
  onItemDrop?: (plotId: number) => void;
  /** M1: timestamp of last growth — drives the burst animation */
  lastGrewAt?: number | null;
  /** M1: whether this plot just grew (within animation window) */
  justGrew?: boolean;
  /** M1: part of the 3×3 starter seed array (plots 0-8) */
  isStarter?: boolean;
  /** M1: this starter slot has been lit by a completion */
  isStarterLit?: boolean;
  /** Ghost preview: sculpture being placed */
  placingSculpture?: { id: string; name: string; icon: string; gridW: number; gridH: number } | null;
  /** Ghost preview: sculpture being moved */
  movingSculpture?: { id: string; name: string; icon: string; gridW: number; gridH: number; fromPlotId: number } | null;
  /** Whether this cell is part of the current ghost preview (valid placement) */
  previewCells?: number[];
  /** Whether the ghost preview for this cell would be valid */
  previewValid?: boolean;
  /** Hovered plot ID — used to anchor the preview icon to the hovered cell */
  hoveredPlotId?: number | null;
}

const PlotCell = React.memo(({
  plotId, index, unlocked, plant, building, decoration, onClick, onRemoveDeco, isPlantable, isHovered, fogCleared, isItemTarget, onItemDrop,
  lastGrewAt, justGrew, isStarter, isStarterLit,
  placingSculpture, movingSculpture, previewCells, previewValid, hoveredPlotId,
}: PlotCellProps) => {
  const isBloomed = plant?.stage === 'bloomed';
  const growthPercent = plant ? Math.min(plant.growth / plant.maxGrowth, 1) : 0;
  const pos = plotPosition(index);
  const pctDisplay = Math.round(growthPercent * 100);

  // Is this cell part of the placement/move ghost preview?
  const isInPreview = previewCells?.includes(plotId) ?? false;
  const previewSculpture = placingSculpture ?? movingSculpture ?? null;
  const isMainPreviewCell = hoveredPlotId != null && plotId === hoveredPlotId;

  // 估算剩余时间（假设每秒+1 growth 的基础速率）
  const remainingGrowth = plant ? plant.maxGrowth - plant.growth : 0;
  const remainingMinutes = plant ? Math.ceil(remainingGrowth / 60) : 0;

  let className = 'map-plot';
  if (!unlocked) className += ' map-plot--locked';
  else if (decoration) className += ' map-plot--decoration';
  else if (building) className += ' map-plot--building';
  else if (!plant) className += ' map-plot--empty';
  else if (isBloomed) className += ' map-plot--bloomed';
  else className += ' map-plot--growing';

  if (isPlantable) className += ' map-plot--plantable';
  if (isHovered) className += ' map-plot--hovered';
  if (fogCleared) className += ' map-plot--fog-cleared';
  if (isItemTarget) className += ' map-plot--item-target';
  if (justGrew) className += ' map-plot--grew';

  // 道具拖放处理
  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (isItemTarget && plant && !isBloomed) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  }, [isItemTarget, plant, isBloomed]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    if (isItemTarget && plant && !isBloomed && onItemDrop) {
      e.preventDefault();
      onItemDrop(plotId);
    }
  }, [isItemTarget, plant, isBloomed, onItemDrop, plotId]);

  return (
    <div
      className={className}
      onClick={() => onClick?.(plotId)}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      style={{
        position: 'absolute',
        left: pos.x,
        top: pos.y,
        width: PLOT_SIZE,
        height: PLOT_SIZE,
      }}
      title={
        decoration
          ? decoration.sculptureId.startsWith('occupied-by-')
            ? '雕塑占用'
            : `${decoration.name}（点击移除）`
          : plant
            ? `${isBloomed ? '点击收获！' : `生长中 ${Math.round(growthPercent * 100)}%`}`
            : building
              ? '建筑'
              : unlocked
                ? isPlantable ? '点击种植' : '空地块'
                : '点击解锁'
      }
    >
      {/* Locked: fog-covered wasteland */}
      {!unlocked && (
        <div className="map-plot-fog">
          <span className="plot-lock-icon">🔒</span>
        </div>
      )}

      {/* Empty: soil with seed placeholder (M1 — no more bare khaki tiles) */}
      {unlocked && !plant && !building && !decoration && (
        <div className="map-plot-soil">
          {isStarter && (
            <span
              className={`plot-seed-placeholder ${isStarterLit ? 'plot-seed--lit' : 'plot-seed--dormant'}`}
              title={isStarterLit ? '成长种子已点亮' : '完成专注点亮这颗种子'}
            >
              {isStarterLit ? '🌱' : '🌰'}
            </span>
          )}
          {isPlantable && <span className="plot-plant-hint">+</span>}
        </div>
      )}

      {/* M1: growth burst — sparkle pop right after a completion-driven growth */}
      {!decoration && plant && justGrew && (
        <div className="growth-burst" key={lastGrewAt ?? 0} aria-hidden>
          <span className="growth-burst-spark" style={{ left: '18%', top: '30%' }}>✦</span>
          <span className="growth-burst-spark" style={{ left: '72%', top: '22%' }}>✧</span>
          <span className="growth-burst-spark" style={{ left: '50%', top: '8%' }}>✦</span>
        </div>
      )}

      {/* ── Ghost placement preview (CoC-style) ── */}
      {isInPreview && previewSculpture && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'var(--border-radius-sm, 6px)',
            background: previewValid
              ? 'rgba(109,186,122,0.28)'
              : 'rgba(220,80,60,0.28)',
            border: `2px dashed ${previewValid ? 'rgba(109,186,122,0.7)' : 'rgba(220,80,60,0.7)'}`,
            zIndex: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          {isMainPreviewCell && (
            <span style={{ fontSize: previewSculpture.gridW >= 2 || previewSculpture.gridH >= 2 ? '2.2rem' : '1.6rem', opacity: 0.65 }}>
              {previewSculpture.icon}
            </span>
          )}
        </div>
      )}

      {/* ── Decoration (highest priority — hides plant/building) ── */}
      {decoration && (
        <div
          className={`plot-decoration ${decoration.sculptureId.startsWith('occupied-by-') ? 'plot-decoration--occupied' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            if (!decoration.sculptureId.startsWith('occupied-by-')) {
              onRemoveDeco?.(plotId);
            }
          }}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: decoration.gridW >= 2 || decoration.gridH >= 2 ? '2.6rem' : '2rem',
            cursor: decoration.sculptureId.startsWith('occupied-by-') ? 'default' : 'pointer',
            zIndex: 5,
          }}
          title={
            decoration.sculptureId.startsWith('occupied-by-')
              ? '雕塑占用'
              : `${decoration.name}（点击移除）`
          }
        >
          {decoration.sculptureId.startsWith('occupied-by-') ? (
            /* Occupied cell: tiny subtle dot so users know this cell is taken */
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'rgba(160,140,110,0.30)',
                display: 'block',
                pointerEvents: 'none',
              }}
            />
          ) : (
            <span className="animate-float">{decoration.icon}</span>
          )}
        </div>
      )}

      {/* Building */}
      {!decoration && building && (
        <span className="plot-building-emoji">{BUILDING_EMOJI[building.type]}</span>
      )}

      {/* Plant sprite — emoji-based, never blank */}
      {!decoration && plant && !building && (
        <PlantSprite plantType={plant.type} stage={plant.stage} plotId={plotId} />
      )}

      {/* Bloomed sparkle */}
      {!decoration && isBloomed && (
        <>
          {[0, 1, 2].map((i) => (
            <span key={i} className="crop-sparkle" style={{ animationDelay: `${i * 0.5}s` }}>✦</span>
          ))}
          <div className="crop-harvest-hint">可收获</div>
        </>
      )}

      {/* Growth bar — enhanced with percentage */}
      {!decoration && plant && !isBloomed && (
        <div className="plot-growth-bar" title={`剩余约 ${remainingMinutes} 分钟`}>
          <div className="plot-growth-fill" style={{ width: `${pctDisplay}%` }} />
          <span className="plot-growth-pct">{pctDisplay}%</span>
        </div>
      )}
    </div>
  );
});
PlotCell.displayName = 'PlotCell';

/* ------------------------------------------------------------------ */
/*  Performance: particle count scaling                                */
/* ------------------------------------------------------------------ */
const PERF_SCALE = (() => {
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 4;
  if (cores <= 2) return 0.4;
  if (cores <= 4) return 0.7;
  return 1;
})();

/* ------------------------------------------------------------------ */
/*  Weather Visual Components                                          */
/* ------------------------------------------------------------------ */

/** 云朵 — 按天气调整密度/透明度 */
const Cloud = React.memo(({ top, left, size, delay, duration, dark }: {
  top: string; left: string; size: string; delay: string; duration: string; dark?: boolean;
}) => (
  <div className="cloud-drift" style={{
    position: 'absolute', top, left, fontSize: size,
    animationDelay: delay, animationDuration: duration,
    opacity: dark ? 0.85 : 0.65, zIndex: 3,
    filter: dark ? 'brightness(0.6) saturate(0.7)' : 'none',
  }}>☁️</div>
));
Cloud.displayName = 'Cloud';

/** 雨滴效果 — 支持小雨/大雨/雷雨密度 */
const RainEffect = React.memo(({ intensity = 1 }: { intensity?: number }) => {
  const count = Math.round(40 * intensity * PERF_SCALE);
  const drops = React.useMemo(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 2}s`,
      duration: `${0.4 + Math.random() * 0.3}s`,
      height: `${12 + Math.random() * 18}px`,
    })), [count]);
  return (
    <div className="rain-overlay" style={{ position: 'absolute', inset: 0, zIndex: 25, pointerEvents: 'none', overflow: 'hidden' }}>
      {drops.map((d) => (
        <div key={d.id} className="rain-drop" style={{
          position: 'absolute', left: d.left, top: '-20px', width: '1px', height: d.height,
          background: 'linear-gradient(180deg, transparent, #B0C4DE)', opacity: 0.6,
          animationDelay: d.delay, animationDuration: d.duration,
          transform: intensity > 1 ? 'rotate(-8deg)' : 'none',
        }} />
      ))}
    </div>
  );
});
RainEffect.displayName = 'RainEffect';

/** 雪花飘落 */
const SnowEffect = React.memo(() => {
  const count = Math.round(35 * PERF_SCALE);
  const flakes = React.useMemo(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 5}s`,
      duration: `${3 + Math.random() * 4}s`,
      size: `${6 + Math.random() * 10}px`,
      sway: `${Math.random() * 40 - 20}px`,
    })), [count]);
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 25, pointerEvents: 'none', overflow: 'hidden' }}>
      {flakes.map((f) => (
        <div key={f.id} className="snow-flake" style={{
          position: 'absolute', left: f.left, top: '-15px',
          width: f.size, height: f.size, borderRadius: '50%',
          background: 'radial-gradient(circle, #fff 40%, transparent 70%)',
          opacity: 0.85, animationDelay: f.delay, animationDuration: f.duration,
        }} />
      ))}
    </div>
  );
});
SnowEffect.displayName = 'SnowEffect';

/** 雾气滚动 */
const FogEffect = React.memo(() => {
  const bands = React.useMemo(() =>
    Array.from({ length: 4 }, (_, i) => ({
      id: i,
      top: `${20 + i * 22}%`,
      delay: `${i * 3}s`,
      duration: `${18 + i * 4}s`,
      opacity: 0.25 + i * 0.05,
    })), []);
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 24, pointerEvents: 'none', overflow: 'hidden' }}>
      {bands.map((b) => (
        <div key={b.id} className="fog-band" style={{
          position: 'absolute', top: b.top, left: '-30%', width: '160%', height: '60px',
          background: 'linear-gradient(90deg, transparent 0%, rgba(220,220,220,0.6) 30%, rgba(220,220,220,0.6) 70%, transparent 100%)',
          borderRadius: '50%', opacity: b.opacity,
          animationDelay: b.delay, animationDuration: b.duration,
        }} />
      ))}
    </div>
  );
});
FogEffect.displayName = 'FogEffect';

/** 闪电效果 — 随机闪烁 */
const ThunderEffect = React.memo(() => {
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    const interval = setInterval(() => {
      if (Math.random() < 0.3) {
        setFlash(true);
        setTimeout(() => setFlash(false), 120 + Math.random() * 200);
      }
    }, 3000 + Math.random() * 4000);
    return () => clearInterval(interval);
  }, []);
  if (!flash) return null;
  return (
    <div className="thunder-flash" style={{
      position: 'absolute', inset: 0, zIndex: 30,
      background: 'rgba(255,255,255,0.35)', pointerEvents: 'none',
    }} />
  );
});
ThunderEffect.displayName = 'ThunderEffect';

/** 星空（夜间） */
const StarsEffect = React.memo(() => {
  const count = Math.round(30 * PERF_SCALE);
  const stars = React.useMemo(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 50}%`,
      size: `${1 + Math.random() * 2.5}px`,
      delay: `${Math.random() * 3}s`,
      duration: `${2 + Math.random() * 3}s`,
    })), [count]);
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none', overflow: 'hidden' }}>
      {stars.map((s) => (
        <div key={s.id} className="star-twinkle" style={{
          position: 'absolute', left: s.left, top: s.top,
          width: s.size, height: s.size, borderRadius: '50%',
          background: '#fff', animationDelay: s.delay, animationDuration: s.duration,
        }} />
      ))}
    </div>
  );
});
StarsEffect.displayName = 'StarsEffect';

/** 月亮（夜间） */
const MoonEffect = React.memo(() => (
  <div style={{ position: 'absolute', top: 20, right: 40, zIndex: 3, pointerEvents: 'none' }}>
    <span style={{ fontSize: '2.4rem', filter: 'drop-shadow(0 0 8px rgba(255,255,200,0.5))' }}>🌙</span>
  </div>
));
MoonEffect.displayName = 'MoonEffect';

/** 彩虹拱门 */
const RainbowEffect = React.memo(() => (
  <div className="rainbow-arc" style={{
    position: 'absolute', bottom: '10%', left: '50%', transform: 'translateX(-50%)',
    width: '70%', height: '40%', borderRadius: '50% 50% 0 0',
    border: '6px solid transparent',
    borderTopColor: 'transparent',
    background: 'linear-gradient(180deg, rgba(255,0,0,0.15), rgba(255,165,0,0.12), rgba(255,255,0,0.1), rgba(0,128,0,0.1), rgba(0,0,255,0.1), rgba(75,0,130,0.08))',
    zIndex: 4, pointerEvents: 'none', opacity: 0.7,
  }} />
));
RainbowEffect.displayName = 'RainbowEffect';

/** 流星划落 */
const MeteorEffect = React.memo(() => {
  const [meteors, setMeteors] = useState<{ id: number; left: string; top: string; delay: string }[]>([]);
  useEffect(() => {
    const spawn = () => {
      const id = Date.now();
      setMeteors((prev) => [...prev.slice(-3), {
        id,
        left: `${20 + Math.random() * 60}%`,
        top: `${5 + Math.random() * 25}%`,
        delay: '0s',
      }]);
      setTimeout(() => setMeteors((prev) => prev.filter((m) => m.id !== id)), 1500);
    };
    const interval = setInterval(spawn, 4000 + Math.random() * 6000);
    spawn(); // initial
    return () => clearInterval(interval);
  }, []);
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 26, pointerEvents: 'none', overflow: 'hidden' }}>
      {meteors.map((m) => (
        <div key={m.id} className="meteor-streak" style={{
          position: 'absolute', left: m.left, top: m.top,
          width: '2px', height: '40px',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.9), transparent)',
          transform: 'rotate(-35deg)', borderRadius: '1px',
        }} />
      ))}
    </div>
  );
});
MeteorEffect.displayName = 'MeteorEffect';

/** 太阳光晕 */
const SunEffect = React.memo(() => (
  <div className="sun-glow" style={{ position: 'absolute', top: 16, right: 32, zIndex: 3, pointerEvents: 'none' }}>
    <span style={{ fontSize: '2.8rem', display: 'block' }}>☀️</span>
    <div className="sun-rays" />
  </div>
));
SunEffect.displayName = 'SunEffect';

/* ------------------------------------------------------------------ */
/*  MiniMap                                                            */
/* ------------------------------------------------------------------ */
interface MiniMapProps {
  offset: { x: number; y: number };
  scale: number;
  viewportW: number;
  viewportH: number;
  plots: { unlocked: boolean; plant: unknown }[];
}

const MiniMap = React.memo(({ offset, scale, viewportW, viewportH, plots }: MiniMapProps) => {
  const MINI = 110;
  const ratio = MINI / GARDEN_GRID_W;
  const vpW = viewportW / scale * ratio;
  const vpH = viewportH / scale * ratio;
  const vpX = -offset.x / scale * ratio;
  const vpY = -offset.y / scale * ratio;

  return (
    <div className="mini-map" style={{ width: MINI, height: MINI }}>
      {/* plots */}
      {plots.map((plot, i) => {
        const pos = plotPosition(i);
        const s = PLOT_SIZE * ratio;
        const g = PLOT_GAP * ratio;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: pos.x * ratio,
              top: pos.y * ratio,
              width: s,
              height: s,
              background: !plot.unlocked ? '#8b9e7a55' : plot.plant ? '#7ba88888' : '#c4a66888',
              borderRadius: 2,
            }}
          />
        );
      })}
      {/* viewport rect */}
      <div
        className="mini-map-viewport"
        style={{
          left: Math.max(0, vpX),
          top: Math.max(0, vpY),
          width: Math.min(vpW, MINI),
          height: Math.min(vpH, MINI),
        }}
      />
    </div>
  );
});
MiniMap.displayName = 'MiniMap';

/* ------------------------------------------------------------------ */
/*  Main GardenScene Component                                         */
/* ------------------------------------------------------------------ */
const GardenScene = React.memo(({ onPlotClick, onItemDrop, itemDragActive, placingSculpture, movingSculpture }: GardenSceneProps) => {
  const plots = useGardenStore((s) => s.plots);
  const starterLit = useGardenStore((s) => s.starterLit);
  const phase = useInteractionStore((s) => s.phase);
  const hoveredPlotId = useInteractionStore((s) => s.hoveredPlotId);
  const setHoveredPlot = useInteractionStore((s) => s.setHoveredPlot);

  /* ─ Pan / Zoom state ── */
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; startOffX: number; startOffY: number; moved: boolean } | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [vpSize, setVpSize] = useState({ w: 800, h: 500 });

  /* recently-unlocked fog animation */
  const [fogClearedId, setFogClearedId] = useState<number | null>(null);

  /* ── M4: pasture as slot-style sub-scene (collapsed capsule → fullscreen) ── */
  const [pastureOpen, setPastureOpen] = useState(false);

  useEffect(() => {
    if (!pastureOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPastureOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pastureOpen]);

  /* measure viewport */
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      setVpSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ── Dynamic canvas size: fill the viewport ── */
  const canvasW = Math.max(vpSize.w, GARDEN_GRID_W + 100);
  const canvasH = Math.max(vpSize.h, GARDEN_GRID_H + 100);

  /* ── Weather (from store) ── */
  const weather = useWeatherStore((s) => s.current);
  const special = useWeatherStore((s) => s.special);
  const isNight = useWeatherStore((s) => s.isNight);
  const dayNightEnabled = useSettingsStore((s) => s.dayNightEnabled);
  const weatherParticlesEnabled = useSettingsStore((s) => s.weatherParticlesEnabled);

  // 昼夜：按真实时间 + 设置开关
  const showNight = dayNightEnabled && isNight;
  // 天气天空 class
  const skyClass = `scene-sky-${weather}`;
  const nightClass = showNight ? 'scene-night' : '';

  /* ── Zoom handler (native listener to allow preventDefault on passive wheel) ── */
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const delta = e.deltaY > 0 ? -0.08 : 0.08;

      setScale((prevScale) => {
        const newScale = Math.min(1.5, Math.max(0.8, prevScale + delta));
        const ratio = newScale / prevScale;
        setOffset((prevOff) => ({
          x: mouseX - (mouseX - prevOff.x) * ratio,
          y: mouseY - (mouseY - prevOff.y) * ratio,
        }));
        return newScale;
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  /* ── Drag handlers ── */
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return;
    dragRef.current = {
      startX: e.clientX, startY: e.clientY,
      startOffX: offset.x, startOffY: offset.y,
      moved: false,
    };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }, [offset]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 5) {
      if (!drag.moved) {
        drag.moved = true;
        setIsDragging(true);
      }
    }
    if (drag.moved) {
      setOffset({ x: drag.startOffX + dx, y: drag.startOffY + dy });
    }
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setIsDragging(false);
    if (drag && !drag.moved) {
      /* It was a click, not a drag — check if it hit a plot */
      const target = e.target as HTMLElement;
      const plotEl = target.closest('[data-plot-id]') as HTMLElement | null;
      if (plotEl) {
        const plotId = Number(plotEl.dataset.plotId);
        if (!isNaN(plotId)) onPlotClick?.(plotId);
      }
    }
  }, [onPlotClick]);

  /* ── Clamp offset so we don't see blank space ── */
  const clampedOffset = React.useMemo(() => {
    const maxX = 0;
    const maxY = 0;
    const minX = Math.min(0, vpSize.w - canvasW * scale);
    const minY = Math.min(0, vpSize.h - canvasH * scale);
    return {
      x: Math.min(maxX, Math.max(minX, offset.x)),
      y: Math.min(maxY, Math.max(minY, offset.y)),
    };
  }, [offset, scale, vpSize, canvasW, canvasH]);

  /* ── Plot hover tracking ── */
  const handlePlotEnter = useCallback((plotId: number) => {
    if (phase === 'seedSelected' || phase === 'plotHovered' || placingSculpture || movingSculpture) {
      setHoveredPlot(plotId);
    }
  }, [phase, setHoveredPlot, placingSculpture, movingSculpture]);

  const handlePlotLeave = useCallback(() => {
    if (phase === 'plotHovered' || placingSculpture || movingSculpture) setHoveredPlot(null);
  }, [phase, setHoveredPlot, placingSculpture, movingSculpture]);

  /* ── Compute ghost preview cells when placing/moving ── */
  const previewData = React.useMemo(() => {
    const sculpture = placingSculpture ?? movingSculpture;
    if (!sculpture || hoveredPlotId == null) return null;

    const col = hoveredPlotId % GRID_COLS;
    const row = Math.floor(hoveredPlotId / GRID_COLS);
    const cells: number[] = [];
    for (let dr = 0; dr < sculpture.gridH; dr++) {
      for (let dc = 0; dc < sculpture.gridW; dc++) {
        // 列越出右边缘时用 -1 标记，使下方 valid 判定为 false
        if (col + dc >= GRID_COLS) {
          cells.push(-1);
        } else {
          cells.push((row + dr) * GRID_COLS + (col + dc));
        }
      }
    }

    // Check validity: all cells within bounds, unlocked, and empty (or part of the moved sculpture's current cells)
    const movingFromIds = movingSculpture
      ? Array.from({ length: movingSculpture.gridH }, (_, dr) =>
          Array.from({ length: movingSculpture.gridW }, (_, dc) => {
            const r = Math.floor(movingSculpture.fromPlotId / GRID_COLS);
            const c = movingSculpture.fromPlotId % GRID_COLS;
            return (r + dr) * GRID_COLS + (c + dc);
          })
        ).flat()
      : [];

    const valid = cells.every((cellIdx) => {
      if (cellIdx < 0 || cellIdx >= 36) return false;
      const p = plots[cellIdx];
      if (!p || !p.unlocked) return false;
      // Empty if no plant, no building, and either no decoration or it's the cell this sculpture currently occupies
      if (p.plant || p.building) return false;
      if (p.decoration) {
        // Allow if it's occupied-by the sculpture being moved (same main plot)
        if (movingSculpture && p.decoration.sculptureId === movingSculpture.id) return true;
        // Otherwise blocked
        return false;
      }
      return true;
    });

    return { cells, valid };
  }, [hoveredPlotId, placingSculpture, movingSculpture, plots]);

  return (
    <div className={`garden-scene-v6 ${skyClass} ${nightClass}`}>
      {/* ── Sky decorations (outside canvas transform) ── */}

      {/* 昼夜层 */}
      {showNight && weatherParticlesEnabled && (
        <>
          <StarsEffect />
          <MoonEffect />
        </>
      )}
      {!showNight && weather === 'sunny' && <SunEffect />}

      {/* 云层 — 按天气调整 */}
      {weather === 'overcast' || weather === 'thunderstorm' ? (
        <>
          <Cloud top="8px" left="2%" size="3.5rem" delay="0s" duration="28s" dark />
          <Cloud top="18px" left="25%" size="3rem" delay="5s" duration="32s" dark />
          <Cloud top="5px" left="50%" size="3.2rem" delay="10s" duration="26s" dark />
          <Cloud top="22px" left="72%" size="2.8rem" delay="3s" duration="30s" dark />
        </>
      ) : weather === 'cloudy' || weather === 'light-rain' || weather === 'heavy-rain' ? (
        <>
          <Cloud top="14px" left="5%" size="2.8rem" delay="0s" duration="25s" />
          <Cloud top="28px" left="35%" size="2.4rem" delay="8s" duration="30s" />
          <Cloud top="10px" left="65%" size="2rem" delay="14s" duration="22s" />
        </>
      ) : (
        <>
          <Cloud top="18px" left="5%" size="2.8rem" delay="0s" duration="25s" />
          <Cloud top="35px" left="45%" size="2.2rem" delay="8s" duration="30s" />
          <Cloud top="12px" left="75%" size="2rem" delay="15s" duration="22s" />
        </>
      )}

      {/* 降水层 */}
      {weatherParticlesEnabled && (
        <>
          {(weather === 'light-rain') && <RainEffect intensity={0.6} />}
          {(weather === 'heavy-rain') && <RainEffect intensity={1.4} />}
          {weather === 'thunderstorm' && <><RainEffect intensity={1.6} /><ThunderEffect /></>}
          {weather === 'snow' && <SnowEffect />}
          {weather === 'fog' && <FogEffect />}
        </>
      )}

      {/* 特殊天气 */}
      {weatherParticlesEnabled && special === 'rainbow' && <RainbowEffect />}
      {weatherParticlesEnabled && special === 'meteor-shower' && showNight && <MeteorEffect />}

      {/* ── Map viewport (pannable/zoomable) ── */}
      <div
        ref={viewportRef}
        className="map-viewport"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
      >
        <div
          className="map-canvas"
          style={{
            width: canvasW,
            height: canvasH,
            transform: `translate(${clampedOffset.x}px, ${clampedOffset.y}px) scale(${scale})`,
            transformOrigin: '0 0',
          }}
        >
          {/* Grass background */}
          <div className="map-grass-bg" />

          {/* Edge decorations */}
          {EDGE_DECORATIONS.map((d, i) => (
            <span key={i} className="map-edge-decor" style={{ left: d.x, top: d.y, fontSize: '1.6rem' }}>
              {d.emoji}
            </span>
          ))}

          {/* Plots */}
          {plots.map((plot, index) => {
            const justGrew = !!plot.lastGrewAt && Date.now() - plot.lastGrewAt < 3000;
            return (
              <div
                key={plot.id}
                data-plot-id={plot.id}
                onMouseEnter={() => handlePlotEnter(plot.id)}
                onMouseLeave={handlePlotLeave}
              >
                <PlotCell
                  plotId={plot.id}
                  index={index}
                  unlocked={plot.unlocked}
                  plant={
                    plot.plant
                      ? { type: plot.plant.type, stage: plot.plant.stage, growth: plot.plant.growth, maxGrowth: plot.plant.maxGrowth }
                      : null
                  }
                  building={plot.building ? { type: plot.building.type } : null}
                  decoration={plot.decoration ?? null}
                  onRemoveDeco={(pid) => useGardenStore.getState().removeDecoration(pid)}
                  onClick={onPlotClick}
                  isPlantable={(phase === 'seedSelected' || phase === 'plotHovered') && plot.unlocked && !plot.plant && !plot.building && !plot.decoration}
                  isHovered={hoveredPlotId === plot.id}
                  fogCleared={fogClearedId === plot.id}
                  isItemTarget={itemDragActive && !!plot.plant && plot.plant.stage !== 'bloomed'}
                  onItemDrop={onItemDrop}
                  lastGrewAt={plot.lastGrewAt}
                  justGrew={justGrew}
                  isStarter={plot.id < 9}
                  isStarterLit={plot.id < starterLit}
                  placingSculpture={placingSculpture ?? undefined}
                  movingSculpture={movingSculpture ?? undefined}
                  previewCells={previewData?.cells}
                  previewValid={previewData?.valid}
                  hoveredPlotId={hoveredPlotId}
                />
              </div>
            );
          })}

          {/* ── Gardener character (inside canvas for correct coordinate mapping) ── */}
          <Gardener canvasW={GARDEN_GRID_W} canvasH={GARDEN_GRID_H} mapScale={scale} plotSize={PLOT_SIZE} />
        </div>

        {/* ── MiniMap ── */}
        <MiniMap
          offset={clampedOffset}
          scale={scale}
          viewportW={vpSize.w}
          viewportH={vpSize.h}
          plots={plots}
        />

        {/* ── Zoom controls ── */}
        <div className="map-zoom-controls">
          <button className="map-zoom-btn" onClick={() => setScale((s) => Math.min(1.5, s + 0.15))}>+</button>
          <button className="map-zoom-btn" onClick={() => setScale((s) => Math.max(0.8, s - 0.15))}>−</button>
          <button className="map-zoom-btn" onClick={() => { setScale(1); setOffset({ x: 0, y: 0 }); }}>⌂</button>
        </div>

        {/* ── M4: Pasture capsule entry (collapsed — never occludes any grid cell) ── */}
        <button
          className="pasture-capsule animate-fadeInUp"
          onClick={() => setPastureOpen(true)}
          title="进入牧场"
        >
          <span className="pasture-capsule-icon">🐄</span>
          <span className="pasture-capsule-label">牧场</span>
        </button>
      </div>

      {/* ── M4: Pasture fullscreen sub-scene (Portal 到 body，避免被父级 transform 层叠上下文锁死) ── */}
      {pastureOpen && createPortal(
        <div className="pasture-scene-overlay" role="dialog" aria-label="牧场">
          <div className="pasture-scene-backdrop" onClick={() => setPastureOpen(false)} />
          <div className="pasture-scene-panel">
            <div className="pasture-scene-header">
              <span style={{ fontSize: '1.05rem', fontWeight: 700 }}>🐄 时光牧场</span>
              <button className="btn btn-sm btn-outline" onClick={() => setPastureOpen(false)}>
                ← 返回花园
              </button>
            </div>
            <div className="pasture-scene-body">
              <Pasture />
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
});
GardenScene.displayName = 'GardenScene';

export default GardenScene;
export { GARDEN_GRID_W, GARDEN_GRID_H, PLOT_SIZE };
