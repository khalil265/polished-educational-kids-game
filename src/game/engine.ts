// ---------------------------------------------------------------------------
// Bulles de Savoir — moteur canvas
// Rendu à 60 fps : fond ciel + nuages, bulles à éclater, confettis, anneaux,
// textes flottants et tremblement d'écran.
// ---------------------------------------------------------------------------

import type { AnswerOption } from './questions';

export type EngineMode = 'idle' | 'game';

export interface EngineCallbacks {
  onBubble: (index: number) => void;
  onTick: (dt: number) => void;
  onBubblesReady: () => void;
}

interface Slot { x: number; y: number; r: number }

interface GameBubble {
  i: number;
  label: string;
  color: string;
  x: number; y: number; tx: number; ty: number; r: number;
  delay: number; age: number; wob: number;
  scale: number; alpha: number;
  phase: 'rise' | 'idle' | 'dying';
  wrongT: number; hlT: number; pressedT: number;
  removed: boolean;
}

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; size: number;
  color: string; shape: 'rect' | 'circle'; rot: number; vr: number;
}

interface FloatText { text: string; x: number; y: number; life: number; size: number; color: string }
interface Ring { x: number; y: number; r: number; vr: number; life: number; maxLife: number; color: string; width: number }
interface Cloud { x: number; y: number; s: number; v: number; a: number }
interface Sparkle { x: number; y: number; ph: number; s: number }
interface IdleBubble { x: number; y: number; r: number; v: number; wob: number; color: string; a: number }

export const BUBBLE_COLORS = ['#f43f5e', '#f97316', '#10b981', '#0ea5e9', '#8b5cf6', '#ec4899'];

function lighten(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + Math.round(255 * amt));
  const g = Math.min(255, ((n >> 8) & 255) + Math.round(255 * amt));
  const b = Math.min(255, (n & 255) + Math.round(255 * amt));
  return `rgb(${r},${g},${b})`;
}

const easeOutBack = (p: number) => {
  const c = 1.70158;
  const t = p - 1;
  return 1 + (c + 1) * t * t * t + c * t * t;
};

