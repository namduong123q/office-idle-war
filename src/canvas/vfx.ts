// ---------------------------------------------------------------------------
// VFX system — code-drawn battle effects + game feel (no Gemini dependency).
//
// Implements Chu's effect conventions from the skill sheet:
//   melee basic  = white crescent-moon slash arc (non-Rare: signature color)
//   Rare ranged  = water-drop splash bursting on contact
//   healing      = green plus signs around the chest + green numbers
//   stun         = spiral eyes (sprite) + ring of stars and birds overhead
//   damage nums  = yellow on enemies, red on staff, big orange on crit
//   shield       = white segment on the red HP bar + bubble that ripples
//   healed part  = green-to-red segment on the HP bar
// Per-hero signature effects: Team Spirit multi-point star burst (white
// basic / red bigger skill), Stamp Master paper trail, Ledger Witch coin
// rain, Warm Heart bell wave + pink hearts.
//
// Game-feel techniques follow the research report (research-animation/
// REPORT.md): anticipation -> contact -> hit-stop -> flash -> knockback ->
// floating numbers; trauma^2 screen shake with directional kick; squash &
// stretch with volume preservation; particle pool capped for phones.
// Particle textures: Kenney Particle Pack (CC0) under /vfx/, tinted at
// runtime; everything degrades gracefully to code-drawn shapes.
// ---------------------------------------------------------------------------

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number;
  size: number; color: string;
  kind: 'spark' | 'plus' | 'star' | 'heart' | 'coin' | 'paper' | 'dust' | 'drop' | 'tex' | 'shard' | 'ring-dot' | 'note';
  tex?: string;
  grav: number; drag: number;
  rot: number; vr: number;
  grow?: number;
  toX?: number; toY?: number; // homing (coins to HUD)
  delay?: number;
}

export interface SlashFx {
  x: number; y: number; dir: 1 | -1; color: string;
  age: number; dur: number; big: boolean; angle: number;
}

export interface RingFx {
  x: number; y: number; maxR: number; color: string;
  age: number; dur: number; width: number; flat?: boolean;
}

export interface Afterimage {
  path: string | null; x: number; y: number; h: number;
  flip: boolean; age: number; dur: number; tint: string;
}

export interface CoinFx {
  x: number; y: number; vx: number; vy: number;
  age: number; state: 'burst' | 'fly'; value: number;
}

const MAX_PARTICLES = 320;

