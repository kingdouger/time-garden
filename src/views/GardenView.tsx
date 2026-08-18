import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  useGardenStore,
  PLANT_TYPES,
  SEED_TO_PLANT,
  type PlantType,
  type DecorationData,
} from '@/stores/garden';
import { useCurrencyStore, PLOT_UNLOCK_PRICE } from '@/stores/currency';
import { useInteractionStore } from '@/stores/interaction';
import { useCarvingStore } from '@/stores/carving';
import { useWeatherStore, WEATHER_INFO } from '@/stores/weather';
import { useSettingsStore } from '@/stores/settings';
import type { Sculpture } from '@/data/sculptures';
import GardenScene, { plotCenter } from '@/components/garden/GardenScene';
import SeedPicker from '@/components/garden/SeedPicker';
import WeatherCardPortal from '@/components/garden/WeatherCardPortal';
import { playPlant, playHarvest, playReward } from '@/utils/sfx';
import { useGoalsStore } from '@/stores/goals';
import { PLANT_TO_FLOWER } from '@/stores/garden';
import AnimatedNumber from '@/components/motion/AnimatedNumber';
import PeripheralScenery from '@/components/garden/PeripheralScenery';
import { useRealTimeSeason } from '@/hooks/useRealTimeSeason';
import { useRealWeather } from '@/hooks/useRealWeather';

