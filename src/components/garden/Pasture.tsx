/**
 * Pasture — 牧场组件 v3
 *
 * 功能：
 * - 持久化存档（打开加载/关闭保存/beforeunload 兜底）
 * - 干草堆修复（拖出=1堆，仓库-1）
 * - 干草堆消耗（判定范围+倒计时+速度加速）
 * - 牛羊生长（吃草计数+3阶段形态）
 * - 交配与产仔系统
 */
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { usePastureStore, type PastureAnimal, type PastureHayBale, type GrowthStage, type AnimalState } from '@/stores/pasture';

/* ------------------------------------------------------------------ */
/*  常量                                                                */
/* ------------------------------------------------------------------ */
const ANIMAL_COUNT = 6;
const HAY_BALE_MAX = 10;
const HAY_BALE_REFILL_INTERVAL = 5 * 60 * 1000; // 5分钟补充仓库
const HAY_BALE_EAT_TIME = 5 * 60 * 1000; // 1头牛羊吃1堆=5分钟
const HAY_BALE_ACCEL_PER_ANIMAL = 0.2; // 每多1头加速20%
const ATTRACT_RADIUS = 50; // 判定范围（px）
const GROWTH_PER_HAY = 5; // 每吃5次成长1级
const MATURITY_HAY_COUNT = 10; // 吃10次性成熟
const MATING_WINDOW = 60 * 60 * 1000; // 性成熟后1小时内交配
const BIRTH_DURATION = 5 * 60 * 1000; // 产仔5分钟

const IMG_BASE = import.meta.env.BASE_URL + 'images/pasture/';

/* ------------------------------------------------------------------ */
/*  工具函数                                                            */
/* ------------------------------------------------------------------ */
function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function getGrowthStage(hayCount: number): GrowthStage {
  if (hayCount < 5) return 'baby';
  if (hayCount < 10) return 'teen';
  return 'adult';
}

function createAnimal(id: number, containerW: number, containerH: number): PastureAnimal {
  const isCow = Math.random() > 0.45;
  return {
    id,
    type: isCow ? 'cow' : 'sheep',
    sex: Math.random() > 0.5 ? 'male' : 'female',
    x: randomBetween(60, containerW - 60),
    y: randomBetween(60, containerH - 60),
    direction: Math.random() > 0.5 ? 1 : -1,
    state: 'idle',
    stateTimer: Math.floor(randomBetween(2, 5)),
    growthStage: 'adult',
    hayEatenCount: 0,
    mateId: null,
    birthProgress: 0,
    loveTimer: 0,
  };
}

/* ------------------------------------------------------------------ */
/*  贴图映射                                                            */
/* ------------------------------------------------------------------ */
function getAnimalImage(animal: PastureAnimal): string {
  const { type, state, growthStage } = animal;
  let suffix = state === 'eat' ? 'eat' : state === 'walk' ? 'walk' : 'idle';

  if (growthStage === 'baby') {
    if (type === 'cow') return `${IMG_BASE}cow-calf-${suffix}.png`;
    return `${IMG_BASE}sheep-lamb-${suffix}.png`;
  }

  return `${IMG_BASE}${type}-${suffix}.png`;
}

/* ------------------------------------------------------------------ */
/*  草地叶片组件                                                        */
/* ------------------------------------------------------------------ */
const GrassBlade = React.memo(({ x, y, height, delay, type }: {
  x: number; y: number; height: number; delay: number; type: 'grass' | 'flower' | 'clover';
}) => {
  if (type === 'flower') {
    return (
      <div className="pasture-flower-blade" style={{ left: x, top: y, animationDelay: `${delay}s` }}>
        <span className="flower-stem" style={{ height }} />
        <span className="flower-head"></span>
      </div>
    );
  }
  if (type === 'clover') {
    return (
      <div className="pasture-clover-blade" style={{ left: x, top: y, animationDelay: `${delay}s` }}>
        <span className="clover-stem" style={{ height: height * 0.7 }} />
        <span className="clover-head"></span>
      </div>
    );
  }
  return (
    <div className="pasture-grass-blade" style={{ left: x, top: y, height, animationDelay: `${delay}s` }} />
  );
});
GrassBlade.displayName = 'GrassBlade';

