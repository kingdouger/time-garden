/**
 * sfx.ts — Procedural sound effects synthesizer for 时间花园 (Time Garden)
 *
 * Uses the Web Audio API to generate all sounds programmatically.
 * No external audio files needed.
 */

// ── Singleton AudioContext (lazy-initialized) ───────────────────────────────

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let enabled = true;
let masterVolume = 0.5;

function getCtx(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    masterGain = ctx.createGain();
    masterGain.gain.value = masterVolume;
    masterGain.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') {
    ctx.resume();
  }
  return ctx;
}

function getMaster(): GainNode {
  getCtx();
  return masterGain!;
}

// ── Public controls ─────────────────────────────────────────────────────────

export function setEnabled(v: boolean): void {
  enabled = v;
}

export function setMasterVolume(v: number): void {
  masterVolume = Math.max(0, Math.min(1, v));
  if (masterGain) {
    masterGain.gain.value = masterVolume;
  }
}

export function isEnabled(): boolean {
  return enabled;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Create a tonal voice (oscillator → gain envelope → master).
 * The oscillator and gain node auto-disconnect after the envelope finishes.
 */
function playTone(
  freq: number,
  type: OscillatorType,
  startTime: number,
  duration: number,
  peakGain: number = 0.3,
  attackMs: number = 10,
  releaseMs: number = 50,
  destination?: AudioNode,
): OscillatorNode {
  const ac = getCtx();
  const osc = ac.createOscillator();
  const gain = ac.createGain();

  osc.type = type;
  osc.frequency.value = freq;

  const attackSec = attackMs / 1000;
  const releaseSec = releaseMs / 1000;
  const endTime = startTime + duration;

  // Smooth envelope: attack → sustain → release
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + attackSec);
  gain.gain.setValueAtTime(peakGain, endTime - releaseSec);
  gain.gain.linearRampToValueAtTime(0, endTime);

  osc.connect(gain);
  gain.connect(destination ?? getMaster());

  osc.start(startTime);
  osc.stop(endTime + 0.05);

  // Auto-disconnect after playback
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };

  return osc;
}

/**
 * Create a frequency sweep (oscillator → gain envelope → master).
 */
function playSweep(
  freqStart: number,
  freqEnd: number,
  type: OscillatorType,
  startTime: number,
  duration: number,
  peakGain: number = 0.3,
  attackMs: number = 10,
  releaseMs: number = 50,
): OscillatorNode {
  const ac = getCtx();
  const osc = ac.createOscillator();
  const gain = ac.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startTime);
  osc.frequency.linearRampToValueAtTime(freqEnd, startTime + duration);

  const attackSec = attackMs / 1000;
  const releaseSec = releaseMs / 1000;
  const endTime = startTime + duration;

  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + attackSec);
  gain.gain.setValueAtTime(peakGain, endTime - releaseSec);
  gain.gain.linearRampToValueAtTime(0, endTime);

  osc.connect(gain);
  gain.connect(getMaster());

  osc.start(startTime);
  osc.stop(endTime + 0.05);

  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };

  return osc;
}

// ── Sound Effects ───────────────────────────────────────────────────────────

/**
 * Click/tap — short 800 Hz sine blip.
 * 50 ms attack, 30 ms decay. Soft and unobtrusive.
 */
export function playClick(): void {
  if (!enabled) return;
  const ac = getCtx();
  const now = ac.currentTime;

  playTone(800, 'sine', now, 0.08, 0.2, 5, 30);
}

/**
 * Success/reward — ascending 3-note arpeggio (C5-E5-G5).
 * Each note 120 ms, sine wave. Warm and pleasant.
 */
export function playReward(): void {
  if (!enabled) return;
  const ac = getCtx();
  const now = ac.currentTime;
  const noteLen = 0.12;
  const gap = 0.02; // tiny overlap for legato feel

  // C5 = 523.25, E5 = 659.25, G5 = 783.99
  const notes = [523.25, 659.25, 783.99];

  notes.forEach((freq, i) => {
    const start = now + i * (noteLen - gap);
    playTone(freq, 'sine', start, noteLen, 0.25, 8, 40);
  });
}

/**
 * Purchase/coin — two quick high-pitched blips (1200 Hz → 800 Hz).
 * 60 ms each. Bright and satisfying.
 */
export function playPurchase(): void {
  if (!enabled) return;
  const ac = getCtx();
  const now = ac.currentTime;

  playTone(1200, 'sine', now, 0.06, 0.2, 5, 25);
  playTone(800, 'sine', now + 0.08, 0.06, 0.2, 5, 25);
}

/**
 * Carve/chisel — noise burst with bandpass filter, 150 ms.
 * Sounds like a stone chip. Uses white noise + BiquadFilterNode.
 */
export function playCarve(): void {
  if (!enabled) return;
  const ac = getCtx();
  const now = ac.currentTime;
  const duration = 0.15;

  // Generate white noise buffer
  const bufferSize = Math.ceil(ac.sampleRate * duration);
  const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ac.createBufferSource();
  noise.buffer = buffer;

  // Bandpass filter — simulates stone chip resonance
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2000;
  filter.Q.value = 5;

  // Gain envelope — sharp attack, quick decay
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.35, now + 0.005); // 5ms attack
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(getMaster());

  noise.start(now);
  noise.stop(now + duration + 0.05);

  noise.onended = () => {
    noise.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}

/**
 * Harvest/pluck — quick ascending sweep 400→800 Hz, 200 ms, sine.
 * Light and uplifting.
 */
export function playHarvest(): void {
  if (!enabled) return;
  const ac = getCtx();
  const now = ac.currentTime;

  playSweep(400, 800, 'sine', now, 0.2, 0.25, 10, 60);
}

/**
 * Error/deny — low buzz 200 Hz, 200 ms, sawtooth wave with quick decay.
 * Gentle but clear — this is a cozy game, not a punishment.
 */
export function playError(): void {
  if (!enabled) return;
  const ac = getCtx();
  const now = ac.currentTime;
  const duration = 0.2;

  const osc = ac.createOscillator();
  const gain = ac.createGain();

  osc.type = 'sawtooth';
  osc.frequency.value = 200;

  // Quick decay envelope — soft landing
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.15, now + 0.01); // 10ms attack
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(getMaster());

  osc.start(now);
  osc.stop(now + duration + 0.05);

  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}

/**
 * Level up — 4-note ascending fanfare (C5-E5-G5-C6).
 * Each note 150 ms, triangle wave. Joyful and warm.
 */
export function playLevelUp(): void {
  if (!enabled) return;
  const ac = getCtx();
  const now = ac.currentTime;
  const noteLen = 0.15;
  const gap = 0.02;

  // C5=523.25  E5=659.25  G5=783.99  C6=1046.50
  const notes = [523.25, 659.25, 783.99, 1046.5];

  notes.forEach((freq, i) => {
    const start = now + i * (noteLen - gap);
    // Slightly louder on the final note for emphasis
    const vol = i === notes.length - 1 ? 0.3 : 0.22;
    playTone(freq, 'triangle', start, noteLen, vol, 10, 50);
  });
}

/**
 * Plant/seed — soft "pop": sine sweep 600→200 Hz, 100 ms.
 * Gentle and organic, like dropping a seed into soil.
 */
export function playPlant(): void {
  if (!enabled) return;
  const ac = getCtx();
  const now = ac.currentTime;

  playSweep(600, 200, 'sine', now, 0.1, 0.2, 5, 40);
}
