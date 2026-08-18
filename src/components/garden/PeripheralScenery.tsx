/**
 * PeripheralScenery — 外围场景组件（部落冲突风格）
 *
 * 在花园地图周围添加：
 * - 树木（不同大小/类型）
 * - 花草
 * - 小桥流水
 * - 景深效果（远处模糊）
 * - 偶尔出现的居民（1-4个）
 * - 四季变化
 * - 天气效果
 */
import React, { useState, useEffect, useMemo } from 'react';

/* ------------------------------------------------------------------ */
/*  类型                                                                */
/* ------------------------------------------------------------------ */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type WeatherType = 'sunny' | 'cloudy' | 'overcast' | 'light-rain' | 'heavy-rain' | 'thunderstorm' | 'snow' | 'fog';

interface PeripheralSceneryProps {
  season: Season;
  weather: WeatherType;
  isNight: boolean;
}

/* ------------------------------------------------------------------ */
/*  常量                                                                */
/* ------------------------------------------------------------------ */
const TREES = [
  { emoji: '', x: -5, y: 10, size: 2.5, z: 1 },
  { emoji: '🌳', x: -8, y: 30, size: 3, z: 2 },
  { emoji: '', x: -6, y: 50, size: 2.2, z: 1 },
  { emoji: '', x: -10, y: 70, size: 2.8, z: 3 },
  { emoji: '', x: -7, y: 85, size: 2.5, z: 1 },
  { emoji: '🌳', x: 105, y: 15, size: 3, z: 2 },
  { emoji: '🌲', x: 108, y: 35, size: 2.2, z: 1 },
  { emoji: '🌸', x: 106, y: 55, size: 2.8, z: 3 },
  { emoji: '🌲', x: 110, y: 75, size: 2.5, z: 1 },
  { emoji: '🌳', x: 107, y: 90, size: 3, z: 2 },
  // 远处（更小，更模糊）
  { emoji: '🌲', x: -12, y: 20, size: 1.5, z: 0, blur: true },
  { emoji: '🌲', x: -15, y: 60, size: 1.8, z: 0, blur: true },
  { emoji: '🌳', x: 115, y: 40, size: 1.5, z: 0, blur: true },
  { emoji: '🌲', x: 118, y: 80, size: 1.8, z: 0, blur: true },
];

const FLOWERS = [
  { emoji: '🌷', x: -3, y: 20, size: 1.2 },
  { emoji: '🌻', x: -4, y: 40, size: 1 },
  { emoji: '🌺', x: -2, y: 60, size: 1.1 },
  { emoji: '🌼', x: -5, y: 80, size: 1 },
  { emoji: '🌷', x: 103, y: 25, size: 1.2 },
  { emoji: '🌻', x: 104, y: 45, size: 1 },
  { emoji: '🌺', x: 102, y: 65, size: 1.1 },
  { emoji: '', x: 105, y: 85, size: 1 },
];

const SEASON_TREE_EMOJI: Record<Season, Record<string, string>> = {
  spring: { '🌲': '🌲', '🌳': '🌸', '🌸': '🌸' },
  summer: { '🌲': '🌲', '🌳': '🌳', '🌸': '🌺' },
  autumn: { '🌲': '', '🌳': '🍂', '🌸': '🍁' },
  winter: { '🌲': '', '🌳': '', '🌸': '❄️' },
};

/* ------------------------------------------------------------------ */
/*  居民（偶尔出现）                                                    */
/* ------------------------------------------------------------------ */
interface Resident {
  id: number;
  emoji: string;
  x: number;
  y: number;
  direction: 1 | -1;
  speed: number;
}