export class BubbleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cbs: EngineCallbacks;

  private raf = 0;
  private last = 0;
  private tAcc = 0;
  private W = 0;
  private H = 0;
  private dpr = 1;

  mode: EngineMode = 'idle';
  paused = false;
  inputLocked = true;

  private bubbles: GameBubble[] = [];
  private idleBubbles: IdleBubble[] = [];
  private particles: Particle[] = [];
  private floats: FloatText[] = [];
  private rings: Ring[] = [];
  private clouds: Cloud[] = [];
  private sparkles: Sparkle[] = [];
  private nextIdleSpawn = 0;

  private selected = -1;
  private hover = -1;
  private shake = 0;
  private pendingReady = false;
  private detached = false;

  constructor(canvas: HTMLCanvasElement, cbs: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D non supporté');
    this.ctx = ctx;
    this.cbs = cbs;

    this.resize();
    window.addEventListener('resize', this.resize);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
  }

  start(): void {
    this.last = performance.now();
    const loop = (now: number) => {
      if (this.detached) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.render();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy(): void {
    this.detached = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
  }

  private resize = (): void => {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = this.canvas.clientWidth;
    this.H = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.layoutBackground();
    this.layoutBubbles();
  };

  // -------------------------------------------------------------------------
  // Fond
  // -------------------------------------------------------------------------

  private layoutBackground(): void {
    const { W, H } = this;
    if (!W) return;
    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: Math.random() * W,
      y: (H * (0.05 + 0.32 * Math.random())),
      s: 0.5 + Math.random() * 0.9,
      v: 6 + Math.random() * 12,
      a: 0.5 + Math.random() * 0.4,
      i,
    })) as unknown as Cloud[];
    this.sparkles = Array.from({ length: 36 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      ph: Math.random() * Math.PI * 2,
      s: 1 + Math.random() * 2.4,
    }));
  }

  private layoutBubbles(): void {
    const slots = this.slots();
    for (const b of this.bubbles) {
      const s = slots[b.i];
      if (!s) continue;
      b.tx = s.x; b.ty = s.y; b.r = s.r;
      if (b.phase === 'idle') { b.x = s.x; b.y = s.y; }
    }
  }

  private slots(): Slot[] {
    const { W, H } = this;
    const zoneTop = Math.min(H * 0.5, Math.max(H * 0.36, 185));
    const zoneBottom = H - 12;
    const zoneH = zoneBottom - zoneTop;
    if (W >= H) {
      const colW = W / 4;
      const r = Math.max(24, Math.min(colW / 2 - 10, zoneH / 2 - 6, 92));
      const y = zoneTop + zoneH / 2;
      return [0, 1, 2, 3].map((i) => ({ x: colW * (i + 0.5), y, r }));
    }
    const colW = W / 2;
    const r = Math.max(24, Math.min(colW / 2 - 14, zoneH / 4 - 14, 96));
    const y1 = zoneTop + zoneH * 0.26;
    const y2 = zoneTop + zoneH * 0.74;
    return [
      { x: colW * 0.5, y: y1, r },
      { x: colW * 1.5, y: y1, r },
      { x: colW * 0.5, y: y2, r },
      { x: colW * 1.5, y: y2, r },
    ];
  }

  // -------------------------------------------------------------------------
  // API publique
  // -------------------------------------------------------------------------

  setMode(mode: EngineMode): void {
    this.mode = mode;
    if (mode === 'idle') {
      this.bubbles = [];
      this.selected = -1;
      this.hover = -1;
    }
  }

  spawnAnswers(answers: AnswerOption[]): void {
    for (const b of this.bubbles) if (b.phase !== 'dying') b.phase = 'dying';
    const slots = this.slots();
    const colors = [...BUBBLE_COLORS].sort(() => Math.random() - 0.5);
    this.inputLocked = true;
    this.pendingReady = true;
    this.selected = -1;
    this.hover = -1;
    answers.slice(0, 4).forEach((a, i) => {
      const s = slots[i];
      this.bubbles.push({
        i,
        label: a.label,
        color: colors[i % colors.length],
        x: s.x, y: this.H + s.r + 70,
        tx: s.x, ty: s.y, r: s.r,
        delay: 0.14 + i * 0.08,
        age: 0, wob: Math.random() * 10,
        scale: 1, alpha: 1,
        phase: 'rise',
        wrongT: 0, hlT: 0, pressedT: 0,
        removed: false,
      });
    });
  }

  getBubbleAtIndex(index: number): GameBubble | undefined {
    return this.bubbles.find((b) => b.i === index && !b.removed && b.phase !== 'dying');
  }

  resolveCorrect(index: number, floatLabel: string): void {
    this.inputLocked = true;
    this.selected = -1;
    this.hover = -1;
    const b = this.getBubbleAtIndex(index);
    if (b) {
      this.burst(b.x, b.y, b.color, 30);
      this.addRing(b.x, b.y, b.color, b.r);
      this.floatText(floatLabel, b.x, b.y - b.r - 6, '#ffffff', 30);
      b.removed = true;
    }
    for (const other of this.bubbles) {
      if (!other.removed && other.phase !== 'dying') other.phase = 'dying';
    }
    this.addShake(5);
  }

  resolveWrong(index: number, correctIndex: number): void {
    this.inputLocked = true;
    this.selected = -1;
    this.hover = -1;
    const wrong = this.getBubbleAtIndex(index);
    if (wrong) wrong.wrongT = 1;
    const right = this.getBubbleAtIndex(correctIndex);
    if (right) right.hlT = 1;
    this.addShake(14);
  }

  resolveTimeout(correctIndex: number): void {
    this.inputLocked = true;
    this.selected = -1;
    this.hover = -1;
    const right = this.getBubbleAtIndex(correctIndex);
    if (right) right.hlT = 1;
    if (right) this.floatText('Trop tard !', right.x, right.y - right.r - 6, '#ffffff', 22);
    this.addShake(10);
  }

  clearBubbles(): void {
    for (const b of this.bubbles) if (b.phase !== 'dying') b.phase = 'dying';
    this.inputLocked = true;
    this.pendingReady = false;
  }

  celebrate(): void {
    this.addShake(7);
    for (let k = 0; k < 70; k++) {
      const color = BUBBLE_COLORS[k % BUBBLE_COLORS.length];
      this.particles.push({
        x: Math.random() * this.W,
        y: -20 - Math.random() * 60,
        vx: (Math.random() - 0.5) * 120,
        vy: 120 + Math.random() * 200,
        life: 1.6 + Math.random(),
        maxLife: 2.2,
        size: 4 + Math.random() * 7,
        color,
        shape: Math.random() < 0.5 ? 'rect' : 'circle',
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 10,
      });
    }
  }

  burst(x: number, y: number, color: string, n: number): void {
    const palette = [color, '#ffffff', '#fde047', lighten(color, 0.3)];
    for (let k = 0; k < n; k++) {
      const ang = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * 320;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 120,
        life: 0.7 + Math.random() * 0.6,
        maxLife: 1.1,
        size: 3 + Math.random() * 7,
        color: palette[k % palette.length],
        shape: Math.random() < 0.55 ? 'rect' : 'circle',
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 12,
      });
    }
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  addRing(x: number, y: number, color: string, r: number): void {
    this.rings.push({ x, y, r: r * 0.7, vr: 320, life: 0.5, maxLife: 0.5, color: '#ffffff', width: 5 });
    this.rings.push({ x, y, r: r * 0.5, vr: 220, life: 0.65, maxLife: 0.65, color, width: 4 });
  }

  floatText(text: string, x: number, y: number, color = '#ffffff', size = 26): void {
    this.floats.push({ text, x, y, life: 1, size, color });
  }

  addShake(amount: number): void {
    this.shake = Math.min(24, this.shake + amount);
  }

  // -------------------------------------------------------------------------
  // Entrées
  // -------------------------------------------------------------------------

  moveSelection(dir: number): void {
    const alive = this.alive();
    if (alive.length === 0) return;
    const idxIn = alive.findIndex((b) => b.i === this.selected);
    const next = alive[(idxIn + dir + alive.length) % alive.length];
    this.selected = next.i;
  }

  confirmSelection(): void {
    if (this.selected >= 0) this.pressIndex(this.selected);
  }

  pressIndex(i: number): void {
    if (this.mode !== 'game' || this.inputLocked || this.paused) return;
    const b = this.getBubbleAtIndex(i);
    if (!b || b.phase !== 'idle') return;
    b.pressedT = 1;
    this.selected = i;
    this.cbs.onBubble(i);
  }

  private alive(): GameBubble[] {
    return this.bubbles
      .filter((b) => !b.removed && b.phase === 'idle')
      .sort((a, b) => a.i - b.i);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.mode !== 'game') return;
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = this.alive().slice().reverse().find(
      (b) => Math.hypot(x - b.x, y - b.y) < b.r * 1.18,
    );
    if (hit) {
      this.selected = hit.i;
      this.pressIndex(hit.i);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.mode !== 'game' || this.inputLocked) {
      this.hover = -1;
      this.canvas.style.cursor = 'default';
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = this.alive().find((b) => Math.hypot(x - b.x, y - b.y) < b.r * 1.18);
    this.hover = hit ? hit.i : -1;
    if (hit) this.selected = hit.i;
    this.canvas.style.cursor = hit ? 'pointer' : 'default';
  };

  private onPointerLeave = (): void => {
    this.hover = -1;
  };

  // -------------------------------------------------------------------------
  // Mise à jour
  // -------------------------------------------------------------------------

  private update(dt: number): void {
    if (this.paused) return;
    this.tAcc += dt;
    const { W, H } = this;

    // nuages
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > W + 220) c.x = -220;
    }

    // bulles décoratives du menu
    if (this.mode === 'idle') {
      this.nextIdleSpawn -= dt;
      if (this.nextIdleSpawn <= 0 && this.idleBubbles.length < 11) {
        this.nextIdleSpawn = 0.35 + Math.random() * 0.7;
        this.idleBubbles.push({
          x: Math.random() * W,
          y: H + 60,
          r: 14 + Math.random() * 46,
          v: 26 + Math.random() * 40,
          wob: Math.random() * 10,
          color: BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)],
          a: 0.25 + Math.random() * 0.35,
        });
      }
      for (const ib of this.idleBubbles) {
        ib.y -= ib.v * dt;
        ib.wob += dt;
        ib.x += Math.sin(ib.wob * 1.4) * 14 * dt;
      }
      this.idleBubbles = this.idleBubbles.filter((ib) => ib.y > -80);
    }

    // bulles de jeu
    let allIdle = this.bubbles.length > 0;
    for (const b of this.bubbles) {
      b.age += dt;
      b.wob += dt;
      if (b.phase === 'rise') {
        allIdle = false;
        const t = b.age - b.delay;
        if (t > 0) {
          const p = Math.min(1, t / 0.6);
          const e = easeOutBack(p);
          b.y = this.H + b.r + 70 + (b.ty - (this.H + b.r + 70)) * e;
          b.x = b.tx;
          if (p >= 1) { b.phase = 'idle'; b.y = b.ty; }
        }
      } else if (b.phase === 'dying') {
        b.alpha -= dt * 3.2;
        b.scale = Math.max(0.01, b.scale - dt * 2.6);
      } else {
        // idle : flottement
        b.y = b.ty + Math.sin(b.wob * 2 + b.i * 1.7) * 4;
      }
      const targetScale = this.selected === b.i ? 1.13 : this.hover === b.i ? 1.07 : 1;
      b.scale += (targetScale - b.scale) * Math.min(1, dt * 10);
      b.wrongT = Math.max(0, b.wrongT - dt * 1.4);
      b.hlT = Math.max(0, b.hlT - dt * 1.1);
      b.pressedT = Math.max(0, b.pressedT - dt * 3);
    }
    this.bubbles = this.bubbles.filter((b) => !(b.phase === 'dying' && b.alpha <= 0) && !b.removed);

    if (this.pendingReady && allIdle) {
      this.pendingReady = false;
      if (this.mode === 'game') {
        this.inputLocked = false;
        const alive = this.alive();
        if (alive.length && this.selected < 0) this.selected = alive[0].i;
        this.cbs.onBubblesReady();
      }
    }

    // particules
    for (const p of this.particles) {
      p.vy += 620 * dt;
      p.vx *= 1 - 0.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < H + 60);

    for (const f of this.floats) {
      f.y -= 46 * dt;
      f.life -= dt * 1.15;
    }
    this.floats = this.floats.filter((f) => f.life > 0);

    for (const r of this.rings) {
      r.r += r.vr * dt;
      r.life -= dt;
    }
    this.rings = this.rings.filter((r) => r.life > 0);

    this.shake = Math.max(0, this.shake - dt * 34);

    if (this.mode === 'game') this.cbs.onTick(dt);
  }

  // -------------------------------------------------------------------------
  // Rendu
  // -------------------------------------------------------------------------

  private render(): void {
    const { ctx, W, H } = this;
    ctx.clearRect(0, 0, W, H);

    // ciel
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#7dd3fc');
    sky.addColorStop(0.55, '#a5b4fc');
    sky.addColorStop(1, '#fbcfe8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // nuages
    for (const c of this.clouds) this.drawCloud(c);

    // étincelles scintillantes
    for (const s of this.sparkles) {
      const tw = 0.35 + 0.3 * Math.sin(this.tAcc * 2 + s.ph);
      ctx.globalAlpha = Math.max(0, tw);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      const len = s.s * 2.6;
      ctx.beginPath();
      ctx.moveTo(s.x - len, s.y); ctx.lineTo(s.x + len, s.y);
      ctx.moveTo(s.x, s.y - len); ctx.lineTo(s.x, s.y + len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // bulles décoratives (menu)
    for (const ib of this.idleBubbles) {
      ctx.globalAlpha = ib.a;
      const g = ctx.createRadialGradient(ib.x - ib.r * 0.3, ib.y - ib.r * 0.35, ib.r * 0.1, ib.x, ib.y, ib.r);
      g.addColorStop(0, lighten(ib.color, 0.4));
      g.addColorStop(1, ib.color);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ib.x, ib.y, ib.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // tremblement d'écran (zone de jeu uniquement)
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    for (const b of this.bubbles) this.drawBubble(b);
    this.drawParticles();
    this.drawRings();
    this.drawFloats();

    ctx.restore();
  }

  private drawCloud(c: Cloud): void {
    const { ctx } = this;
    ctx.globalAlpha = c.a * 0.55;
    ctx.fillStyle = '#ffffff';
    const r = 26 * c.s;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.arc(c.x + r * 0.9, c.y + r * 0.18, r * 0.8, 0, Math.PI * 2);
    ctx.arc(c.x - r * 0.9, c.y + r * 0.22, r * 0.75, 0, Math.PI * 2);
    ctx.arc(c.x + r * 0.3, c.y - r * 0.32, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  private drawBubble(b: GameBubble): void {
    const { ctx } = this;
    const sel = this.selected === b.i && this.mode === 'game' && b.phase === 'idle';
    let x = b.x;
    const y = b.y;
    if (b.wrongT > 0) x += Math.sin(b.wrongT * 26) * 9 * b.wrongT;
    const pressed = 1 - b.pressedT * 0.12;
    const wobScale = b.phase === 'idle' ? 1 + Math.sin(b.wob * 3 + b.i) * 0.018 : 1;
    const s = b.scale * pressed * wobScale;
    const r = b.r * s;

    ctx.globalAlpha = Math.max(0, b.alpha);

    // ombre portée
    ctx.fillStyle = 'rgba(30, 27, 75, 0.14)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.92, r * 0.8, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // corps
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.12, x, y, r * 1.02);
    g.addColorStop(0, lighten(b.color, 0.42));
    g.addColorStop(0.55, b.color);
    g.addColorStop(1, b.color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // liseré
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.stroke();

    // reflet
    ctx.save();
    ctx.translate(x - r * 0.4, y - r * 0.48);
    ctx.rotate(-0.6);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.33, r * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // sélection au clavier / survol
    if (sel) {
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -this.tAcc * 40;
      ctx.beginPath();
      ctx.arc(x, y, r + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const bob = Math.sin(this.tAcc * 6) * 3;
      ctx.fillStyle = '#4c1d95';
      ctx.beginPath();
      const ty = y - r - 22 + bob;
      ctx.moveTo(x - 11, ty - 10);
      ctx.lineTo(x + 11, ty - 10);
      ctx.lineTo(x, ty + 4);
      ctx.closePath();
      ctx.fill();
    }

    // halo de la bonne réponse (révélation)
    if (b.hlT > 0) {
      ctx.globalAlpha = Math.min(1, b.hlT) * b.alpha;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, y, r + 7 + (1 - b.hlT) * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = b.alpha;
    }

    // teinte rouge en cas d'erreur
    if (b.wrongT > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${0.45 * b.wrongT})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // badge numéro (aide clavier)
    if (this.mode === 'game' && b.phase === 'idle') {
      const br = Math.max(10, r * 0.19);
      const bx = x - r * 0.66;
      const by = y - r * 0.66;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = `800 ${Math.round(br * 1.15)}px "Nunito", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(b.i + 1), bx, by + 1);
    }

    // texte de la réponse (taille auto-ajustée)
    const maxWidth = r * 1.72;
    let px = Math.round(r * 0.52);
    ctx.font = `800 ${px}px "Baloo 2", "Nunito", sans-serif`;
    while (px > 12 && ctx.measureText(b.label).width > maxWidth) {
      px -= 1;
      ctx.font = `800 ${px}px "Baloo 2", "Nunito", sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, px * 0.16);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(30, 27, 75, 0.3)';
    ctx.strokeText(b.label, x, y + px * 0.04);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.label, x, y + px * 0.04);

    ctx.globalAlpha = 1;
  }

  private drawParticles(): void {
    const { ctx } = this;
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 2.6, p.size, p.size / 1.3);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawRings(): void {
    const { ctx } = this;
    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawFloats(): void {
    const { ctx } = this;
    for (const f of this.floats) {
      const a = Math.min(1, f.life * 2);
      const scale = f.life > 0.86 ? 1 + (f.life - 0.86) * 3 : 1;
      ctx.globalAlpha = a;
      ctx.font = `800 ${Math.round(f.size * scale)}px "Baloo 2", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(76, 29, 149, 0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}
