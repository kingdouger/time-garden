/**
 * 时光雕刻 — 雕刻工坊页面（3D 逐刀雕刻版）
 * 路由: /carving
 *
 * 核心流程：点击雕刻 → 10 刀逐刀动画（刀光+石屑+阶段性成型）
 *           → 停顿 2 秒 → 结算（扣刻刀/耐久/入包）→ 弹窗展示
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useCurrencyStore } from '@/stores/currency';
import { useTasksStore } from '@/stores/tasks';
import {
  useCarvingStore,
  KNIFE_EXCHANGE_RATE,
  CARVE_COST_RANDOM,
  CARVE_COST_SPECIAL,
  SPECIAL_DAILY_LIMIT,
  MARBLE_MAX_DURABILITY,
} from '@/stores/carving';
import type { Sculpture } from '@/data/sculptures';
import { rollRandomSculpture } from '@/data/sculptures';
import { getSculptureModel } from '@/data/sculptureModels';
import { analyzeTodayTasks, findSpecialSculpture } from '@/utils/carvingAnalyzer';
import type { Rarity } from '@/stores/shop';
import MarbleScene from '@/components/carving/MarbleScene';
import Sculpture3D from '@/components/carving/Sculpture3D';
import MotionButton from '@/components/motion/MotionButton';
import AnimatedNumber from '@/components/motion/AnimatedNumber';
import { playCarve, playPurchase } from '@/utils/sfx';
import { useGoalsStore } from '@/stores/goals';

/* ── Rarity helpers ── */
const RARITY_TAG_CLASS: Record<Rarity, string> = {
  common: 'tag',
  rare: 'tag tag-blue',
  epic: 'tag tag-purple',
  legendary: 'tag tag-gold',
};
const RARITY_LABEL: Record<Rarity, string> = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
};

/* ── Constants ── */
const TOTAL_STEPS = 10;
const STEP_INTERVAL_MS = 800; // 每刀间隔
const PAUSE_AFTER_MS = 2000;  // 完成后停顿

/* ── Toast ── */
interface ToastItem { id: number; message: string; type: 'reward' | 'success' | 'error' | 'info' }
let toastId = 0;
let lastToastMsg = '';
let lastToastTime = 0;

/* ── 雕刻阶段类型 ── */
type CarvePhase = 'idle' | 'carving' | 'pause' | 'done';