function createResident(id: number): Resident {
  const side = Math.random() > 0.5;
  return {
    id,
    emoji: ['🧑‍', '👧', '👦', '🧓'][Math.floor(Math.random() * 4)],
    x: side ? -15 : 115,
    y: randomBetween(20, 80),
    direction: side ? 1 : -1,
    speed: randomBetween(0.02, 0.05),
  };
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/* ------------------------------------------------------------------ */
/*  组件                                                                */
/* ------------------------------------------------------------------ */
const PeripheralScenery: React.FC<PeripheralSceneryProps> = ({ season, weather, isNight }) => {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [rainDrops, setRainDrops] = useState<{ id: number; x: number; y: number; delay: number }[]>([]);

  // 初始化雨滴
  useEffect(() => {
    if (weather === 'light-rain') {
      const drops = Array.from({ length: 50 }, (_, i) => ({
        id: i,
        x: randomBetween(0, 100),
        y: randomBetween(-10, 0),
        delay: Math.random() * 2,
      }));
      setRainDrops(drops);
    } else {
      setRainDrops([]);
    }
  }, [weather]);

  // 居民随机出现/消失
  useEffect(() => {
    const interval = setInterval(() => {
      setResidents((prev) => {
        // 随机移除
        if (prev.length > 0 && Math.random() < 0.3) {
          return prev.slice(1);
        }
        // 随机添加（最多3个）
        if (prev.length < 3 && Math.random() < 0.2) {
          return [...prev, createResident(Date.now())];
        }
        return prev;
      });
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  // 居民移动
  useEffect(() => {
    const interval = setInterval(() => {
      setResidents((prev) =>
        prev
          .map((r) => ({
            ...r,
            x: r.x + r.direction * r.speed * 10,
          }))
          .filter((r) => r.x > -20 && r.x < 120)
      );
    }, 100);

    return () => clearInterval(interval);
  }, []);

  const seasonTrees = useMemo(() => {
    return TREES.map((t) => ({
      ...t,
      emoji: SEASON_TREE_EMOJI[season][t.emoji] || t.emoji,
    }));
  }, [season]);

  return (
    <div className="peripheral-scenery" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {/* 远处景深层（模糊） */}
      <div className="scenery-layer scenery-layer--far" style={{ position: 'absolute', inset: '-20%', filter: 'blur(2px)', opacity: 0.6 }}>
        {seasonTrees.filter((t) => t.blur).map((t, i) => (
          <span
            key={`far-${i}`}
            style={{
              position: 'absolute',
              left: `${t.x}%`,
              top: `${t.y}%`,
              fontSize: `${t.size}rem`,
              transform: `scaleX(${t.x < 50 ? 1 : -1})`,
            }}
          >
            {t.emoji}
          </span>
        ))}
      </div>

      {/* 近处树木层 */}
      <div className="scenery-layer scenery-layer--near">
        {seasonTrees.filter((t) => !t.blur).map((t, i) => (
          <span
            key={`near-${i}`}
            style={{
              position: 'absolute',
              left: `${t.x}%`,
              top: `${t.y}%`,
              fontSize: `${t.size}rem`,
              transform: `scaleX(${t.x < 50 ? 1 : -1})`,
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))',
              zIndex: t.z,
            }}
          >
            {t.emoji}
          </span>
        ))}
      </div>

      {/* 花草层 */}
      <div className="scenery-layer scenery-layer--flowers">
        {FLOWERS.map((f, i) => (
          <span
            key={`flower-${i}`}
            className="peripheral-flower"
            style={{
              position: 'absolute',
              left: `${f.x}%`,
              top: `${f.y}%`,
              fontSize: `${f.size}rem`,
              animationDelay: `${Math.random() * 3}s`,
            }}
          >
            {season === 'winter' ? '❄️' : f.emoji}
          </span>
        ))}
      </div>

      {/* 小桥流水（底部） */}
      <div className="scenery-bridge" style={{
        position: 'absolute',
        bottom: '-5%',
        left: '30%',
        right: '30%',
        height: '15%',
        background: 'linear-gradient(180deg, transparent 0%, rgba(100, 180, 220, 0.3) 50%, rgba(80, 160, 200, 0.4) 100%)',
        borderRadius: '50% 50% 0 0',
        filter: 'blur(1px)',
      }}>
        <div style={{
          position: 'absolute',
          top: '20%',
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: '2rem',
          opacity: 0.7,
        }}>
          🌉
        </div>
      </div>

      {/* 居民 */}
      {residents.map((r) => (
        <div
          key={r.id}
          className="peripheral-resident"
          style={{
            position: 'absolute',
            left: `${r.x}%`,
            top: `${r.y}%`,
            fontSize: '1.5rem',
            transform: `scaleX(${r.direction})`,
            transition: 'left 0.1s linear',
            filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.2))',
          }}
        >
          {r.emoji}
        </div>
      ))}

      {/* 天气效果：雨 */}
      {weather === 'light-rain' && (
        <div className="weather-rain" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {rainDrops.map((drop) => (
            <div
              key={drop.id}
              className="rain-drop"
              style={{
                position: 'absolute',
                left: `${drop.x}%`,
                top: `${drop.y}%`,
                width: '2px',
                height: '15px',
                background: 'linear-gradient(180deg, transparent, rgba(150, 200, 255, 0.6))',
                animation: `rainFall 0.8s linear ${drop.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* 天气效果：云 */}
      {(weather === 'cloudy' || weather === 'overcast') && (
        <div className="weather-clouds" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="cloud"
              style={{
                position: 'absolute',
                top: `${10 + i * 15}%`,
                left: `${-20 + i * 30}%`,
                fontSize: '4rem',
                opacity: weather === 'overcast' ? 0.8 : 0.5,
                animation: `cloudDrift ${20 + i * 5}s linear infinite`,
              }}
            >
              ☁️
            </div>
          ))}
        </div>
      )}

      {/* 夜间遮罩 */}
      {isNight && (
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(20, 30, 60, 0.3)',
          pointerEvents: 'none',
        }} />
      )}
    </div>
  );
};

export default PeripheralScenery;