/* ------------------------------------------------------------------ */
/*  动物精灵组件                                                        */
/* ------------------------------------------------------------------ */
const AnimalSprite = React.memo(({ animal }: { animal: PastureAnimal }) => {
  const size = animal.growthStage === 'baby' ? 36 : animal.growthStage === 'teen' ? 48 : animal.type === 'cow' ? 64 : 52;
  const imgSrc = getAnimalImage(animal);

  return (
    <div
      className={`pasture-animal pasture-animal--${animal.state}`}
      style={{
        position: 'absolute',
        left: animal.x - size / 2,
        top: animal.y - size,
        width: size,
        height: size,
        transform: `scaleX(${animal.direction})`,
        zIndex: Math.floor(animal.y),
        transition: 'left 2.5s ease-in-out, top 2s ease-in-out',
        pointerEvents: 'none',
      }}
    >
      <img
        src={imgSrc}
        alt={`${animal.type === 'cow' ? '奶牛' : '绵羊'}-${animal.growthStage}`}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.15))',
        }}
        draggable={false}
      />
      <div className="animal-sex-marker" style={{ color: animal.sex === 'male' ? '#4a90d9' : '#e91e8c' }}>
        {animal.sex === 'male' ? '' : '♀'}
      </div>
      {animal.state === 'eat' && (
        <div className="animal-eating-effect"><span className="eating-grass">🌿</span></div>
      )}
      {animal.state === 'sleep' && (
        <div className="animal-sleeping-zzz"><span>z</span><span className="zzz-delay">z</span></div>
      )}
      {animal.state === 'mating' && (
        <div className="animal-mating-hearts">
          <span className="heart">❤️</span>
          <span className="heart heart-delay">❤️</span>
          <span className="heart heart-delay-2">❤️</span>
        </div>
      )}
      {animal.loveTimer && animal.loveTimer > 0 && animal.state !== 'mating' && (
        <div className="animal-love-bubbles">
          <span className="love-bubble">💕</span>
        </div>
      )}
      {animal.state === 'giving-birth' && (
        <div className="animal-birth-effect">
          <span className="birth-star">✨</span>
          <span className="birth-star birth-star-delay">✨</span>
        </div>
      )}
    </div>
  );
});
AnimalSprite.displayName = 'AnimalSprite';

/* ------------------------------------------------------------------ */
/*  干草堆组件                                                          */
/* ------------------------------------------------------------------ */
const HayBaleSprite = React.memo(({ bale, onDragStart }: {
  bale: PastureHayBale;
  onDragStart: (bale: PastureHayBale, e: React.MouseEvent) => void;
}) => {
  if (bale.isStorage) {
    return (
      <div
        className="hay-bale hay-bale-storage"
        style={{
          position: 'absolute',
          left: bale.x - 30,
          top: bale.y - 25,
          width: 60,
          height: 50,
          zIndex: Math.floor(bale.y),
          cursor: bale.size > 0 ? 'grab' : 'not-allowed',
          opacity: bale.size > 0 ? 1 : 0.5,
        }}
        onMouseDown={(e) => bale.size > 0 && onDragStart(bale, e)}
        title={`干草仓库 (${bale.size}/${HAY_BALE_MAX})`}
      >
        <img src={`${IMG_BASE}hay-bale.png`} alt="干草仓库" style={{ width: '100%', height: '100%', objectFit: 'contain' }} draggable={false} />
        <div className="hay-bale-count">{bale.size}</div>
      </div>
    );
  }

  return (
    <div
      className="hay-bale hay-bale-placed"
      style={{
        position: 'absolute',
        left: bale.x - 24,
        top: bale.y - 20,
        width: 48,
        height: 40,
        zIndex: Math.floor(bale.y),
        opacity: 0.9,
      }}
      title="干草堆"
    >
      <img src={`${IMG_BASE}hay-bale.png`} alt="干草堆" style={{ width: '100%', height: '100%', objectFit: 'contain' }} draggable={false} />
      {bale.countdownMs !== undefined && (
        <div className="hay-bale-progress">
          <div className="hay-bale-progress-fill" style={{ width: `${(bale.countdownMs / HAY_BALE_EAT_TIME) * 100}%` }} />
        </div>
      )}
    </div>
  );
});
HayBaleSprite.displayName = 'HayBaleSprite';

