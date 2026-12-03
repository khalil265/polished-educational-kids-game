// ---------------------------------------------------------------------------
// Bulles de Savoir — mini synthétiseur WebAudio (aucun fichier son requis)
// ---------------------------------------------------------------------------

let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem('bbs_muted') === '1';
} catch {
  /* ignore */
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem('bbs_muted', value ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export function unlockAudio(): void {
  ensure();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

function ensure(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

interface ToneOpts {
  freq: number;
  endFreq?: number;
  dur: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
}

function tone({ freq, endFreq, dur, type = 'sine', vol = 0.18, delay = 0 }: ToneOpts): void {
  if (muted) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur: number, vol: number, delay = 0, cutoff = 2400): void {
  if (muted) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t0);
}

// ---------------------------------------------------------------------------
// Effets du jeu
// ---------------------------------------------------------------------------

export function sfxPop(): void {
  const f = 520 + Math.random() * 380;
  tone({ freq: f, endFreq: f * 2.1, dur: 0.14, type: 'triangle', vol: 0.22 });
  noiseBurst(0.08, 0.12, 0, 3200);
}

export function sfxCorrect(): void {
  const base = 523.25; // do5
  [0, 4, 7, 12].forEach((semi, i) => {
    tone({ freq: base * Math.pow(2, semi / 12), dur: 0.22, type: 'triangle', vol: 0.16, delay: i * 0.055 });
  });
}

export function sfxWrong(): void {
  tone({ freq: 240, endFreq: 110, dur: 0.32, type: 'sawtooth', vol: 0.12 });
  tone({ freq: 170, endFreq: 90, dur: 0.3, type: 'square', vol: 0.06, delay: 0.03 });
}

export function sfxTimeout(): void {
  tone({ freq: 620, endFreq: 180, dur: 0.4, type: 'sine', vol: 0.14 });
}

export function sfxTick(): void {
  tone({ freq: 1180, dur: 0.05, type: 'square', vol: 0.045 });
}

export function sfxLevelUp(): void {
  const notes = [392, 523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => tone({ freq: f, dur: 0.24, type: 'triangle', vol: 0.16, delay: i * 0.075 }));
  noiseBurst(0.35, 0.05, 0.3, 1600);
}

export function sfxGameOver(): void {
  [659.25, 523.25, 392, 329.63].forEach((f, i) =>
    tone({ freq: f, dur: 0.34, type: 'triangle', vol: 0.13, delay: i * 0.16 }),
  );
}

export function sfxClick(): void {
  tone({ freq: 880, dur: 0.05, type: 'sine', vol: 0.08 });
}

export function sfxHeart(): void {
  tone({ freq: 660, dur: 0.12, type: 'sine', vol: 0.14 });
  tone({ freq: 990, dur: 0.18, type: 'sine', vol: 0.12, delay: 0.09 });
}