// ---- Kenney texture cache (CC0) -------------------------------------------
const texCache = new Map<string, HTMLImageElement>();
const texFailed = new Set<string>();
export function getVfxTex(name: string): HTMLImageElement | null {
  if (texFailed.has(name)) return null;
  let img = texCache.get(name);
  if (!img) {
    img = new Image();
    img.src = `${(import.meta as any).env?.BASE_URL ?? '/'}vfx/${name}.png`;
    img.onerror = () => texFailed.add(name);
    texCache.set(name, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

// Tinted draw: Kenney textures are white — tint via offscreen cache.
const tintCache = new Map<string, HTMLCanvasElement>();
function tintedTex(name: string, color: string): HTMLCanvasElement | null {
  const key = `${name}|${color}`;
  const hit = tintCache.get(key);
  if (hit) return hit;
  const img = getVfxTex(name);
  if (!img) return null;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d');
  if (!g) return null;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  tintCache.set(key, c);
  return c;
}

// ---- easing ---------------------------------------------------------------
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const easeInQuad = (t: number) => t * t;

// ---- VFX state -------------------------------------------------------------
export class VfxSystem {
  particles: Particle[] = [];
  slashes: SlashFx[] = [];
  rings: RingFx[] = [];
  afterimages: Afterimage[] = [];
  coins: CoinFx[] = [];
  trauma = 0;
  kickX = 0; kickY = 0;
  hitStopUntil = 0; // battle-time freeze for units (particles keep running)
  flashUntil = 0; flashColor = '#FFFFFF';
  zoomPulseUntil = 0; zoomPulseAmt = 0;
  time = 0;

  reset() {
    this.particles.length = 0; this.slashes.length = 0; this.rings.length = 0;
    this.afterimages.length = 0; this.coins.length = 0;
    this.trauma = 0; this.kickX = 0; this.kickY = 0; this.hitStopUntil = 0;
    this.flashUntil = 0; this.zoomPulseUntil = 0; this.time = 0;
  }

  addTrauma(amt: number, dirX = 0, dirY = 0) {
    this.trauma = Math.min(1, this.trauma + amt);
    this.kickX += dirX * amt * 10;
    this.kickY += dirY * amt * 6;
  }

  hitStop(now: number, sec: number) {
    this.hitStopUntil = Math.max(this.hitStopUntil, now + sec);
  }

  flash(now: number, color: string, sec = 0.12) {
    this.flashUntil = now + sec; this.flashColor = color;
  }

  zoomPulse(now: number, amt: number, sec = 0.35) {
    this.zoomPulseUntil = now + sec; this.zoomPulseAmt = amt;
  }

  shakeOffset(): { x: number; y: number; zoom: number } {
    const s = this.trauma * this.trauma;
    const t = this.time * 60;
    const x = (Math.sin(t * 1.7) + Math.sin(t * 2.3) * 0.6) * 9 * s + this.kickX * s * 2;
    const y = (Math.cos(t * 1.9) + Math.sin(t * 2.7) * 0.6) * 6 * s + this.kickY * s * 2;
    let zoom = 1;
    if (this.time < this.zoomPulseUntil) {
      const remain = this.zoomPulseUntil - this.time;
      zoom = 1 + this.zoomPulseAmt * Math.min(1, remain / 0.35);
    }
    return { x, y, zoom };
  }

  private push(p: Particle) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.splice(0, this.particles.length - MAX_PARTICLES + 1);
    // Characters are large now — scale effect particles to match.
    p.size *= 1.55;
    p.vx *= 1.3;
    p.vy *= 1.3;
    this.particles.push(p);
  }

  burst(x: number, y: number, n: number, opts: Partial<Particle> & { speed?: number; spread?: number; baseAngle?: number } = {}) {
    const speed = opts.speed ?? 120;
    const spread = opts.spread ?? Math.PI * 2;
    const base = opts.baseAngle ?? 0;
    for (let i = 0; i < n; i++) {
      const a = base + (Math.random() - 0.5) * spread;
      const sp = speed * (0.4 + Math.random() * 0.9);
      this.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.vy ?? 0),
        life: 0, maxLife: opts.maxLife ?? 0.45 + Math.random() * 0.3,
        size: opts.size ?? 5 + Math.random() * 5,
        color: opts.color ?? '#FFD23F',
        kind: opts.kind ?? 'spark',
        tex: opts.tex,
        grav: opts.grav ?? 260, drag: opts.drag ?? 0.9,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 10,
        grow: opts.grow,
        delay: opts.delay ? Math.random() * opts.delay : 0,
      });
    }
  }

  // ---- signature effects ---------------------------------------------------

  slash(x: number, y: number, dir: 1 | -1, color: string, big = false) {
    this.slashes.push({ x, y, dir, color, age: 0, dur: big ? 0.26 : 0.19, big, angle: (Math.random() - 0.5) * 0.5 });
    this.burst(x + dir * 14, y, big ? 8 : 5, { color: '#FFF7D6', speed: 150, size: 4, maxLife: 0.3 });
  }

  hitSpark(x: number, y: number, color = '#FFE27A', n = 7) {
    this.burst(x, y, n, { color, speed: 170, size: 4.5, maxLife: 0.32, kind: 'spark' });
    this.burst(x, y, 3, { color: '#FFFFFF', speed: 90, size: 6, maxLife: 0.2, tex: 'spark_01', kind: 'tex', grav: 0 });
  }

  waterSplash(x: number, y: number) {
    // Rare ranged basic: water drop bursting on contact (Chu's convention).
    this.burst(x, y, 9, { color: '#7DD3FC', speed: 130, size: 5, maxLife: 0.4, kind: 'drop', grav: 340 });
    this.burst(x, y, 4, { color: '#E0F2FE', speed: 70, size: 3.5, maxLife: 0.3, kind: 'drop', grav: 200 });
    this.rings.push({ x, y, maxR: 26, color: '#7DD3FC', age: 0, dur: 0.3, width: 3 });
  }

  healFx(x: number, chestY: number, groundY: number) {
    // Green plus signs rising around the chest + soft ring at feet.
    for (let i = 0; i < 7; i++) {
      this.push({
        x: x + (Math.random() - 0.5) * 44, y: chestY + (Math.random() - 0.5) * 26,
        vx: (Math.random() - 0.5) * 14, vy: -46 - Math.random() * 30,
        life: 0, maxLife: 0.7 + Math.random() * 0.4, size: 7 + Math.random() * 5,
        color: '#4ADE80', kind: 'plus', grav: -30, drag: 0.98,
        rot: 0, vr: 0, delay: Math.random() * 0.25,
      });
    }
    this.rings.push({ x, y: groundY, maxR: 34, color: '#4ADE80', age: 0, dur: 0.45, width: 3, flat: true });
  }

  hearts(x: number, y: number, n = 5) {
    for (let i = 0; i < n; i++) {
      this.push({
        x: x + (Math.random() - 0.5) * 40, y,
        vx: (Math.random() - 0.5) * 30, vy: -60 - Math.random() * 40,
        life: 0, maxLife: 0.9, size: 8 + Math.random() * 5,
        color: '#F9A8D4', kind: 'heart', grav: -40, drag: 0.97,
        rot: (Math.random() - 0.5) * 0.6, vr: (Math.random() - 0.5) * 2,
        delay: Math.random() * 0.2,
      });
    }
  }

  starBurst(x: number, y: number, color: string, big = false) {
    // Team Spirit: multi-pointed star/bomb explosion (white basic, red skill).
    const n = big ? 14 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      this.push({
        x, y, vx: Math.cos(a) * (big ? 190 : 130), vy: Math.sin(a) * (big ? 190 : 130),
        life: 0, maxLife: 0.4, size: big ? 11 : 8, color, kind: 'star',
        grav: 60, drag: 0.92, rot: a, vr: 6,
      });
    }
    this.rings.push({ x, y, maxR: big ? 60 : 38, color, age: 0, dur: 0.3, width: 4 });
  }

  paperTrail(x: number, y: number, dir: 1 | -1) {
    for (let i = 0; i < 6; i++) {
      this.push({
        x: x - dir * i * 8, y: y + (Math.random() - 0.5) * 20,
        vx: -dir * (30 + Math.random() * 40), vy: -20 + Math.random() * 30,
        life: 0, maxLife: 0.55, size: 7 + Math.random() * 4,
        color: '#F8FAFC', kind: 'paper', grav: 120, drag: 0.94,
        rot: Math.random() * 3, vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  coinRain(cx: number, groundY: number, width: number, n = 16) {
    for (let i = 0; i < n; i++) {
      this.push({
        x: cx + (Math.random() - 0.5) * width, y: groundY - 190 - Math.random() * 60,
        vx: (Math.random() - 0.5) * 24, vy: 40 + Math.random() * 60,
        life: 0, maxLife: 0.85, size: 6 + Math.random() * 3,
        color: '#FFD23F', kind: 'coin', grav: 420, drag: 0.99,
        rot: Math.random() * 3, vr: 9, delay: Math.random() * 0.3,
      });
    }
  }

  bellWave(x: number, y: number, maxR: number) {
    this.rings.push({ x, y, maxR, color: '#FDE68A', age: 0, dur: 0.55, width: 5 });
    this.rings.push({ x, y, maxR: maxR * 0.7, color: '#F59E0B', age: -0.08, dur: 0.5, width: 3 });
    this.burst(x, y, 8, { color: '#FDE68A', speed: 120, size: 5, maxLife: 0.5, kind: 'note', grav: -20 });
  }

  castCharge(x: number, y: number, color: string) {
    // Particles sucked inward before the cast release.
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 46 + Math.random() * 22;
      this.push({
        x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.7,
        vx: -Math.cos(a) * 190, vy: -Math.sin(a) * 130,
        life: 0, maxLife: 0.28, size: 4 + Math.random() * 3,
        color, kind: 'tex', tex: 'magic_01', grav: 0, drag: 0.9,
        rot: 0, vr: 0,
      });
    }
  }

  castRelease(x: number, y: number, color: string, radius: number) {
    this.rings.push({ x, y, maxR: Math.max(40, radius), color, age: 0, dur: 0.4, width: 5 });
    this.burst(x, y, 12, { color, speed: 210, size: 5, maxLife: 0.4, kind: 'spark' });
  }

  shieldBreak(x: number, y: number) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.push({
        x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160 - 30,
        life: 0, maxLife: 0.5, size: 6 + Math.random() * 4,
        color: '#E2E8F0', kind: 'shard', grav: 300, drag: 0.95,
        rot: a, vr: 8,
      });
    }
    this.rings.push({ x, y, maxR: 46, color: '#E2E8F0', age: 0, dur: 0.35, width: 3 });
  }

  deathBurst(x: number, groundY: number, color: string) {
    this.burst(x, groundY - 40, 10, { color, speed: 150, size: 5, maxLife: 0.5, kind: 'spark' });
    this.dust(x, groundY, 7);
  }

  dust(x: number, groundY: number, n = 5) {
    for (let i = 0; i < n; i++) {
      this.push({
        x: x + (Math.random() - 0.5) * 30, y: groundY - 2,
        vx: (Math.random() - 0.5) * 60, vy: -14 - Math.random() * 22,
        life: 0, maxLife: 0.5 + Math.random() * 0.3, size: 9 + Math.random() * 8,
        color: '#C9B18C', kind: 'tex', tex: 'smoke_01', grav: -16, drag: 0.94,
        rot: Math.random() * 3, vr: 1, grow: 26,
      });
    }
  }

  spawnCoins(x: number, y: number, n = 5) {
    for (let i = 0; i < n; i++) {
      this.coins.push({
        x, y, vx: (Math.random() - 0.5) * 190, vy: -190 - Math.random() * 110,
        age: 0, state: 'burst', value: 0,
      });
    }
  }

  afterimage(path: string | null, x: number, y: number, h: number, flip: boolean, tint: string) {
    this.afterimages.push({ path, x, y, h, flip, age: 0, dur: 0.3, tint });
    if (this.afterimages.length > 24) this.afterimages.splice(0, this.afterimages.length - 24);
  }

  // ---- update ----------------------------------------------------------------
  update(dt: number) {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    this.kickX *= Math.pow(0.001, dt); this.kickY *= Math.pow(0.001, dt);
    const ps = this.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      if (p.delay && p.delay > 0) { p.delay -= dt; continue; }
      p.life += dt;
      if (p.life >= p.maxLife) { ps.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.grow) p.size += p.grow * dt;
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].age += dt;
      if (this.slashes[i].age >= this.slashes[i].dur) this.slashes.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].age += dt;
      if (this.rings[i].age >= this.rings[i].dur) this.rings.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].age += dt;
      if (this.afterimages[i].age >= this.afterimages[i].dur) this.afterimages.splice(i, 1);
    }
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += dt;
      if (c.state === 'burst') {
        c.vy += 620 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.age > 0.55) c.state = 'fly';
      } else {
        // Fly to the money counter (top-left of the stage).
        const tx = 60, ty = 26;
        const dx = tx - c.x, dy = ty - c.y;
        const dist = Math.hypot(dx, dy) || 1;
        const sp = 240 + c.age * 900;
        c.x += (dx / dist) * sp * dt; c.y += (dy / dist) * sp * dt;
        if (dist < 26) this.coins.splice(i, 1);
      }
      if (c.age > 2.2) this.coins.splice(i, 1);
    }
  }

  // ---- draw ------------------------------------------------------------------
  drawBehind(ctx: CanvasRenderingContext2D) {
    // Rings + afterimages go behind units.
    for (const r of this.rings) {
      if (r.age < 0) continue;
      const t = r.age / r.dur;
      const rad = r.maxR * easeOutCubic(t);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * (1 - t * 0.6);
      ctx.beginPath();
      if (r.flat) ctx.ellipse(r.x, r.y, rad, rad * 0.32, 0, 0, Math.PI * 2);
      else ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawFront(ctx: CanvasRenderingContext2D, drawGhost?: (a: Afterimage, alpha: number) => void) {
    // Afterimages (tinted ghosts) under particles but over units' feet.
    if (drawGhost) {
      for (const a of this.afterimages) {
        const alpha = 0.45 * (1 - a.age / a.dur);
        if (alpha > 0.02) drawGhost(a, alpha);
      }
    }
    // Slashes: crescent-moon arcs.
    for (const s of this.slashes) {
      const t = s.age / s.dur;
      const grow = easeOutCubic(Math.min(1, t * 2.2));
      const R = (s.big ? 88 : 64) * grow;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.dir, 1);
      ctx.rotate(s.angle + (t - 0.5) * 0.5);
      ctx.globalAlpha = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
      // Crescent: outer arc minus inner arc.
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(0, 0, R, -1.15, 1.15);
      ctx.arc(R * 0.42, 0, R * 0.82, 1.0, -1.0, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.78, -0.95, 0.95);
      ctx.arc(R * 0.36, 0, R * 0.66, 0.82, -0.82, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Particles.
    for (const p of this.particles) {
      if (p.delay && p.delay > 0) continue;
      const t = p.life / p.maxLife;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const s = p.size;
      switch (p.kind) {
        case 'tex': {
          const c = p.tex ? tintedTex(p.tex, p.color) : null;
          if (c) ctx.drawImage(c, -s * 1.6, -s * 1.6, s * 3.2, s * 3.2);
          else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2); ctx.fill(); }
          break;
        }
        case 'plus': {
          ctx.fillStyle = p.color;
          const w = s * 0.34;
          ctx.fillRect(-w / 2, -s / 2, w, s);
          ctx.fillRect(-s / 2, -w / 2, s, w);
          break;
        }
        case 'star': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const r = i % 2 === 0 ? s : s * 0.45;
            const a = (i / 10) * Math.PI * 2;
            if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath(); ctx.fill();
          break;
        }
        case 'heart': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, s * 0.55);
          ctx.bezierCurveTo(-s, -s * 0.1, -s * 0.5, -s * 0.9, 0, -s * 0.35);
          ctx.bezierCurveTo(s * 0.5, -s * 0.9, s, -s * 0.1, 0, s * 0.55);
          ctx.fill();
          break;
        }
        case 'coin': {
          ctx.fillStyle = '#FFD23F';
          ctx.strokeStyle = '#B8860B';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.62 * Math.abs(Math.cos(p.rot * 2)) + 1.5, s * 0.72, 0, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          break;
        }
        case 'paper': {
          ctx.fillStyle = p.color;
          ctx.fillRect(-s / 2, -s * 0.36, s, s * 0.72);
          ctx.strokeStyle = 'rgba(100,116,139,0.8)';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(-s / 2, -s * 0.36, s, s * 0.72);
          break;
        }
        case 'drop': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.bezierCurveTo(s * 0.7, -s * 0.1, s * 0.55, s * 0.6, 0, s * 0.7);
          ctx.bezierCurveTo(-s * 0.55, s * 0.6, -s * 0.7, -s * 0.1, 0, -s);
          ctx.fill();
          break;
        }
        case 'shard': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(-s * 0.6, s * 0.4); ctx.lineTo(s * 0.6, s * 0.3); ctx.lineTo(0, -s * 0.7);
          ctx.closePath(); ctx.fill();
          break;
        }
        case 'note': {
          ctx.fillStyle = p.color;
          ctx.font = `bold ${Math.round(s * 2.2)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('♪', 0, s * 0.7);
          break;
        }
        default: { // spark: short radial streak
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.4, s * 0.32);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-p.vx * 0.045, -p.vy * 0.045);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // Coins flying to HUD.
    for (const c of this.coins) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = '#FFD23F';
      ctx.strokeStyle = '#B8860B';
      ctx.lineWidth = 1.6;
      const wob = Math.abs(Math.cos(c.age * 12)) * 5 + 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, wob, 7, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath();
      ctx.ellipse(-1.5, -2, 2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (this.time < this.flashUntil) {
      const remain = this.flashUntil - this.time;
      ctx.save();
      ctx.globalAlpha = Math.min(0.4, remain * 3);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
}

// Stun ring: stars + tiny birds circling the head (Chu's convention).
export function drawStunRing(ctx: CanvasRenderingContext2D, x: number, headY: number, time: number, seed: number) {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const a = time * 4.2 + seed + (i / 3) * Math.PI * 2;
    const px = x + Math.cos(a) * 22;
    const py = headY + Math.sin(a) * 6;
    const s = 5.5;
    ctx.fillStyle = '#FFD23F';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? s : s * 0.45;
      const aa = (k / 10) * Math.PI * 2 + a;
      if (k === 0) ctx.moveTo(px + Math.cos(aa) * r, py + Math.sin(aa) * r);
      else ctx.lineTo(px + Math.cos(aa) * r, py + Math.sin(aa) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Tiny bird (two arcs flapping).
  const ba = time * 4.2 + seed + Math.PI;
  const bx = x + Math.cos(ba) * 22;
  const by = headY + Math.sin(ba) * 6 - 2;
  const flap = Math.sin(time * 18 + seed) * 3;
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - 6, by + flap); ctx.quadraticCurveTo(bx - 2, by - 3, bx, by);
  ctx.quadraticCurveTo(bx + 2, by - 3, bx + 6, by + flap);
  ctx.stroke();
  ctx.restore();
}

// Status badges above the HP bar: tiny icon chips (slow snowflake,
// burn flame, shield) so states read without text.
export type StatusKind = 'slow' | 'burn' | 'shield' | 'poison';

export function drawStatusBadges(ctx: CanvasRenderingContext2D, cx: number, topY: number, kinds: StatusKind[], time: number) {
  if (kinds.length === 0) return;
  const S = 18;
  const gap = 3;
  const totalW = kinds.length * S + (kinds.length - 1) * gap;
  let x = cx - totalW / 2;
  const y = topY - S - 3;
  ctx.save();
  for (const kind of kinds) {
    // chip background
    ctx.fillStyle = 'rgba(18,8,31,0.85)';
    ctx.strokeStyle = '#09040F';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.rect(x, y, S, S);
    ctx.fill(); ctx.stroke();
    const cxp = x + S / 2;
    const cyp = y + S / 2;
    if (kind === 'slow') {
      ctx.strokeStyle = '#A9CBE4';
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(cxp - Math.cos(a) * 5, cyp - Math.sin(a) * 5);
        ctx.lineTo(cxp + Math.cos(a) * 5, cyp + Math.sin(a) * 5);
        ctx.stroke();
      }
      ctx.fillStyle = '#5B8DB8';
      ctx.beginPath(); ctx.arc(cxp, cyp, 1.7, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'burn') {
      const flick = Math.sin(time * 14 + cxp) * 0.8;
      ctx.fillStyle = '#D96B2B';
      ctx.strokeStyle = '#7E2A1E';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cxp, cyp - 5.5 - flick);
      ctx.quadraticCurveTo(cxp + 4.5, cyp - 1, cxp + 3.2, cyp + 3.5);
      ctx.quadraticCurveTo(cxp + 1.5, cyp + 5.5, cxp, cyp + 5.5);
      ctx.quadraticCurveTo(cxp - 1.5, cyp + 5.5, cxp - 3.2, cyp + 3.5);
      ctx.quadraticCurveTo(cxp - 4.5, cyp - 1, cxp, cyp - 5.5 - flick);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F5CE6B';
      ctx.beginPath(); ctx.arc(cxp, cyp + 2.2, 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'poison') {
      ctx.fillStyle = '#7FA653';
      ctx.strokeStyle = '#2F4517';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cxp, cyp - 5.5);
      ctx.quadraticCurveTo(cxp + 4.2, cyp + 0.5, cxp + 3, cyp + 3.6);
      ctx.quadraticCurveTo(cxp + 1.4, cyp + 5.5, cxp, cyp + 5.5);
      ctx.quadraticCurveTo(cxp - 1.4, cyp + 5.5, cxp - 3, cyp + 3.6);
      ctx.quadraticCurveTo(cxp - 4.2, cyp + 0.5, cxp, cyp - 5.5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#12070F';
      ctx.beginPath(); ctx.arc(cxp - 1.4, cyp + 2.4, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cxp + 1.4, cyp + 2.4, 0.9, 0, Math.PI * 2); ctx.fill();
    } else {
      // shield
      ctx.fillStyle = '#B9C9D6';
      ctx.strokeStyle = '#12070F';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cxp - 4.5, cyp - 5);
      ctx.lineTo(cxp + 4.5, cyp - 5);
      ctx.lineTo(cxp + 3.8, cyp + 1.5);
      ctx.lineTo(cxp, cyp + 5.5);
      ctx.lineTo(cxp - 3.8, cyp + 1.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#4E6175';
      ctx.beginPath();
      ctx.moveTo(cxp, cyp - 3.4); ctx.lineTo(cxp, cyp + 3.4);
      ctx.stroke();
    }
    x += S + gap;
  }
  ctx.restore();
}

// Shield bubble with ripple when hit.
export function drawShieldBubble(ctx: CanvasRenderingContext2D, x: number, cy: number, r: number, ripple: number, time: number) {
  ctx.save();
  const rr = r * (1 + ripple * 0.06 + Math.sin(time * 3) * 0.012);
  ctx.globalAlpha = 0.3 + ripple * 0.25;
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.ellipse(x, cy, rr * 0.72, rr, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(x - rr * 0.28, cy - rr * 0.45, rr * 0.16, rr * 0.3, -0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Signature color per hero for non-Rare slash / cast effects.
export function signatureColor(heroId: string | undefined, rarity: string | undefined, shirt?: string): string {
  if (!heroId || rarity === 'rare') return '#FFFFFF';
  const map: Record<string, string> = {
    tea_lady: '#F472B6',        // Team Spirit pink/red
    ledger_witch: '#F59E0B',    // gold coins
    color_rain: '#F472B6',      // Viral Queen pink
    pixel_oracle: '#22D3EE',    // Code Wizard cyan
    cold_ruler: '#A78BFA',      // Strategist violet
    iron_stapler: '#F8FAFC',    // Stamp Master paper white
    aegis_director: '#7C3AED',  // Shadow Executive violet
    magma_fist: '#FB923C',      // Deal Closer orange
    silent_blade: '#38BDF8',    // Telesales blue
    steel_umbrella: '#F87171',  // Chief Guard red-gold
  };
  return map[heroId] ?? shirt ?? '#FFD23F';
}