/* ------------------------------------------------------------------ */
/*  农民组件                                                            */
/* ------------------------------------------------------------------ */
const FarmerSprite = React.memo(({ x, y, working }: { x: number; y: number; working: boolean }) => (
  <div className={`pasture-farmer${working ? ' pasture-farmer--working' : ''}`} style={{
    position: 'absolute', left: x - 32, top: y - 64, width: 64, height: 64,
    zIndex: Math.floor(y) + 1, transition: 'left 3s ease-in-out, top 2.5s ease-in-out', pointerEvents: 'none',
  }}>
    <img src={`${IMG_BASE}farmer.png`} alt="农民" style={{ width: '100%', height: '100%', objectFit: 'contain', filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.15))' }} draggable={false} />
    {working && <div className="farmer-working-effect"><span></span></div>}
  </div>
));
FarmerSprite.displayName = 'FarmerSprite';

/* ------------------------------------------------------------------ */
/*  拖拽预览                                                            */
/* ------------------------------------------------------------------ */
const DraggingHayPreview = React.memo(({ x, y }: { x: number; y: number }) => (
  <div className="hay-bale-drag-preview" style={{
    position: 'fixed', left: x - 24, top: y - 20, width: 48, height: 40,
    zIndex: 9999, pointerEvents: 'none', opacity: 0.5,
  }}>
    <img src={`${IMG_BASE}hay-bale.png`} alt="干草" style={{ width: '100%', height: '100%', objectFit: 'contain' }} draggable={false} />
  </div>
));
DraggingHayPreview.displayName = 'DraggingHayPreview';

