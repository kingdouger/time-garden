import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useInteractionStore, type CharAnim } from '@/stores/interaction';

/* ------------------------------------------------------------------ */
/*  Gardener — transparent character with mouse-follow + animations    */
/* ------------------------------------------------------------------ */
interface GardenerProps {
  /** Canvas-space dimensions for boundary clamping */
  canvasW: number;
  canvasH: number;
  /** Current map scale so character scales with zoom */
  mapScale: number;
  /** Plot size in canvas px (for sizing relative to plots) */
  plotSize: number;
}

const CHAR_SPEED = 120; // px/s in canvas space

const Gardener: React.FC<GardenerProps> = ({ canvasW, canvasH, mapScale, plotSize }) => {
  const charAnim = useInteractionStore((s) => s.charAnim);
  const setCharAnim = useInteractionStore((s) => s.setCharAnim);
  const charTarget = useInteractionStore((s) => s.charTarget);
  const finishPlanting = useInteractionStore((s) => s.finishPlanting);
  const phase = useInteractionStore((s) => s.phase);

  const [pos, setPos] = useState({ x: canvasW / 2, y: canvasH / 2 });
  const [facingLeft, setFacingLeft] = useState(false);
  const posRef = useRef(pos);
  const targetRef = useRef<{ x: number; y: number } | null>(null);
  const animRef = useRef<CharAnim>('idle');
  const rafRef = useRef<number>(0);

  posRef.current = pos;
  animRef.current = charAnim;

  /* ── Track mouse for idle following ── */
  const mouseCanvasRef = useRef<{ x: number; y: number } | null>(null);

  /* ── Walk toward target (rAF loop) ── */
  const lastTimeRef = useRef(0);

  const tick = useCallback((time: number) => {
    const dt = lastTimeRef.current ? (time - lastTimeRef.current) / 1000 : 0.016;
    lastTimeRef.current = time;

    const target = targetRef.current;
    if (!target) {
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    const cur = posRef.current;
    const dx = target.x - cur.x;
    const dy = target.y - cur.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 4) {
      /* Arrived */
      if (animRef.current === 'walk') {
        setCharAnim('plant');
        /* After plant animation (800ms), finish */
        setTimeout(() => {
          finishPlanting();
        }, 800);
      }
      targetRef.current = null;
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    const speed = CHAR_SPEED * dt;
    const nx = cur.x + (dx / dist) * Math.min(speed, dist);
    const ny = cur.y + (dy / dist) * Math.min(speed, dist);

    if (dx < -2) setFacingLeft(true);
    else if (dx > 2) setFacingLeft(false);

    setPos({ x: nx, y: ny });
    rafRef.current = requestAnimationFrame(tick);
  }, [setCharAnim, finishPlanting]);

  useEffect(() => {
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [tick]);

  /* ── When interaction store sets a target (planting), follow it ── */
  useEffect(() => {
    if (charTarget && (charAnim === 'walk' || phase === 'planting')) {
      targetRef.current = charTarget;
    }
  }, [charTarget, charAnim, phase]);

  /* ── Idle mouse following ── */
  useEffect(() => {
    if (phase !== 'idle') return;
    const handleMouseMove = (e: MouseEvent) => {
      const viewport = document.querySelector('.map-viewport');
      if (!viewport) return;
      const rect = viewport.getBoundingClientRect();
      /* Convert screen coords to canvas coords */
      const transform = (viewport.querySelector('.map-canvas') as HTMLElement)?.style.transform;
      /* We approximate: just use the viewport-relative position scaled */
      const sx = (e.clientX - rect.left) / rect.width * canvasW;
      const sy = (e.clientY - rect.top) / rect.height * canvasH;
      mouseCanvasRef.current = {
        x: Math.max(40, Math.min(canvasW - 40, sx)),
        y: Math.max(40, Math.min(canvasH - 40, sy)),
      };
      if (animRef.current === 'idle') {
        targetRef.current = mouseCanvasRef.current;
        setCharAnim('walk');
        /* Stop walking after a short pause of no mouse movement */
        clearTimeout((window as unknown as Record<string, number>).__gardenerIdleTimer);
        (window as unknown as Record<string, number>).__gardenerIdleTimer = window.setTimeout(() => {
          if (animRef.current === 'walk') setCharAnim('idle');
          targetRef.current = null;
        }, 600);
      }
    };
    const viewport = document.querySelector('.map-viewport') as HTMLElement | null;
    viewport?.addEventListener('mousemove', handleMouseMove);
    return () => viewport?.removeEventListener('mousemove', handleMouseMove);
  }, [phase, canvasW, canvasH, setCharAnim]);

  /* ── Sizing: ~60% of plot, scaled by map zoom ── */
  const charSize = Math.round(plotSize * 0.6 * mapScale);

  /* ── CSS class based on animation state ── */
  const animClass = charAnim === 'walk' ? 'gardener--walking' : charAnim === 'plant' ? 'gardener--planting' : 'gardener--idle';

  return (
    <div
      className={`gardener-v6 ${animClass}`}
      style={{
        position: 'absolute',
        left: pos.x - charSize / 2,
        top: pos.y - charSize,
        width: charSize,
        height: charSize,
        transform: facingLeft ? 'scaleX(-1)' : 'scaleX(1)',
        zIndex: 20,
        pointerEvents: 'none',
        transition: 'width 0.2s, height 0.2s',
      }}
    >
      {/* Shadow */}
      <div className="gardener-shadow" />
      {/* Character — pure emoji layers, fully transparent */}
      <div className="gardener-img-wrap">
        <div className="gardener-emoji-char">
          <span className="gardener-hat">🧢</span>
          <span className="gardener-face">🙂</span>
          <span className="gardener-tool">💧</span>
        </div>
      </div>
      {/* Plant animation: seed drop effect */}
      {charAnim === 'plant' && (
        <div className="gardener-seed-drop">🌱</div>
      )}
    </div>
  );
};

export default Gardener;