/* ------------------------------------------------------------------ */
/*  GardenView                                                         */
/* ------------------------------------------------------------------ */
const GardenView: React.FC = () => {
  /* ── garden store ── */
  const plots = useGardenStore((s) => s.plots);
  const gardenName = useGardenStore((s) => s.gardenName);
  const gardenLevel = useGardenStore((s) => s.gardenLevel);
  const gardenXp = useGardenStore((s) => s.gardenXp);
  const inventory = useGardenStore((s) => s.inventory);
  const plant = useGardenStore((s) => s.plant);
  const waterAll = useGardenStore((s) => s.waterAll);
  const addItem = useGardenStore((s) => s.addItem);
  const unlockPlot = useGardenStore((s) => s.unlockPlot);
  const harvestBloomed = useGardenStore((s) => s.harvestBloomed);
  const useItem = useGardenStore((s) => s.useItem);

  /* ── currency store ── */
  const balance = useCurrencyStore((s) => s.balance);
  const earnTimeCoins = useCurrencyStore((s) => s.earnTimeCoins);
  const spendTimeCoins = useCurrencyStore((s) => s.spendTimeCoins);
  const canAfford = useCurrencyStore((s) => s.canAfford);

  /* ── interaction store ── */
  const phase = useInteractionStore((s) => s.phase);
  const selectedSeed = useInteractionStore((s) => s.selectedSeed);
  const startPlanting = useInteractionStore((s) => s.startPlanting);
  const finishPlanting = useInteractionStore((s) => s.finishPlanting);
  const cancelSelection = useInteractionStore((s) => s.cancel);

  /* ── carving store (for decoration placement) ── */
  const sculptures = useCarvingStore((s) => s.sculptures);

  /* ── garden store: decoration actions ── */
  const placeDecoration = useGardenStore((s) => s.placeDecoration);
  const removeDecoration = useGardenStore((s) => s.removeDecoration);

  /* ── local state ── */
  const [showSeedPicker, setShowSeedPicker] = useState(false);
  const [pendingPlotId, setPendingPlotId] = useState<number | null>(null);
  const [unlockPlotId, setUnlockPlotId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'reward' | 'info' } | null>(null);
  const [showPlantCelebrate, setShowPlantCelebrate] = useState(false);
  const [showHarvestCelebrate, setShowHarvestCelebrate] = useState(false);
  const [harvestResult, setHarvestResult] = useState<{ harvested: number; coins: number } | null>(null);
  const [showGuide, setShowGuide] = useState(true);

  /* ── decoration placement mode ── */
  const [placingSculpture, setPlacingSculpture] = useState<Sculpture | null>(null);
  const [showSculpturePicker, setShowSculpturePicker] = useState(false);
  /* ── reposition mode: pick up a placed sculpture to move it ── */
  const [movingSculpture, setMovingSculpture] = useState<{ sculpture: Sculpture; fromPlotId: number } | null>(null);

  /* ── item bar state ── */
  const [showItemBar, setShowItemBar] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  /* ── derived stats ── */
  const plantedCount = plots.filter((p) => p.plant).length;
  const bloomedCount = plots.filter((p) => p.plant?.stage === 'bloomed').length;
  const unlockedCount = plots.filter((p) => p.unlocked).length;
  const inventoryCount = Object.values(inventory).reduce((sum, e) => sum + e.count, 0);

  /* ── sculptures not yet placed in garden ── */
  const placedSculptureIds = new Set(
    plots.filter((p) => p.decoration && !p.decoration.sculptureId.startsWith('occupied-by-'))
      .map((p) => p.decoration!.sculptureId)
  );
  const unplacedSculptures = sculptures.filter((s) => !placedSculptureIds.has(s.id));

  /* ── consumable items (exclude seeds) for item bar ── */
  const consumableItems = useMemo(() => {
    return Object.values(inventory).filter(
      (entry) => entry.count > 0 && entry.effectType
    );
  }, [inventory]);

  /* ── is item drag/selection active? ── */
  const itemActive = selectedItemId !== null;

  /* ── XP / level progression ── */
  const xpToNext = gardenLevel * 100;
  const xpProgress = Math.min((gardenXp % xpToNext) / xpToNext, 1);
  const isFirstTime = plantedCount === 0 && unlockedCount <= 9;

  /* ── weather (from store) ── */
  const weather = useWeatherStore((s) => s.current);
  const forecast = useWeatherStore((s) => s.forecast);
  const special = useWeatherStore((s) => s.special);
  const isNight = useWeatherStore((s) => s.isNight);
  const growthMultiplier = useWeatherStore((s) => s.growthMultiplier);
  const harvestXpMultiplier = useWeatherStore((s) => s.harvestXpMultiplier);
  const autoWatered = useWeatherStore((s) => s.autoWatered);
  const meteorWished = useWeatherStore((s) => s.meteorWished);
  const refreshWeather = useWeatherStore((s) => s.refreshWeather);
  const markAutoWatered = useWeatherStore((s) => s.markAutoWatered);
  const markMeteorWished = useWeatherStore((s) => s.markMeteorWished);
  const dayNightEnabled = useSettingsStore((s) => s.dayNightEnabled);
  const toggleDayNight = useSettingsStore((s) => s.toggleDayNight);
  const toggleWeatherParticles = useSettingsStore((s) => s.toggleWeatherParticles);
  const weatherParticlesEnabled = useSettingsStore((s) => s.weatherParticlesEnabled);

  const [showWeatherCard, setShowWeatherCard] = useState(false);
  const weatherBtnRef = useRef<HTMLButtonElement>(null);

  /* ── 收获模式 ── */
  const [harvestMode, setHarvestMode] = useState(false);
  const [singleHarvestPopup, setSingleHarvestPopup] = useState<{ name: string; icon: string } | null>(null);

  /* ── 浇水模式 ── */
  const [waterMode, setWaterMode] = useState<'idle' | 'single' | 'show-menu'>('idle');

  /* ── 施肥模式 ─ */
  const [fertilizeMode, setFertilizeMode] = useState(false);
  const [selectedFertilizer, setSelectedFertilizer] = useState<string | null>(null);

  /* ─ 4D 真实时间与四季 ─ */
  const realTime = useRealTimeSeason();

  /* ── 实时天气（基于定位） ── */
  const realWeather = useRealWeather();

  const weatherInfo = WEATHER_INFO[weather];
  const forecastInfo = WEATHER_INFO[forecast];

  /* ── 初始化天气（每日首次进入刷新） ── */
  useEffect(() => {
    const health = unlockedCount > 0 ? plantedCount / unlockedCount : 0.5;
    refreshWeather(health);
  }, [refreshWeather, plantedCount, unlockedCount]);

  /* ── 雨天自动浇水（每日首次进入触发一次） ── */
  useEffect(() => {
    if (autoWatered) return;
    const isRaining = weather === 'light-rain' || weather === 'heavy-rain' || weather === 'thunderstorm';
    if (isRaining) {
      const hasPlants = plots.some((p) => p.plant && p.plant.stage !== 'bloomed');
      if (hasPlants) {
        waterAll();
        markAutoWatered();
        setToast({ message: `🌧️ 雨水已自动浇灌全园`, type: 'success' });
      }
    }
  }, [weather, autoWatered, markAutoWatered, plots, waterAll]);

  /* ── M1: 成长逻辑已迁移至全局 useGardenFeedback（App 层） ──
     这里只订阅 lastFeedback 展示 toast（例如在花园页时完成的番茄钟） */
  const lastFeedback = useGardenStore((s) => s.lastFeedback);
  const lastFeedbackAtRef = useRef(0);

  useEffect(() => {
    if (!lastFeedback) return;
    if (lastFeedback.at <= lastFeedbackAtRef.current) return;
    lastFeedbackAtRef.current = lastFeedback.at;
    setToast({ message: lastFeedback.message, type: lastFeedback.type });
  }, [lastFeedback]);

  /* ── auto-dismiss toast ── */
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  /* ── Escape key to cancel selection ── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedItemId) {
          setSelectedItemId(null);
          setToast({ message: '已取消使用道具', type: 'info' });
          return;
        }
        if (movingSculpture) {
          setMovingSculpture(null);
          setToast({ message: '已取消移动', type: 'info' });
          return;
        }
        if (placingSculpture) {
          setPlacingSculpture(null);
          setShowSculpturePicker(false);
          setToast({ message: '已取消摆放', type: 'info' });
          return;
        }
        if (showSculpturePicker) {
          setShowSculpturePicker(false);
          return;
        }
        if (phase !== 'idle') {
          cancelSelection();
          setPendingPlotId(null);
          setToast({ message: '已取消种植', type: 'info' });
        }
        if (showSeedPicker) setShowSeedPicker(false);
        if (unlockPlotId !== null) setUnlockPlotId(null);
        if (harvestMode) setHarvestMode(false);
        if (waterMode !== 'idle') setWaterMode('idle');
        if (fertilizeMode) { setFertilizeMode(false); setSelectedFertilizer(null); }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, cancelSelection, showSeedPicker, unlockPlotId, placingSculpture, showSculpturePicker, selectedItemId, movingSculpture, harvestMode, waterMode, fertilizeMode]);

  /* ── handlers ── */
  const handleWaterAll = useCallback(() => {
    const wateredCount = plots.filter((p) => p.plant).length;
    if (wateredCount > 0) {
      waterAll();
      setToast({ message: `已为 ${wateredCount} 株植物浇水`, type: 'success' });
    }
  }, [plots, waterAll]);

  /* ── 单朵浇水 ── */
  const handleWaterSingle = useCallback((plotId: number) => {
    const plot = plots[plotId];
    if (!plot?.plant || plot.plant.stage === 'bloomed') {
      setToast({ message: '该植物无需浇水', type: 'info' });
      return;
    }
    useGardenStore.getState().water(plotId);
    setToast({ message: '已浇水 ', type: 'success' });
  }, [plots]);

  const handleHarvest = useCallback(() => {
    const result = harvestBloomed();
    if (result.harvested > 0) {
      playHarvest();
      const hxm = useWeatherStore.getState().harvestXpMultiplier;
      const adjustedCoins = Math.round(result.coins * hxm);
      earnTimeCoins(adjustedCoins, `收获 ${result.harvested} 株植物${hxm !== 1 ? '（天气加成）' : ''}`);
      setToast({ message: `收获 ${result.harvested} 株植物！获得 ${adjustedCoins} 时间铅笔${hxm !== 1 ? ' ☀️+10%' : ''}`, type: 'reward' });
      setHarvestResult(result);
      setShowHarvestCelebrate(true);
      setTimeout(() => setShowHarvestCelebrate(false), 3000);
      setTimeout(() => setHarvestResult(null), 3500);
    } else {
      setToast({ message: '还没有成熟的植物可以收获', type: 'info' });
    }
  }, [harvestBloomed, earnTimeCoins]);

  /* ── 单株收获（铲子） ── */
  const handleHarvestPlant = useCallback((plotId: number) => {
    const result = useGardenStore.getState().harvestPlant(plotId);
    if (result.removed) {
      if (result.harvested) {
        earnTimeCoins(result.coins, `收获${result.flowerName}`);
        setSingleHarvestPopup({ name: result.flowerName || '', icon: result.flowerIcon || '' });
        setTimeout(() => setSingleHarvestPopup(null), 2000);
      } else {
        setToast({ message: '已移除未开花植物', type: 'info' });
      }
    }
  }, [earnTimeCoins]);

  /* ── 施肥 ── */
  const handleFertilize = useCallback((plotId: number) => {
    if (!selectedFertilizer) {
      setToast({ message: '请先选择肥料', type: 'info' });
      return;
    }
    const plot = plots[plotId];
    if (!plot?.plant || plot.plant.stage === 'bloomed') {
      setToast({ message: '该植物无需施肥', type: 'info' });
      return;
    }
    useGardenStore.getState().useItem(selectedFertilizer, plotId);
    const entry = inventory[selectedFertilizer];
    setToast({ message: `已施肥 ${entry?.name || ''} 🌿`, type: 'success' });
    if (entry && entry.count <= 1) {
      setSelectedFertilizer(null);
      setFertilizeMode(false);
    }
  }, [selectedFertilizer, plots, inventory]);

  /* ── 流星雨许愿（每天仅一次） ── */
  const handleMeteorWish = useCallback(() => {
    if (meteorWished) {
      setToast({ message: '今天已经许过愿了，明天再来吧', type: 'info' });
      return;
    }
    const rewards = [
      { id: 'tool-1', name: '时光肥料', icon: '💩' },
      { id: 'tool-2', name: '生长激素', icon: '🧪' },
      { id: 'tool-3', name: '时光沙漏', icon: '⏳' },
    ];
    const picked = rewards[Math.floor(Math.random() * rewards.length)];
    addItem({ ...picked, count: 1, effectType: 'growth', effectValue: 20 });
    markMeteorWished();
    playReward();
    setToast({ message: `🌠 许愿成功！获得了 ${picked.name}`, type: 'reward' });
  }, [meteorWished, addItem, markMeteorWished]);

  const handleUnlockConfirm = useCallback(() => {
    if (unlockPlotId === null) return;
    if (!canAfford(PLOT_UNLOCK_PRICE)) return;
    spendTimeCoins(PLOT_UNLOCK_PRICE, '解锁地块');
    unlockPlot(unlockPlotId);
    setUnlockPlotId(null);
    setToast({ message: '地块已解锁！', type: 'success' });
  }, [unlockPlotId, canAfford, spendTimeCoins, unlockPlot]);

  /* ── Item drop handler (from drag & drop on plot) ── */
  const handleItemDrop = useCallback((plotId: number) => {
    if (!selectedItemId) return;
    const entry = inventory[selectedItemId];
    if (!entry || entry.count <= 0) {
      setSelectedItemId(null);
      return;
    }
    const plot = plots[plotId];
    if (!plot?.plant || plot.plant.stage === 'bloomed') {
      setToast({ message: '该地块没有可生效的植物', type: 'info' });
      return;
    }
    useItem(selectedItemId, plotId);
    const plantName = PLANT_TYPES[plot.plant.type]?.name ?? '植物';
    setToast({ message: `对 ${plantName} 使用了 ${entry.name}！`, type: 'success' });
    setSelectedItemId(null);
  }, [selectedItemId, inventory, plots, useItem]);

  /* ── Plot click handler — new interaction flow ── */
  const handlePlotClick = useCallback((plotId: number) => {
    const plot = plots[plotId];
    if (!plot) return;

    /* Locked plot → unlock dialog */
    if (!plot.unlocked) {
      setUnlockPlotId(plotId);
      return;
    }

    /* ── Harvest mode ── */
    if (harvestMode) {
      if (plot.plant) {
        handleHarvestPlant(plotId);
      } else {
        setToast({ message: '该地块没有植物', type: 'info' });
      }
      return;
    }

    /* ── Water mode (single) ─ */
    if (waterMode === 'single') {
      handleWaterSingle(plotId);
      return;
    }

    /* ── Fertilize mode ── */
    if (fertilizeMode) {
      handleFertilize(plotId);
      return;
    }

    /* ── Reposition mode: pick up a placed sculpture ── */
    if (movingSculpture) {
      const deco = plot.decoration;
      // Clicking on the same sculpture in move mode → pick it up (update fromPlotId)
      if (deco && !deco.sculptureId.startsWith('occupied-by-') && deco.sculptureId === movingSculpture.sculpture.id) {
        setMovingSculpture((prev) => prev ? { ...prev, fromPlotId: plotId } : null);
        setToast({ message: `已拿起 ${movingSculpture.sculpture.name}，点击空地放置`, type: 'info' });
        return;
      }
      // Try to place the picked-up sculpture on this cell
      const sculpture = movingSculpture.sculpture;
      const decoData: DecorationData = {
        sculptureId: sculpture.id,
        name: sculpture.name,
        icon: sculpture.icon,
        gridW: sculpture.gridW,
        gridH: sculpture.gridH,
      };
      // removeDecoration handles cleanup of old position + occupied cells
      useGardenStore.getState().removeDecoration(movingSculpture.fromPlotId);
      const ok = placeDecoration(plotId, decoData);
      if (ok) {
        setToast({ message: `已移动 ${sculpture.name}！`, type: 'success' });
        setMovingSculpture(null);
      } else {
        // Restore to original position on failure
        useGardenStore.getState().placeDecoration(movingSculpture.fromPlotId, decoData);
        setToast({ message: '无法移动（空间不足）', type: 'info' });
      }
      return;
    }

    /* ── Decoration placement mode ── */
    if (placingSculpture) {
      if (plot.plant || plot.building || plot.decoration) {
        setToast({ message: '该地块已被占用', type: 'info' });
        return;
      }
      const deco: DecorationData = {
        sculptureId: placingSculpture.id,
        name: placingSculpture.name,
        icon: placingSculpture.icon,
        gridW: placingSculpture.gridW,
        gridH: placingSculpture.gridH,
      };
      const ok = placeDecoration(plotId, deco);
      if (ok) {
        setToast({ message: `已摆放 ${placingSculpture.name}！`, type: 'success' });
        setPlacingSculpture(null);
        setShowSculpturePicker(false);
      } else {
        setToast({ message: '无法摆放（空间不足或地块不可用）', type: 'info' });
      }
      return;
    }

    /* ── Item use mode (click-to-select then click-plot) ── */
    if (selectedItemId) {
      if (!plot.plant || plot.plant.stage === 'bloomed') {
        setToast({ message: '请选择有正在生长的植物的地块', type: 'info' });
        return;
      }
      const entry = inventory[selectedItemId];
      if (!entry || entry.count <= 0) {
        setSelectedItemId(null);
        return;
      }
      useItem(selectedItemId, plotId);
      setToast({ message: `对植物使用了 ${entry.name}！`, type: 'success' });
      setSelectedItemId(null);
      return;
    }

    /* Bloomed plant → harvest */
    if (plot.plant?.stage === 'bloomed') {
      const result = harvestBloomed();
      if (result.harvested > 0) {
        earnTimeCoins(result.coins, `收获 ${result.harvested} 株植物`);
        setToast({ message: `收获成功！+${result.coins} 时间铅笔`, type: 'reward' });
      }
      return;
    }

    /* Click on a placed sculpture (not occupied-by) → enter reposition mode */
    if (plot.decoration && !plot.decoration.sculptureId.startsWith('occupied-by-')) {
      const placedSculpture = sculptures.find((s) => s.id === plot.decoration!.sculptureId);
      if (placedSculpture) {
        setMovingSculpture({ sculpture: placedSculpture, fromPlotId: plotId });
        setPlacingSculpture(null);
        setShowSculpturePicker(false);
        setToast({ message: `已拿起 ${placedSculpture.name}，点击空地重新放置`, type: 'info' });
      }
      return;
    }

    /* Occupied or building → ignore */
    if (plot.plant || plot.building) return;

    /* Empty + unlocked */
    if (phase === 'seedSelected' || phase === 'plotHovered') {
      /* We have a seed selected → plant directly! */
      if (!selectedSeed) return;
      const seedEntry = inventory[selectedSeed.id];
      if (!seedEntry || seedEntry.count <= 0) {
        setToast({ message: '种子不足', type: 'info' });
        cancelSelection();
        return;
      }

      const success = plant(plotId, selectedSeed.plantType);
      if (success) {
        playPlant();
        useGoalsStore.getState().markDone('plant');
        /* Trigger character walk → plant animation */
        const center = plotCenter(plotId);
        startPlanting(center);
        setToast({ message: `种下了 ${selectedSeed.name}！`, type: 'success' });
        setShowPlantCelebrate(true);
        setTimeout(() => setShowPlantCelebrate(false), 2000);
      } else {
        setToast({ message: '无法种植', type: 'info' });
      }
    } else {
      /* Idle → open seed picker */
      setPendingPlotId(plotId);
      setShowSeedPicker(true);
    }
  }, [plots, phase, selectedSeed, inventory, plant, harvestBloomed, earnTimeCoins, cancelSelection, startPlanting, placingSculpture, placeDecoration, selectedItemId, useItem, harvestMode, handleHarvestPlant, waterMode, handleWaterSingle, fertilizeMode, handleFertilize]);

  /* ── Seed picker close handler ── */
  const handleSeedPickerClose = useCallback(() => {
    setShowSeedPicker(false);
  }, []);

  /* ── info cards ── */
  const infoCards = [
    { icon: '🌱', label: '已种植', value: plantedCount },
    { icon: '🌸', label: '已开花', value: bloomedCount },
    { icon: '📦', label: '物品', value: inventoryCount },
    { icon: '🔓', label: '已解锁', value: `${unlockedCount}/36` },
  ];

  /* ================================================================== */
  /*  RENDER                                                            */
  /* ================================================================== */
  return (
    <div className="page-container">
      {/* ── Garden Nameplate + XP Bar + Weather ── */}
      <div className="garden-nameplate">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
          <div>
            <h1 className="page-title" style={{ margin: 0, fontSize: '1.5rem' }}>{gardenName}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', marginTop: '4px' }}>
              <span className="garden-level-badge">
                Lv.{gardenLevel}
                <div className="xp-tooltip">
                  等级 {gardenLevel} · 还需 {xpToNext - (gardenXp % xpToNext)} XP 升级
                </div>
              </span>
              <div className="garden-xp-bar-wrapper">
                <div className="garden-xp-bar">
                  <div className="garden-xp-fill" style={{ width: `${xpProgress * 100}%` }} />
                </div>
                <span className="garden-xp-label">{gardenXp % xpToNext}/{xpToNext} XP</span>
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', position: 'relative' }}>
          <button
            ref={weatherBtnRef}
            className="btn btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 12px' }}
            onClick={() => setShowWeatherCard((v) => !v)}
          >
            <span style={{ fontSize: '1.3rem' }}>{weatherInfo.icon}</span>
            <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{weatherInfo.label}</span>
            {special === 'rainbow' && <span style={{ fontSize: '0.9rem' }}>🌈</span>}
            {special === 'meteor-shower' && isNight && <span style={{ fontSize: '0.9rem' }}>🌠</span>}
          </button>
        </div>
      </div>

      {/* ── Action bar ── */}
      <div style={{ display: 'flex', gap: 'var(--space-sm)', marginBottom: 'var(--space-lg)', flexWrap: 'wrap' }}>
        <button
          className={`btn btn-primary${plantedCount > 0 && bloomedCount === 0 ? ' btn-highlight-water' : ''}`}
          onClick={handleWaterAll}
        >
          💧 浇水
        </button>
        <button
          className={`btn btn-accent${isFirstTime && plantedCount === 0 ? ' btn-highlight-plant' : ''}`}
          onClick={() => {
            if (phase !== 'idle') {
              cancelSelection();
              setToast({ message: '已取消种植', type: 'info' });
            } else {
              setPendingPlotId(null);
              setShowSeedPicker(true);
            }
          }}
        >
          {phase !== 'idle' ? '✕ 取消种植' : '🌱 种植'}
        </button>
        <button
          className={`btn btn-outline${bloomedCount > 0 ? ' btn-highlight-harvest' : ''}`}
          onClick={handleHarvest}
        >
          🌸 收获
        </button>
        <button
          className={`btn ${placingSculpture ? 'btn-accent' : 'btn-outline'}`}
          onClick={() => {
            if (placingSculpture) {
              setPlacingSculpture(null);
              setShowSculpturePicker(false);
              setToast({ message: '已取消摆放', type: 'info' });
            } else {
              setShowSculpturePicker((v) => !v);
            }
          }}
          disabled={unplacedSculptures.length === 0 && !placingSculpture}
        >
          {placingSculpture ? '✕ 取消摆放' : '🗿 摆放'}
        </button>
        <button
          className={`btn ${selectedItemId ? 'btn-accent' : 'btn-outline'}`}
          onClick={() => {
            setSelectedItemId(null);
            setShowItemBar((v) => !v);
          }}
        >
          {selectedItemId ? '✕ 取消道具' : '🎒 道具'}
        </button>
      </div>

      {/* ── Planting mode indicator ── */}
      {phase !== 'idle' && selectedSeed && !placingSculpture && (
        <div className="planting-mode-bar">
          <span className="planting-mode-icon">{selectedSeed.icon}</span>
          <span>已选择 <strong>{selectedSeed.name}</strong> — 点击绿色高亮地块种植</span>
          <button className="btn btn-ghost btn-sm" onClick={() => { cancelSelection(); setToast({ message: '已取消种植', type: 'info' }); }}>
            取消
          </button>
        </div>
      )}

      {/* ── Decoration placement mode indicator ── */}
      {placingSculpture && (
        <div className="planting-mode-bar" style={{ background: 'linear-gradient(90deg, var(--bg-secondary) 0%, var(--color-accent-light) 100%)' }}>
          <span className="planting-mode-icon">{placingSculpture.icon}</span>
          <span>已选择 <strong>{placingSculpture.name}</strong> — 点击空地块摆放雕塑</span>
          <button className="btn btn-ghost btn-sm" onClick={() => { setPlacingSculpture(null); setToast({ message: '已取消摆放', type: 'info' }); }}>
            取消
          </button>
        </div>
      )}

      {/* ── Reposition mode indicator ── */}
      {movingSculpture && (
        <div className="planting-mode-bar" style={{ background: 'linear-gradient(90deg, var(--color-info)22 0%, var(--color-info)44 100%)' }}>
          <span className="planting-mode-icon">{movingSculpture.sculpture.icon}</span>
          <span>移动 <strong>{movingSculpture.sculpture.name}</strong> — 点击雕塑拿起，点击空地放置</span>
          <button className="btn btn-ghost btn-sm" onClick={() => { setMovingSculpture(null); setToast({ message: '已取消移动', type: 'info' }); }}>
            取消
          </button>
        </div>
      )}

      {/* ── Sculpture picker panel ── */}
      {showSculpturePicker && !placingSculpture && (
        <div className="card" style={{ marginBottom: 'var(--space-lg)', padding: 'var(--space-lg)' }}>
          <h3 style={{ margin: '0 0 var(--space-md) 0', fontSize: '1rem', fontWeight: 600 }}>
            选择要摆放的雕塑
          </h3>
          {unplacedSculptures.length > 0 ? (
            <div style={{ marginBottom: 'var(--space-sm)' }}>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 var(--space-sm)' }}>
                💡 大型雕塑（⭐）需要足够的连续空地，请注意边界
              </p>
              <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
              {unplacedSculptures.map((s) => (
                <button
                  key={s.id}
                  className="btn btn-outline"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    padding: 'var(--space-sm) var(--space-md)',
                    minWidth: 80,
                  }}
                  onClick={() => {
                    setPlacingSculpture(s);
                    setShowSculpturePicker(false);
                    setToast({ message: `已选择 ${s.name}，点击空地块摆放`, type: 'info' });
                  }}
                >
                  <span style={{ fontSize: '1.8rem' }}>{s.icon}</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>{s.name}</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {s.gridW}×{s.gridH} 格{s.gridW > 1 || s.gridH > 1 ? ' ⭐' : ''}
                  </span>
                </button>
              ))}
              </div>
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>
              暂无未摆放的雕塑，去雕刻工坊制作一些吧！
            </p>
          )}
        </div>
      )}

      {/* ── Item bar panel ── */}
      {showItemBar && (
        <div className="card item-bar-card" style={{ marginBottom: 'var(--space-lg)', padding: 'var(--space-md) var(--space-lg)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-sm)' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>
              🎒 背包道具
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              拖到地块 或 点击选中后点地块使用
            </span>
          </div>
          {consumableItems.length > 0 ? (
            <div className="item-bar-list">
              {consumableItems.map((entry) => {
                const isSelected = selectedItemId === entry.id;
                return (
                  <div
                    key={entry.id}
                    className={`item-bar-item${isSelected ? ' item-bar-item--selected' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', entry.id);
                      e.dataTransfer.effectAllowed = 'move';
                      setSelectedItemId(entry.id);
                    }}
                    onDragEnd={() => {
                      /* keep selection so click-to-use still works after drag */
                    }}
                    onClick={() => {
                      setSelectedItemId(isSelected ? null : entry.id);
                    }}
                    title={`${entry.name}\n${entry.effectType === 'growth' ? `生长 +${entry.effectValue ?? 0}` : entry.effectType === 'instant' ? '立即成熟' : ''}`}
                  >
                    <span className="item-bar-icon">{entry.icon}</span>
                    <span className="item-bar-count">×{entry.count}</span>
                    <span className="item-bar-name">{entry.name}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 'var(--space-sm) 0' }}>
              背包中没有可用道具，去商店看看吧~
            </p>
          )}
        </div>
      )}

      {/* ── Item use mode indicator ── */}
      {selectedItemId && (() => {
        const entry = inventory[selectedItemId];
        if (!entry) return null;
        return (
          <div className="planting-mode-bar" style={{ background: 'linear-gradient(90deg, var(--bg-garden) 0%, var(--color-primary-light) 100%)' }}>
            <span className="planting-mode-icon">{entry.icon}</span>
            <span>已选择 <strong>{entry.name}</strong> — 点击绿色高亮地块使用道具</span>
            <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedItemId(null); setToast({ message: '已取消使用道具', type: 'info' }); }}>
              取消
            </button>
          </div>
        );
      })()}

      {/* ── Garden scene (pannable/zoomable map) ── */}
      <div
        className="garden-map-container garden-map-centered"
        style={{
          width: 'min(80vw, 1200px)',
          height: 'min(75vh, 800px)',
          borderRadius: 'var(--border-radius-lg)',
          border: '1px solid var(--border-color)',
          overflow: 'hidden',
          position: 'relative',
          backgroundColor: 'var(--bg-tertiary)',
          marginBottom: 'var(--space-lg)',
          marginLeft: 'auto',
          marginRight: 'auto',
          boxShadow: '0 8px 32px rgba(140, 120, 90, 0.15)',
        }}
      >
        <GardenScene
          onPlotClick={handlePlotClick}
          itemDragActive={itemActive}
          onItemDrop={handleItemDrop}
          placingSculpture={placingSculpture ? { id: placingSculpture.id, name: placingSculpture.name, icon: placingSculpture.icon, gridW: placingSculpture.gridW, gridH: placingSculpture.gridH } : null}
          movingSculpture={movingSculpture ? { id: movingSculpture.sculpture.id, name: movingSculpture.sculpture.name, icon: movingSculpture.sculpture.icon, gridW: movingSculpture.sculpture.gridW, gridH: movingSculpture.sculpture.gridH, fromPlotId: movingSculpture.fromPlotId } : null}
        />

        {/* ─ 外围场景（部落冲突风格） ── */}
        <PeripheralScenery
          season={realTime.season}
          weather={realWeather.weather}
          isNight={realTime.isNight}
        />

        {/* 流星雨许愿按钮 */}
        {special === 'meteor-shower' && isNight && !meteorWished && (
          <button
            className="btn btn-accent meteor-wish-btn"
            onClick={handleMeteorWish}
            style={{
              position: 'absolute', bottom: 16, right: 16, zIndex: 50,
              animation: 'pulse 2s ease infinite',
              boxShadow: '0 0 16px rgba(255,215,0,0.4)',
            }}
          >
            🌠 许愿
          </button>
        )}
        {special === 'meteor-shower' && isNight && meteorWished && (
          <div style={{
            position: 'absolute', bottom: 16, right: 16, zIndex: 50,
            color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem',
            pointerEvents: 'none',
          }}>
            🌠 已许愿
          </div>
        )}

        {/* Guide overlay */}
        {isFirstTime && showGuide && <div className="guide-scene-overlay" />}
      </div>

      {/* ── Info panel: 4 stat cards ── */}
      <div className="grid-4 mb-lg">
        {infoCards.map((card, idx) => (
          <div key={card.label} className={`stat-card${idx === 0 ? ' stat-card-primary' : ''}`}>
            <div className="stat-icon">{card.icon}</div>
            <div>
              <div className="stat-value">{card.value}</div>
              <div className="stat-label">{card.label}</div>
              {idx === 0 && plantedCount === 0 && (
                <div className="stat-zero-hint">种下你的第一株吧~</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── First-time guide (bottom-drawer, viewport-safe) ── */}
      {isFirstTime && showGuide && (
        <div className="first-time-guide">
          <div className="first-time-guide-header">
            <div className="first-time-guide-portrait">🧑‍🌾</div>
            <div className="first-time-guide-text">
              <div className="guide-name">园丁小贴士</div>
              <div className="guide-speech">欢迎来到时间花园！跟着步骤来，种下你的第一株植物吧</div>
            </div>
            <button className="guide-skip-btn" onClick={() => setShowGuide(false)}>跳过</button>
          </div>
          <div className="guide-timeline">
            {[
              { icon: '🍅', text: '完成一个番茄钟', sub: '专注完成后自动奖励随机种子' },
              { icon: '🌻', text: '点击空地块种下种子', sub: '种子会破土而出，逐渐生长' },
              { icon: '🌸', text: '植物开花后收获', sub: '获得时间铅笔，解锁更多地块' },
            ].map((step, i) => {
              const stepState = plantedCount > 0 && i === 0 ? 'done' : (i === 0 ? 'active' : 'pending');
              return (
                <div
                  key={i}
                  className={`guide-step${stepState === 'active' ? ' guide-step-active' : ''}${stepState === 'done' ? ' guide-step-done' : ''}`}
                >
                  <div className={`guide-step-icon${stepState === 'active' ? ' animate-bounce' : ''}`}>
                    {stepState === 'done' ? '✅' : step.icon}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#4a3e34' }}>{step.text}</div>
                    <div style={{ fontSize: '0.78rem', color: '#6a5a4c', marginTop: '2px' }}>{step.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <button className="guide-start-btn" onClick={() => setShowGuide(false)}>
            开始种植之旅
          </button>
        </div>
      )}

      {/* ================================================================== */}
      {/*  SEED PICKER MODAL (redesigned v6)                                 */}
      {/* ================================================================== */}
      {showSeedPicker && <SeedPicker onClose={handleSeedPickerClose} />}

      {/* ================================================================== */}
      {/*  UNLOCK CONFIRMATION MODAL                                         */}
      {/* ================================================================== */}
      {unlockPlotId !== null && (
        <div className="modal-overlay" onClick={() => setUnlockPlotId(null)}>
          <div className="modal-panel modal-panel--sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>解锁地块</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setUnlockPlotId(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '3rem', marginBottom: 'var(--space-md)' }}>🔓</div>
              <p style={{ marginBottom: 'var(--space-md)' }}>
                解锁此地块需要 <strong>{PLOT_UNLOCK_PRICE}</strong> 时间铅笔
              </p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 'var(--space-lg)' }}>
                当前余额: <AnimatedNumber value={balance} />
              </p>
              <div style={{ display: 'flex', gap: 'var(--space-sm)', justifyContent: 'center' }}>
                <button className="btn" onClick={() => setUnlockPlotId(null)}>取消</button>
                <button className="btn btn-primary" onClick={handleUnlockConfirm} disabled={!canAfford(PLOT_UNLOCK_PRICE)}>
                  确认解锁
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/*  TOAST NOTIFICATION                                                */}
      {/* ================================================================== */}
      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>{toast.message}</div>
        </div>
      )}

      {/* ── Plant celebration overlay ── */}
      {showPlantCelebrate && (
        <div className="celebrate-overlay celebrate-plant">
          <div className="animate-celebrate" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '5rem', marginBottom: 12 }}>🌱</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#5a8a68' }}>种子已种下！</div>
            <div style={{ fontSize: '0.95rem', color: '#7a6c5c', marginTop: 4 }}>用心专注，让它茁壮成长</div>
          </div>
        </div>
      )}

      {/* ── Harvest celebration overlay ── */}
      {showHarvestCelebrate && harvestResult && (
        <div className="celebrate-overlay celebrate-harvest">
          <div className="animate-celebrate" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '4rem', marginBottom: 8 }}>
              {['🎉', '🌸', '✨', '🎊', '💚'].map((e, i) => (
                <span key={i} className="animate-float" style={{ animationDelay: `${i * 0.2}s`, display: 'inline-block' }}>{e}</span>
              ))}
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#c09040' }}>
              收获 {harvestResult.harvested} 株植物！
            </div>
            <div style={{ fontSize: '1rem', color: '#7a6c5c', marginTop: 4 }}>
              +{harvestResult.coins} 时间铅笔
            </div>
          </div>
        </div>
      )}

      {/* ── Single harvest celebration popup ── */}
      {singleHarvestPopup && (
        <div className="celebrate-overlay celebrate-harvest">
          <div className="animate-celebrate" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '4rem', marginBottom: 8 }}>
              <span style={{ display: 'inline-block', animation: 'float 1s ease-in-out infinite' }}>{singleHarvestPopup.icon}</span>
            </div>
            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-accent)' }}>
              恭喜你获得 {singleHarvestPopup.name} ×1
            </div>
          </div>
        </div>
      )}

      {/* ── Fertilizer selector (when in fertilize mode) ─ */}
      {fertilizeMode && (
        <div className="card" style={{ marginBottom: 'var(--space-lg)', padding: 'var(--space-md)' }}>
          <h4 style={{ margin: '0 0 var(--space-sm) 0', fontSize: '0.9rem' }}>选择肥料</h4>
          <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
            {consumableItems.filter(e => e.effectType === 'growth' || e.effectType === 'instant').map((entry) => (
              <button
                key={entry.id}
                className={`btn ${selectedFertilizer === entry.id ? 'btn-accent' : 'btn-outline'}`}
                style={{ fontSize: '0.82rem', padding: '6px 12px' }}
                onClick={() => setSelectedFertilizer(entry.id)}
              >
                {entry.icon} {entry.name} ×{entry.count}
              </button>
            ))}
            {consumableItems.filter(e => e.effectType === 'growth' || e.effectType === 'instant').length === 0 && (
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>背包中没有肥料，去商店看看吧~</span>
            )}
          </div>
        </div>
      )}

      {/* ── Weather Card Portal (renders to document.body, above all content) ── */}
      {showWeatherCard && (
        <WeatherCardPortal
          anchorRef={weatherBtnRef}
          weather={weather}
          forecast={forecast}
          special={special}
          isNight={isNight}
          dayNightEnabled={dayNightEnabled}
          toggleDayNight={toggleDayNight}
          weatherParticlesEnabled={weatherParticlesEnabled}
          toggleWeatherParticles={toggleWeatherParticles}
          onClose={() => setShowWeatherCard(false)}
        />
      )}
    </div>
  );
};

export default GardenView;