/* ------------------------------------------------------------------ */
/*  主牧场组件                                                          */
/* ------------------------------------------------------------------ */
const Pasture: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ w: 800, h: 500 });

  const store = usePastureStore();
  const [animals, setAnimals] = useState<PastureAnimal[]>([]);
  const [hayBales, setHayBales] = useState<PastureHayBale[]>([]);
  const [farmerPos, setFarmerPos] = useState({ x: 100, y: 100 });
  const [farmerWorking, setFarmerWorking] = useState(false);
  const [draggingHay, setDraggingHay] = useState<{ x: number; y: number } | null>(null);
  const [dragSourceBale, setDragSourceBale] = useState<PastureHayBale | null>(null);
  const [grass] = useState(() => {
    const blades: { id: number; x: number; y: number; height: number; delay: number; type: 'grass' | 'flower' | 'clover' }[] = [];
    const density = (800 * 500) / 800;
    for (let i = 0; i < density; i++) {
      const roll = Math.random();
      blades.push({
        id: i,
        x: randomBetween(20, 780),
        y: randomBetween(20, 480),
        height: randomBetween(12, 28),
        delay: Math.random() * 3,
        type: roll < 0.85 ? 'grass' : roll < 0.95 ? 'clover' : 'flower',
      });
    }
    return blades;
  });

  const tickRef = useRef<ReturnType<typeof setInterval>>();
  const farmerTickRef = useRef<ReturnType<typeof setInterval>>();
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>();

  /* ── 容器尺寸监听 ─ */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setContainerSize({ w: width, h: height });
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  /* ── 初始化（加载存档或创建新牧场） ─ */
  useEffect(() => {
    const { w, h } = containerSize;
    if (w < 100 || h < 100) return;

    const saved = store.load();
    if (saved && saved.animals.length > 0) {
      setAnimals(saved.animals);
      setHayBales(saved.hayBales);
      setFarmerPos({ x: saved.farmerX, y: saved.farmerY });
      setFarmerWorking(saved.farmerWorking);
    } else {
      const newAnimals = Array.from({ length: ANIMAL_COUNT }, (_, i) => createAnimal(i, w, h));
      setAnimals(newAnimals);
      setHayBales([{ id: 0, x: 80, y: 80, size: HAY_BALE_MAX, placedAt: Date.now(), isStorage: true }]);
    }
  }, [containerSize.w, containerSize.h]);

  /* ── 存档 ── */
  const savePasture = useCallback(() => {
    usePastureStore.setState({
      animals,
      hayBales,
      farmerX: farmerPos.x,
      farmerY: farmerPos.y,
      farmerWorking,
    });
    usePastureStore.getState().save();
  }, [animals, hayBales, farmerPos, farmerWorking]);

  useEffect(() => {
    saveTimerRef.current = setInterval(savePasture, 30000);
    return () => clearInterval(saveTimerRef.current);
  }, [savePasture]);

  useEffect(() => {
    const handler = () => savePasture();
    window.addEventListener('beforeunload', handler);
    window.addEventListener('pagehide', handler);
    return () => {
      window.removeEventListener('beforeunload', handler);
      window.removeEventListener('pagehide', handler);
    };
  }, [savePasture]);

  /* ── 动物 AI + 生长 + 交配 + 产仔 tick ── */
  useEffect(() => {
    tickRef.current = setInterval(() => {
      setAnimals((prev) => prev.map((a) => {
        const newTimer = a.stateTimer - 1;

        if (a.state === 'giving-birth') {
          const newProgress = (a.birthProgress || 0) + (100 / (BIRTH_DURATION / 1000));
          if (newProgress >= 100) {
            const babyId = Date.now();
            const baby: PastureAnimal = {
              id: babyId,
              type: a.type,
              sex: Math.random() > 0.5 ? 'male' : 'female',
              x: a.x + randomBetween(-30, 30),
              y: a.y + randomBetween(-30, 30),
              direction: Math.random() > 0.5 ? 1 : -1,
              state: 'idle',
              stateTimer: 3,
              growthStage: 'baby',
              hayEatenCount: 0,
            };
            setTimeout(() => {
              setAnimals((curr) => [...curr, baby]);
            }, 0);
            return { ...a, state: 'idle' as AnimalState, stateTimer: 5, birthProgress: 0, mateId: null };
          }
          return { ...a, birthProgress: newProgress };
        }

        if (a.state === 'mating') {
          if (newTimer <= 0) {
            if (a.sex === 'female') {
              return { ...a, state: 'giving-birth' as AnimalState, stateTimer: BIRTH_DURATION / 1000, birthProgress: 0, mateId: null };
            }
            return { ...a, state: 'idle' as AnimalState, stateTimer: 5, mateId: null };
          }
          return { ...a, stateTimer: newTimer };
        }

        if (a.mateId) {
          const mate = prev.find((m) => m.id === a.mateId);
          if (mate) {
            const dist = distance(a, mate);
            if (dist < 30) {
              return { ...a, state: 'mating' as AnimalState, stateTimer: 10 };
            }
            const dx = (mate.x - a.x) * 0.1;
            const dy = (mate.y - a.y) * 0.1;
            return { ...a, x: a.x + dx, y: a.y + dy, direction: dx > 0 ? 1 : -1, state: 'walk' as AnimalState, stateTimer: 1 };
          }
          return { ...a, mateId: null };
        }

        if (a.loveTimer && a.loveTimer > 0) {
          const newLoveTimer = a.loveTimer - 1000;
          if (newLoveTimer <= 0) {
            const potentialMate = prev.find((m) =>
              m.id !== a.id && m.type === a.type && m.sex !== a.sex &&
              m.growthStage === 'adult' && !m.mateId && !m.loveTimer
            );
            if (potentialMate) {
              return { ...a, loveTimer: 0, mateId: potentialMate.id, state: 'walk' as AnimalState };
            }
            return { ...a, loveTimer: randomBetween(30000, 60000) };
          }
          return { ...a, loveTimer: newLoveTimer };
        }

        if (a.state === 'full') {
          if (newTimer <= 0) {
            return { ...a, state: 'idle' as AnimalState, stateTimer: Math.floor(randomBetween(3, 6)) };
          }
          return { ...a, stateTimer: newTimer };
        }

        if (newTimer <= 0) {
          const roll = Math.random();
          let newState: AnimalState;
          if (roll < 0.3) newState = 'idle';
          else if (roll < 0.6) newState = 'walk';
          else if (roll < 0.85) newState = 'eat';
          else newState = 'sleep';

          const newDirection = newState === 'walk' ? (Math.random() > 0.5 ? 1 : -1) as 1 | -1 : a.direction;
          const targetX = newState === 'walk' ? Math.max(40, Math.min(containerSize.w - 40, a.x + newDirection * randomBetween(20, 60))) : a.x;
          const targetY = newState === 'walk' ? Math.max(40, Math.min(containerSize.h - 40, a.y + randomBetween(-30, 30))) : a.y;

          if (a.hayEatenCount >= MATURITY_HAY_COUNT && a.growthStage === 'adult' && !a.loveTimer && !a.mateId) {
            const newLoveTimer = randomBetween(10000, 60000);
            return { ...a, loveTimer: newLoveTimer, state: newState, stateTimer: Math.floor(randomBetween(3, 8)), direction: newDirection, x: targetX, y: targetY };
          }

          return { ...a, state: newState, stateTimer: Math.floor(randomBetween(3, 8)), direction: newDirection, x: targetX, y: targetY };
        }

        return { ...a, stateTimer: newTimer };
      }));
    }, 1000);

    return () => clearInterval(tickRef.current);
  }, [containerSize]);

  /* ── 干草堆消耗 tick ── */
  useEffect(() => {
    const consumeTick = setInterval(() => {
      setHayBales((prevBales) => {
        const placedBales = prevBales.filter((b) => !b.isStorage);
        const storageBale = prevBales.find((b) => b.isStorage);

        const updatedBales = placedBales.map((bale) => {
          const animalsEating = animals.filter((a) => distance(a, bale) < ATTRACT_RADIUS && a.state !== 'sleep');
          const n = animalsEating.length;

          if (n === 0) {
            return bale;
          }

          const accelFactor = 1 + (n - 1) * HAY_BALE_ACCEL_PER_ANIMAL;
          const eatTimeMs = HAY_BALE_EAT_TIME / accelFactor;
          const countdownMs = bale.countdownMs ?? eatTimeMs;
          const newCountdown = countdownMs - 1000;

          if (newCountdown <= 0) {
            animalsEating.forEach((animal) => {
              const newHayCount = animal.hayEatenCount + 1;
              const newStage = getGrowthStage(newHayCount);
              setAnimals((curr) => curr.map((a) =>
                a.id === animal.id ? { ...a, hayEatenCount: newHayCount, growthStage: newStage, state: 'full' as AnimalState, stateTimer: 3 } : a
              ));
            });
            return null;
          }

          return { ...bale, countdownMs: newCountdown };
        }).filter(Boolean) as PastureHayBale[];

        return storageBale ? [storageBale, ...updatedBales] : updatedBales;
      });
    }, 1000);

    return () => clearInterval(consumeTick);
  }, [animals]);

  /* ── 农民自动补充仓库 ── */
  useEffect(() => {
    farmerTickRef.current = setInterval(() => {
      setHayBales((prev) => {
        const storage = prev.find((b) => b.isStorage);
        if (!storage || storage.size >= HAY_BALE_MAX) return prev;
        setFarmerPos({ x: storage.x + randomBetween(-20, 20), y: storage.y + 40 });
        setFarmerWorking(true);
        setTimeout(() => setFarmerWorking(false), 3000);
        return prev.map((b) => b.isStorage ? { ...b, size: HAY_BALE_MAX } : b);
      });
    }, HAY_BALE_REFILL_INTERVAL);

    return () => clearInterval(farmerTickRef.current);
  }, []);

  /* ── 干草拖拽 ── */
  const handleHayDragStart = useCallback((bale: PastureHayBale, e: React.MouseEvent) => {
    if (!bale.isStorage || bale.size <= 0) return;
    e.preventDefault();
    setDraggingHay({ x: e.clientX, y: e.clientY });
    setDragSourceBale(bale);
  }, []);

  useEffect(() => {
    if (!draggingHay) return;
    const handleMove = (e: MouseEvent) => setDraggingHay({ x: e.clientX, y: e.clientY });
    const handleUp = (e: MouseEvent) => {
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          setHayBales((prev) => {
            const newBale: PastureHayBale = { id: Date.now(), x, y, size: 1, placedAt: Date.now() };
            const updated = prev.map((b) => b.id === dragSourceBale?.id ? { ...b, size: Math.max(0, b.size - 1) } : b);
            return [...updated, newBale];
          });
          setAnimals((prev) => prev.map((a) => {
            const dist = Math.sqrt((a.x - x) ** 2 + (a.y - y) ** 2);
            if (dist < ATTRACT_RADIUS * 3) {
              return { ...a, state: 'eat' as AnimalState, stateTimer: 10 };
            }
            return a;
          }));
        }
      }
      setDraggingHay(null);
      setDragSourceBale(null);
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [draggingHay, dragSourceBale]);

  /* ── 围栏柱子 ─ */
  const fencePosts = useMemo(() => {
    const posts: { x: number; y: number }[] = [];
    const step = 80;
    const { w, h } = containerSize;
    for (let x = 40; x <= w - 40; x += step) {
      posts.push({ x, y: 30 });
      posts.push({ x, y: h - 30 });
    }
    for (let y = 60; y <= h - 60; y += step) {
      posts.push({ x: 30, y });
      posts.push({ x: w - 30, y });
    }
    return posts;
  }, [containerSize]);

  return (
    <div className="pasture-zone-v2" ref={containerRef}>
      <div className="pasture-ground-v2" />
      {grass.map((blade) => (
        <GrassBlade key={blade.id} {...blade} />
      ))}
      <div className="pasture-fence-v2">
        <div className="fence-rail-v2 fence-rail-top-v2" />
        <div className="fence-rail-v2 fence-rail-bottom-v2" />
        <div className="fence-rail-v2 fence-rail-left-v2" />
        <div className="fence-rail-v2 fence-rail-right-v2" />
        {fencePosts.map((p, i) => (
          <img key={i} src={`${IMG_BASE}fence-post.png`} alt="" className="fence-post-v2" style={{ left: p.x - 16, top: p.y - 16 }} draggable={false} />
        ))}
      </div>
      {hayBales.map((bale) => (
        <HayBaleSprite key={bale.id} bale={bale} onDragStart={handleHayDragStart} />
      ))}
      <FarmerSprite x={farmerPos.x} y={farmerPos.y} working={farmerWorking} />
      {animals.map((a) => (
        <AnimalSprite key={a.id} animal={a} />
      ))}
      <div className="pasture-label-v2"><span>🌾</span><span>牧场</span></div>
      {draggingHay && <DraggingHayPreview x={draggingHay.x} y={draggingHay.y} />}
    </div>
  );
};

export default Pasture;