export default function CarvingView() {
  /* ── Store hooks ── */
  const balance = useCurrencyStore((s) => s.balance);
  const spendTimeCoins = useCurrencyStore((s) => s.spendTimeCoins);

  const {
    marbleDurability, knifeCount, sculptures, carvedToday,
    exchangeKnife, carve, commitCarve, removeSculpture, resetMarble,
  } = useCarvingStore();

  /* ── Local state ── */
  const [exchangeAmount, setExchangeAmount] = useState(1);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [tab, setTab] = useState<'workshop' | 'collection'>('workshop');

  // 3D 雕刻状态
  const [phase, setPhase] = useState<CarvePhase>('idle');
  const [currentStep, setCurrentStep] = useState(0);
  const [triggerStep, setTriggerStep] = useState(false);
  const [targetSculpture, setTargetSculpture] = useState<Sculpture | null>(null);
  const [revealSculpture, setRevealSculpture] = useState<Sculpture | null>(null);

  // Refs（避免闭包陷阱）
  const stepTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const carveModeRef = useRef<'random' | 'special'>('random');
  const targetRef = useRef<Sculpture | null>(null);

  /* ── Toast helpers（去重：同一消息 1.5s 内不重复，最多同时 3 条） ── */
  const showToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const now = Date.now();
    if (message === lastToastMsg && now - lastToastTime < 1500) return;
    lastToastMsg = message;
    lastToastTime = now;
    const id = ++toastId;
    setToasts((prev) => {
      const next = [...prev, { id, message, type }];
      return next.length > 3 ? next.slice(-3) : next;
    });
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => setToasts((prev) => prev.slice(1)), 2800);
    return () => clearTimeout(timer);
  }, [toasts]);

  /* ── Derived ── */
  const durabilityPercent = Math.round((marbleDurability / MARBLE_MAX_DURABILITY) * 100);
  const exchangeCost = exchangeAmount * KNIFE_EXCHANGE_RATE;
  const canExchange = balance >= exchangeCost;
  const canCarveRandom = knifeCount >= CARVE_COST_RANDOM && marbleDurability > 0 && phase === 'idle';
  const canCarveSpecial = knifeCount >= CARVE_COST_SPECIAL && marbleDurability > 0 && carvedToday < SPECIAL_DAILY_LIMIT && phase === 'idle';

  /* ── Cleanup all timers ── */
  const cleanupTimers = useCallback(() => {
    if (stepTimerRef.current) clearTimeout(stepTimerRef.current);
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
  }, []);

  useEffect(() => cleanupTimers, [cleanupTimers]);

  /* ── 预确定雕塑结果（不扣资源） ── */
  const previewResult = useCallback((mode: 'random' | 'special'): Sculpture => {
    const today = new Date().toISOString().slice(0, 10);

    if (mode === 'random') {
      const template = rollRandomSculpture();
      const s: Sculpture = {
        ...template,
        id: `preview-${Date.now()}`,
        source: 'random',
        createdAt: Date.now(),
      };
      s.model = getSculptureModel(s);
      return s;
    }

    // 特殊雕刻
    const tasks = useTasksStore.getState().tasks;
    const completedToday = tasks.filter(
      (t) => t.completed && t.completedAt && t.completedAt.startsWith(today),
    );
    const analysis = analyzeTodayTasks(
      completedToday.map((t) => ({ title: t.title, description: t.description })),
    );
    const template = findSpecialSculpture(analysis);
    const s: Sculpture = {
      ...template,
      id: `preview-${Date.now()}`,
      source: 'special',
      themeTag: analysis.themeTag,
      createdAt: Date.now(),
    };
    s.model = getSculptureModel(s);
    return s;
  }, []);

  /* ── 结算：动画播完后真正结算（M7 单次结算，所见即所得） ── */
  const settleCarve = useCallback(() => {
    const mode = carveModeRef.current;
    const previewed = targetRef.current;
    // 用预摇出的雕塑原样结算，避免二次随机导致"展示≠到账"
    const result = previewed ? commitCarve(mode, previewed) : carve(mode);
    if (result) {
      setRevealSculpture(result);
      showToast('✅ 雕塑已放入背包！', 'success');
      useGoalsStore.getState().markDone('sculpture');
    } else {
      // 具体失败原因（而非笼统"请检查材料"）
      const cost = mode === 'special' ? CARVE_COST_SPECIAL : CARVE_COST_RANDOM;
      if (knifeCount < cost) {
        showToast(`刻刀不足（需要 ${cost} 把）`, 'error');
      } else if (marbleDurability <= 0) {
        showToast('大理石耐久耗尽，请修复后再试', 'error');
      } else if (mode === 'special' && carvedToday >= SPECIAL_DAILY_LIMIT) {
        showToast(`今日特殊雕刻已达上限（${SPECIAL_DAILY_LIMIT} 次）`, 'error');
      } else {
        showToast('雕刻材料异常，请稍后再试', 'error');
      }
    }
    setPhase('idle');
    setCurrentStep(0);
    setTriggerStep(false);
    setTargetSculpture(null);
    targetRef.current = null;
  }, [commitCarve, carve, showToast, knifeCount, marbleDurability, carvedToday]);

  /* ── 逐刀步进 ── */
  const advanceStep = useCallback(() => {
    setCurrentStep((prev) => {
      const next = prev + 1;
      if (next >= TOTAL_STEPS) {
        // 10 刀完成 → 停顿 2 秒 → 结算
        setPhase('pause');
        pauseTimerRef.current = setTimeout(() => {
          settleCarve();
        }, PAUSE_AFTER_MS);
        return TOTAL_STEPS;
      }
      // 触发下一刀动画
      setTriggerStep(true);
      stepTimerRef.current = setTimeout(() => {
        setTriggerStep(false);
        stepTimerRef.current = setTimeout(() => {
          advanceStep();
        }, 120);
      }, STEP_INTERVAL_MS);
      return next;
    });
  }, [settleCarve]);

  /* ── 开始雕刻 ── */
  const handleCarve = useCallback((mode: 'random' | 'special') => {
    if (phase !== 'idle') return;

    const cost = mode === 'random' ? CARVE_COST_RANDOM : CARVE_COST_SPECIAL;
    if (knifeCount < cost) {
      showToast(`刻刀不足，需要 ${cost} 把`, 'error');
      return;
    }
    if (mode === 'special' && carvedToday >= SPECIAL_DAILY_LIMIT) {
      showToast(`今日特殊雕刻次数已用完（${carvedToday}/${SPECIAL_DAILY_LIMIT}）`, 'error');
      return;
    }
    if (marbleDurability <= 0) {
      showToast('大理石耐久已耗尽', 'error');
      return;
    }

    // 预确定结果
    const preview = previewResult(mode);
    targetRef.current = preview;
    setTargetSculpture(preview);
    carveModeRef.current = mode;

    // 开始逐刀动画
    playCarve();
    setPhase('carving');
    setCurrentStep(0);
    setTriggerStep(true);

    stepTimerRef.current = setTimeout(() => {
      setTriggerStep(false);
      stepTimerRef.current = setTimeout(() => {
        advanceStep();
      }, 120);
    }, STEP_INTERVAL_MS);
  }, [phase, knifeCount, carvedToday, marbleDurability, previewResult, advanceStep, showToast]);

  /* ── Exchange ── */
  const handleExchange = useCallback(() => {
    if (!canExchange) {
      showToast('时间铅笔不足，无法兑换刻刀', 'error');
      return;
    }
    const ok = spendTimeCoins(exchangeCost, '兑换时光刻刀');
    if (ok) {
      playPurchase();
      exchangeKnife(exchangeAmount);
      showToast(`🔪 获得 ${exchangeAmount} 把时光刻刀`, 'success');
    } else {
      showToast('时间铅笔不足', 'error');
    }
  }, [canExchange, exchangeCost, exchangeAmount, spendTimeCoins, exchangeKnife, showToast]);

  /* ── Reveal close ── */
  const handleRevealClose = useCallback(() => {
    setRevealSculpture(null);
  }, []);

  /* ── Collection hover state for perf ── */
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

  return (
    <div className="page-container animate-fadeInUp">
      <h1 className="page-title">🗿 时光雕刻</h1>
      <p className="page-subtitle">用刻刀雕琢时光，让每一刻成为永恒</p>

      {/* ── Top info bar ── */}
      <div className="grid-4 mb-lg" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <div className="stat-card">
          <div className="stat-icon">🖊️</div>
          <div className="stat-value"><AnimatedNumber value={balance} /></div>
          <div className="stat-label">时间铅笔</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🔪</div>
          <div className="stat-value">{knifeCount}</div>
          <div className="stat-label">时光刻刀</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🪨</div>
          <div className="stat-value">{marbleDurability}</div>
          <div className="stat-label">大理石耐久</div>
          <div style={{ width: '100%', height: 6, background: 'var(--bg-tertiary)', borderRadius: 3, marginTop: 4 }}>
            <div style={{
              width: `${durabilityPercent}%`,
              height: '100%',
              borderRadius: 3,
              background: durabilityPercent > 50 ? 'var(--color-accent)' : durabilityPercent > 20 ? '#f0ad4e' : '#c87872',
              transition: 'width 0.4s ease',
            }} />
          </div>
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div style={{ display: 'flex', gap: 'var(--space-sm)', marginBottom: 'var(--space-lg)' }}>
        <MotionButton variant={tab === 'workshop' ? 'primary' : 'ghost'} onClick={() => setTab('workshop')}>
          🔨 雕刻工坊
        </MotionButton>
        <MotionButton variant={tab === 'collection' ? 'primary' : 'ghost'} onClick={() => setTab('collection')}>
          🗿 我的雕塑 ({sculptures.length})
        </MotionButton>
      </div>

      {/* ================================================================ */}
      {/*  WORKSHOP TAB                                                    */}
      {/* ================================================================ */}
      {tab === 'workshop' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-lg)' }}>
          {/* ── 3D 大理石场景 ── */}
          <MarbleScene
            currentStep={currentStep}
            triggerStep={triggerStep}
            isCarving={phase === 'carving' || phase === 'pause'}
            sculptureModel={targetSculpture?.model ?? null}
          />

          {/* ── 停顿提示 ── */}
          {phase === 'pause' && (
            <div style={{
              textAlign: 'center',
              color: 'var(--color-accent)',
              fontWeight: 600,
              fontSize: '1.05rem',
              animation: 'fadeIn 0.4s ease',
            }}>
              ✨ 雕塑成型中…
            </div>
          )}

          {/* ── Exchange knives ── */}
          <div className="card" style={{ width: '100%', maxWidth: 480, textAlign: 'center' }}>
            <h3 style={{ marginBottom: 'var(--space-sm)' }}>兑换刻刀</h3>
            <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: 'var(--space-md)' }}>
              1 刻刀 = {KNIFE_EXCHANGE_RATE} 时间铅笔
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-sm)', justifyContent: 'center', marginBottom: 'var(--space-md)' }}>
              {[1, 5, 10].map((n) => (
                <MotionButton
                  key={n}
                  variant={exchangeAmount === n ? 'accent' : 'secondary'}
                  size="sm"
                  className={exchangeAmount === n ? '' : 'btn-outline'}
                  onClick={() => setExchangeAmount(n)}
                >
                  {n} 把
                </MotionButton>
              ))}
            </div>
            <MotionButton
              variant={canExchange ? 'primary' : 'ghost'}
              style={{ width: '100%' }}
              disabled={!canExchange || phase !== 'idle'}
              onClick={handleExchange}
            >
              {canExchange
                ? `兑换 ${exchangeAmount} 把刻刀（${exchangeCost} 🖊️）`
                : `还差 ${exchangeCost - balance} 🖊️ 即可兑换 ${exchangeAmount} 把刻刀`}
            </MotionButton>
            {!canExchange && (
              <p style={{ fontSize: '0.78rem', color: '#a89888', marginTop: 'var(--space-sm)' }}>
                完成番茄钟和任务就能攒下时间铅笔 🖊️
              </p>
            )}
          </div>

          {/* ── Carve buttons ── */}
          <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap', justifyContent: 'center' }}>
            <MotionButton
              variant={canCarveRandom ? 'primary' : 'ghost'}
              size="lg"
              disabled={!canCarveRandom}
              onClick={() => handleCarve('random')}
              style={{ minWidth: 200 }}
            >
              🔨 普通雕刻
              <span style={{ display: 'block', fontSize: '0.75rem', opacity: 0.8 }}>
                消耗 {CARVE_COST_RANDOM} 刻刀 · 逐刀 10 刀
              </span>
            </MotionButton>
            <MotionButton
              variant={canCarveSpecial ? 'accent' : 'ghost'}
              size="lg"
              disabled={!canCarveSpecial}
              onClick={() => handleCarve('special')}
              style={{ minWidth: 200, position: 'relative' }}
            >
              ✨ 特殊雕刻
              <span style={{ display: 'block', fontSize: '0.75rem', opacity: 0.8 }}>
                消耗 {CARVE_COST_SPECIAL} 刻刀 · 今日 {carvedToday}/{SPECIAL_DAILY_LIMIT}
              </span>
            </MotionButton>
          </div>

          {/* ── Reset marble ── */}
          {marbleDurability <= 0 && phase === 'idle' && (
            <MotionButton variant="secondary" className="btn-outline" onClick={() => { resetMarble(); showToast('🪨 大理石已修复，重新开始雕刻吧！', 'success'); }}>
              修复大理石（免费）
            </MotionButton>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/*  COLLECTION TAB — 3D 展示                                        */}
      {/* ================================================================ */}
      {tab === 'collection' && (
        <>
          {sculptures.length > 0 ? (
            <div className="grid-4 stagger">
              {sculptures.map((s, idx) => (
                <div
                  key={s.id}
                  className="card sculpture-card-3d animate-fadeInUp"
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    textAlign: 'center', gap: 'var(--space-sm)', position: 'relative', overflow: 'hidden',
                    animationDelay: `${idx * 0.05}s`,
                  }}
                  onMouseEnter={() => setHoveredCard(s.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                >
                  {s.rarity === 'legendary' && (
                    <div style={{
                      position: 'absolute', inset: 0,
                      background: 'radial-gradient(circle at 50% 30%, rgba(245,185,66,0.08) 0%, transparent 70%)',
                      pointerEvents: 'none',
                    }} />
                  )}
                  {s.source === 'special' && (
                    <span style={{ position: 'absolute', top: 8, right: 8, fontSize: '0.9rem' }}>✨</span>
                  )}

                  {/* 3D 雕塑渲染 */}
                  <div className="sculpture-canvas-wrap">
                    <Sculpture3D
                      sculpture={s}
                      size={140}
                      autoRotate={hoveredCard === s.id}
                      dpr={[1, 1.5]}
                      frameloop={hoveredCard === s.id ? 'always' : 'demand'}
                    />
                  </div>

                  <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{s.name}</span>
                  <div style={{ display: 'flex', gap: 'var(--space-xs)', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <span className={RARITY_TAG_CLASS[s.rarity]}>{RARITY_LABEL[s.rarity]}</span>
                    <span className="tag">{s.gridW}×{s.gridH} 格</span>
                  </div>
                  {s.source === 'special' && s.themeTag && (
                    <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                      今天的你：{s.icon} {s.name}
                    </span>
                  )}
                  <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                    {new Date(s.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">🗿</span>
              <span className="empty-title">还没有雕塑</span>
              <span className="empty-description">去雕刻工坊开始你的第一次雕刻吧 🔨</span>
            </div>
          )}
        </>
      )}

      {/* ================================================================ */}
      {/*  REVEAL OVERLAY — 3D 结算弹窗                                     */}
      {/* ================================================================ */}
      {revealSculpture && (
        <div className="carving-reveal-overlay" onClick={handleRevealClose}>
          <div
            className={`carving-reveal-card carving-reveal-card--${revealSculpture.rarity}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 3D 雕塑展示 */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--space-md)' }}>
              <Sculpture3D
                sculpture={revealSculpture}
                size={200}
                autoRotate
                interactive
                dpr={[1, 2]}
              />
            </div>

            <h2 style={{ margin: '0 0 var(--space-xs)' }}>{revealSculpture.name}</h2>
            <div style={{ display: 'flex', gap: 'var(--space-xs)', justifyContent: 'center', marginBottom: 'var(--space-sm)' }}>
              <span className={RARITY_TAG_CLASS[revealSculpture.rarity]}>
                {RARITY_LABEL[revealSculpture.rarity]}
              </span>
              <span className="tag">{revealSculpture.gridW}×{revealSculpture.gridH} 格</span>
            </div>
            {revealSculpture.source === 'special' && (
              <p style={{ color: 'var(--color-accent)', fontWeight: 500, marginBottom: 'var(--space-sm)' }}>
                ✨ 今天的你：{revealSculpture.icon} {revealSculpture.name}
              </p>
            )}
            <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: 'var(--space-md)' }}>
              已放入背包
            </p>
            <MotionButton variant="primary" onClick={handleRevealClose}>
              太棒了！
            </MotionButton>
          </div>
        </div>
      )}

      {/* ── Toast container ── */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'reward' && '🎁 '}
            {t.type === 'success' && '✅ '}
            {t.type === 'error' && '❌ '}
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
