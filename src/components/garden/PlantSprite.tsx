/**
 * PlantSprite — 全阶段贴图 + emoji 兜底渲染植物
 *
 * 每个阶段（seed/sprout/growing/bloomed）使用审核通过的贴图，
 * 图片加载失败自动降级到 emoji。
 * - 随风摇摆（CSS animation，错峰 by plotId）
 * - 向日葵三表情轮播（纯 CSS keyframes，仅 bloomed sunflower）
 * - React.memo + useMemo，无 JS 定时器
 */
import React, { useMemo, useState, useCallback } from 'react';
import type { PlantType, GrowthStage } from '@/stores/garden';

/* ── Texture paths by type + stage ── */
// 使用 BASE_URL 构建路径，兼容 web 与 Electron file:// 场景
const BASE = import.meta.env.BASE_URL;
const CROPS = `${BASE}assets/crops/`;

const PLANT_IMAGES: Record<PlantType, Partial<Record<GrowthStage, string>>> = {
  sunflower: {
    seed: `${CROPS}crop-sunflower-seed.png`,
    sprout: `${CROPS}crop-sunflower-sprout.png`,
    growing: `${CROPS}crop-sunflower-growing.png`,
    bloomed: `${CROPS}crop-sunflower.png`,
  },
  flower: {
    seed: `${CROPS}crop-flower-seed.png`,
    sprout: `${CROPS}crop-flower-sprout.png`,
    growing: `${CROPS}crop-flower-growing.png`,
    bloomed: `${CROPS}crop-flower.png`,
  },
  rose: {
    seed: `${CROPS}crop-rose-seed.png`,
    sprout: `${CROPS}crop-rose-sprout.png`,
    growing: `${CROPS}crop-rose-growing.png`,
    bloomed: `${CROPS}crop-rose.png`,
  },
  tulip: {
    seed: `${CROPS}crop-tulip-seed.png`,
    sprout: `${CROPS}crop-tulip-sprout.png`,
    growing: `${CROPS}crop-tulip-growing.png`,
    bloomed: `${CROPS}crop-tulip.png`,
  },
  tree: {
    seed: `${CROPS}crop-tree-seed.png`,
    sprout: `${CROPS}crop-tree-sprout.png`,
    growing: `${CROPS}crop-tree-growing.png`,
    bloomed: `${CROPS}crop-tree.png`,
  },
  cactus: {
    seed: `${CROPS}crop-cactus-seed.png`,
    sprout: `${CROPS}crop-cactus-sprout.png`,
    growing: `${CROPS}crop-cactus-growing.png`,
    bloomed: `${CROPS}crop-cactus.png`,
  },
  cherry: {
    seed: `${CROPS}crop-cherry-seed.png`,
    sprout: `${CROPS}crop-cherry-sprout.png`,
    growing: `${CROPS}crop-cherry-growing.png`,
    bloomed: `${CROPS}crop-cherry.png`,
  },
};

/* ── Emoji fallback mapping ── */
const STAGE_EMOJI: Record<PlantType, Record<GrowthStage, string>> = {
  flower:     { seed: '🌱', sprout: '🌿', growing: '🌸', bloomed: '🌸', withered: '🥀' },
  sunflower:  { seed: '🌱', sprout: '🌿', growing: '🌻', bloomed: '🌻', withered: '🥀' },
  tree:       { seed: '🌱', sprout: '🌿', growing: '🌳', bloomed: '🌳', withered: '🥀' },
  rose:       { seed: '🌱', sprout: '🌿', growing: '🌹', bloomed: '🌹', withered: '🥀' },
  tulip:      { seed: '🌱', sprout: '🌿', growing: '🌷', bloomed: '🌷', withered: '🥀' },
  cactus:     { seed: '🌱', sprout: '🌿', growing: '🌵', bloomed: '🌵', withered: '🥀' },
  cherry:     { seed: '🌱', sprout: '🌿', growing: '🌸', bloomed: '🌸', withered: '🥀' },
};

/* ── Sunflower face emojis ── */
const SUNFLOWER_FACES = ['😊', '😆', '😄'];

/* ── Component ── */
interface PlantSpriteProps {
  plantType: PlantType;
  stage: GrowthStage;
  plotId: number;
}

