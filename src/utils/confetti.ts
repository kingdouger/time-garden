import confetti from 'canvas-confetti';

/* ------------------------------------------------------------------ */
/*  Confetti Effects — 庆祝粒子效果                                      */
/* ------------------------------------------------------------------ */

/** 基础彩带喷射（奖励开出） */
export function burstConfetti() {
  confetti({
    particleCount: 80,
    spread: 70,
    origin: { y: 0.6 },
    colors: ['#7da882', '#d4a574', '#c87878', '#8ab4cc', '#a890b8', '#f5d76e'],
    gravity: 1.2,
    scalar: 0.9,
    disableForReducedMotion: true,
  });
}

/** 大型庆祝（成就解锁/升级） */
export function celebrationConfetti() {
  const duration = 2000;
  const end = Date.now() + duration;

  const frame = () => {
    confetti({
      particleCount: 3,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.7 },
      colors: ['#7da882', '#d4a574', '#c87878', '#8ab4cc'],
    });
    confetti({
      particleCount: 3,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.7 },
      colors: ['#7da882', '#d4a574', '#c87878', '#8ab4cc'],
    });

    if (Date.now() < end) {
      requestAnimationFrame(frame);
    }
  };

  frame();
}

/** 番茄钟完成庆祝 */
export function pomodoroConfetti() {
  confetti({
    particleCount: 50,
    spread: 60,
    origin: { y: 0.5 },
    colors: ['#7da882', '#b5d4b8', '#d4a574', '#f5d76e'],
    gravity: 1.0,
    scalar: 0.8,
    disableForReducedMotion: true,
  });
}

/** 植物收获庆祝 */
export function harvestConfetti() {
  confetti({
    particleCount: 30,
    spread: 50,
    origin: { y: 0.7 },
    colors: ['#7da882', '#d4a574', '#f5d76e'],
    gravity: 1.5,
    scalar: 0.7,
    disableForReducedMotion: true,
  });
}

/** 雕刻完成庆祝 */
export function carvingConfetti() {
  const count = 100;
  const defaults = {
    origin: { y: 0.7 },
    colors: ['#d4a574', '#c87878', '#a890b8', '#8ab4cc', '#f5d76e'],
  };

  function fire(particleRatio: number, opts: confetti.Options) {
    confetti({
      ...defaults,
      ...opts,
      particleCount: Math.floor(count * particleRatio),
    });
  }

  fire(0.25, { spread: 26, startVelocity: 55 });
  fire(0.2, { spread: 60 });
  fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
  fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 });
  fire(0.1, { spread: 120, startVelocity: 45 });
}