const PlantSprite = React.memo(({ plantType, stage, plotId }: PlantSpriteProps) => {
  const emoji = STAGE_EMOJI[plantType]?.[stage] ?? '🌱';
  const isSeed = stage === 'seed';
  const isGrowing = stage === 'growing';
  const isBloomed = stage === 'bloomed';
  const isWithered = stage === 'withered';
  const isSunflowerBloomed = plantType === 'sunflower' && isBloomed;

  // Track image load failure per stage
  const [imgFailed, setImgFailed] = useState(false);
  const handleImgError = useCallback(() => setImgFailed(true), []);

  // Reset imgFailed when plant type or stage changes
  const prevKeyRef = React.useRef(`${plantType}-${stage}`);
  const currentKey = `${plantType}-${stage}`;
  if (prevKeyRef.current !== currentKey) {
    prevKeyRef.current = currentKey;
    setImgFailed(false);
  }

  // Stable animation params derived from plotId
  const animParams = useMemo(() => {
    const swayDelay = (plotId * 0.37) % 5;
    const swayDuration = 3 + (plotId % 3) * 0.8;
    const faceDelay = (plotId * 1.3) % 9;
    return { swayDelay, swayDuration, faceDelay };
  }, [plotId]);

  // Image path for current stage
  const imgSrc = PLANT_IMAGES[plantType]?.[stage];
  const showImage = imgSrc && !imgFailed && !isWithered;

  // Growing: slightly smaller + semi-transparent (not yet fully grown)
  const growingStyle: React.CSSProperties = isGrowing
    ? { transform: 'scale(0.82)', opacity: 0.7 }
    : {};

  // Withered: desaturated + faded
  const witheredFilter = isWithered
    ? 'drop-shadow(0 2px 3px rgba(0,0,0,0.12)) saturate(0.3) brightness(0.85)'
    : 'drop-shadow(0 2px 4px rgba(0,0,0,0.15))';

  return (
    <div
      className={`plant-sprite-wrapper ${isBloomed ? 'plant-sprite-bloomed' : ''} ${isSeed ? 'plant-sprite-seed' : ''} ${isGrowing ? 'plant-sprite-growing' : ''}`}
      style={{
        width: '85%',
        height: '85%',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transformOrigin: '50% 100%',
        animation: isSeed
          ? `sprout 0.6s cubic-bezier(0.34,1.56,0.64,1) both, plantSwaySeed ${animParams.swayDuration}s ease-in-out ${animParams.swayDelay}s infinite alternate`
          : isGrowing
            ? `plantSwayGrowing ${animParams.swayDuration}s ease-in-out ${animParams.swayDelay}s infinite alternate`
            : `plantSway ${animParams.swayDuration}s ease-in-out ${animParams.swayDelay}s infinite alternate`,
        zIndex: 2,
      }}
    >
      {/* Texture image with emoji fallback */}
      {showImage ? (
        <img
          src={imgSrc}
          alt={`${plantType}-${stage}`}
          onError={handleImgError}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            filter: witheredFilter,
            pointerEvents: 'none',
            animation: 'none',
            ...growingStyle,
          }}
        />
      ) : (
        /* Emoji fallback */
        <span
          className={isSeed ? 'plant-sprite-seed' : ''}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            filter: isWithered
              ? 'drop-shadow(0 2px 3px rgba(0,0,0,0.12)) saturate(0.4)'
              : 'drop-shadow(0 2px 3px rgba(0,0,0,0.12))',
            fontSize: isSeed ? '1.4rem' : isGrowing ? '2rem' : isWithered ? '2rem' : '1.6rem',
            opacity: isGrowing ? 0.55 : isWithered ? 0.6 : 1,
            transform: isGrowing ? 'scale(0.75)' : 'none',
            animation: isSeed ? 'sprout 0.6s cubic-bezier(0.34,1.56,0.64,1) both' : 'none',
          }}
        >
          {emoji}
        </span>
      )}

      {/* Sunflower face overlay (only when bloomed image loaded) */}
      {isSunflowerBloomed && !imgFailed && (
        <div
          className="sunflower-face-layer"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            fontSize: '1.1rem',
          }}
        >
          {SUNFLOWER_FACES.map((face, i) => (
            <span
              key={i}
              className={`sunflower-face sunflower-face-${i}`}
              style={{
                position: 'absolute',
                animation: 'sunflowerFaceCycle 9s steps(1) infinite',
                animationDelay: `${animParams.faceDelay + i * 3}s`,
                opacity: 0,
              }}
            >
              {face}
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

PlantSprite.displayName = 'PlantSprite';

export default PlantSprite;
