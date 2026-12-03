// Pixi rendering of the existing VfxSystem state (vfx.ts). The system
// itself — particle physics, trauma/shake, hit-stop, coin flight — is
// untouched; this module only draws its state on the GPU:
//   particles  → one ParticleContainer (single glyph-sheet texture)
//   slashes    → crescent sprites (signature color + white core)
//   rings      → one Graphics (smooth round-capped strokes)
//   coins      → coin sprites flying to the HUD corner
//   afterimages→ tinted character sprites (dash ghosts)
//   flash      → full-stage tint quad
// Chuẩn nét: crescents/rings use smooth curves and thick clean strokes.

import { Container, Graphics, Particle, ParticleContainer, Sprite } from 'pixi.js';
import { Afterimage, CoinFx, Particle as VfxParticle, RingFx, SlashFx, VfxSystem, easeOutCubic } from '../vfx';
import { GlyphKind, glyphForParticle, glyphTexture, hexToNumber } from './particleTextures';
import { getTexture } from './atlas';
import { SpritePose } from '../artManifest';

const MAX_PARTICLES = 340;

interface SlashView {
  outer: Sprite;
  core: Sprite;
}

export class PixiVfxRenderer {
  /** Rings + afterimages (drawn behind units). */
  behind = new Container();
  /** Particles, slashes, coins (drawn in front of units). */
  front = new Container();
  /** Full-stage flash quad (topmost). */
  flashLayer = new Container();

  private particleContainer: ParticleContainer;
  private particlePool: Particle[] = [];
  private ringGraphics = new Graphics();
  private flashGraphics = new Graphics();
  private slashPool: SlashView[] = [];
  private coinPool: Sprite[] = [];
  private ghostPool: Sprite[] = [];
  private stageW = 960;
  private stageH = 440;

  constructor() {
    this.particleContainer = new ParticleContainer({
      dynamicProperties: { position: true, rotation: true, vertex: true, color: true, uvs: true },
    });
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = new Particle({ texture: glyphTexture('spark'), x: -9999, y: -9999, anchorX: 0.5, anchorY: 0.5 });
      p.alpha = 0;
      this.particlePool.push(p);
      this.particleContainer.addParticle(p);
    }
    this.behind.addChild(this.ringGraphics);
    this.front.addChild(this.particleContainer);
    this.flashLayer.addChild(this.flashGraphics);
  }

  setStageSize(w: number, h: number): void {
    this.stageW = w;
    this.stageH = h;
  }

  private slashView(i: number): SlashView {
    let v = this.slashPool[i];
    if (!v) {
      const outer = new Sprite(glyphTexture('crescent'));
      const core = new Sprite(glyphTexture('crescent'));
      outer.anchor.set(0.5);
      core.anchor.set(0.5);
      core.tint = 0xffffff;
      core.alpha = 0.85;
      this.front.addChild(outer, core);
      v = { outer, core };
      this.slashPool[i] = v;
    }
    return v;
  }

  private coinView(i: number): Sprite {
    let s = this.coinPool[i];
    if (!s) {
      s = new Sprite(glyphTexture('coin'));
      s.anchor.set(0.5);
      s.tint = 0xffd23f;
      this.front.addChild(s);
      this.coinPool[i] = s;
    }
    return s;
  }

  private ghostView(i: number): Sprite {
    let s = this.ghostPool[i];
    if (!s) {
      s = new Sprite();
      s.anchor.set(0.5, 1160 / 1200);
      this.behind.addChild(s);
      this.ghostPool[i] = s;
    }
    return s;
  }

  /** Sync all Pixi objects from the VfxSystem state (call once per frame). */
  sync(vfx: VfxSystem): void {
    this.syncParticles(vfx.particles);
    this.syncSlashes(vfx.slashes);
    this.syncRings(vfx.rings);
    this.syncCoins(vfx.coins);
    this.syncGhosts(vfx.afterimages);
    this.syncFlash(vfx);
  }

  private syncParticles(particles: VfxParticle[]): void {
    let idx = 0;
    for (const p of particles) {
      if (idx >= MAX_PARTICLES) break;
      if (p.delay && p.delay > 0) continue;
      const view = this.particlePool[idx++];
      const t = p.life / p.maxLife;
      const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
      const kind = glyphForParticle(p.kind, p.tex);
      view.texture = glyphTexture(kind);
      view.x = p.x;
      view.y = p.y;
      view.alpha = alpha;
      view.tint = hexToNumber(p.color);
      // Glyph cell is 96px with the shape ~70px across; particle size in
      // the Canvas2D system is a radius-ish unit — match its footprint.
      const scale = (p.size * 2.1) / 70;
      if (kind === 'spark') {
        // Streak aligned to velocity.
        view.rotation = Math.atan2(p.vy, p.vx);
        view.scaleX = scale * 1.6;
        view.scaleY = scale;
      } else if (kind === 'coin') {
        view.rotation = 0;
        view.scaleX = scale * (Math.abs(Math.cos(p.rot * 2)) * 0.8 + 0.2);
        view.scaleY = scale;
      } else {
        view.rotation = p.rot;
        view.scaleX = scale;
        view.scaleY = scale;
      }
    }
    for (; idx < MAX_PARTICLES; idx++) {
      const view = this.particlePool[idx];
      if (view.alpha !== 0) view.alpha = 0;
      view.x = -9999;
      view.y = -9999;
    }
  }

  private syncSlashes(slashes: SlashFx[]): void {
    slashes.forEach((s, i) => {
      const v = this.slashView(i);
      const t = s.age / s.dur;
      const grow = easeOutCubic(Math.min(1, t * 2.2));
      const R = (s.big ? 88 : 64) * grow;
      const alpha = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
      const rot = s.angle + (t - 0.5) * 0.5;
      const scale = (R * 2) / 96;
      for (const [sprite, k] of [[v.outer, 1], [v.core, 0.78]] as const) {
        sprite.visible = true;
        sprite.position.set(s.x, s.y);
        sprite.rotation = rot;
        sprite.scale.set(scale * k * s.dir, scale * k);
        sprite.alpha = alpha * (sprite === v.core ? 0.85 : 1);
      }
      v.outer.tint = hexToNumber(s.color);
    });
    for (let i = slashes.length; i < this.slashPool.length; i++) {
      this.slashPool[i].outer.visible = false;
      this.slashPool[i].core.visible = false;
    }
  }

  private syncRings(rings: RingFx[]): void {
    const g = this.ringGraphics;
    g.clear();
    for (const r of rings) {
      if (r.age < 0) continue;
      const t = r.age / r.dur;
      const rad = r.maxR * easeOutCubic(t);
      if (rad <= 0) continue;
      const alpha = (1 - t) * 0.85;
      const width = Math.max(1.2, r.width * (1 - t * 0.6));
      g.ellipse(r.x, r.y, rad, r.flat ? rad * 0.32 : rad).stroke({
        color: hexToNumber(r.color),
        width,
        alpha,
        cap: 'round',
        join: 'round',
      });
    }
  }

  private syncCoins(coins: CoinFx[]): void {
    coins.forEach((c, i) => {
      const s = this.coinView(i);
      s.visible = true;
      s.position.set(c.x, c.y);
      const wob = Math.abs(Math.cos(c.age * 12)) * 0.7 + 0.25;
      s.scale.set((15 / 70) * wob * 2, (15 / 70) * 2);
    });
    for (let i = coins.length; i < this.coinPool.length; i++) this.coinPool[i].visible = false;
  }

  private syncGhosts(afterimages: Afterimage[]): void {
    afterimages.forEach((a, i) => {
      const s = this.ghostView(i);
      const alpha = 0.45 * (1 - a.age / a.dur);
      if (!a.path || alpha <= 0.02) {
        s.visible = false;
        return;
      }
      // Path form: /sprites/<folder>/<pose>.webp
      const m = /\/sprites\/([^/]+)\/([^/.]+)\.webp$/.exec(a.path);
      if (!m) {
        s.visible = false;
        return;
      }
      const folder = m[1];
      const pose = m[2] as SpritePose;
      const tex = getTexture(`sprites/${folder}/${pose}.webp`);
      if (!tex) {
        // atlas miss: afterimage skipped this frame
        s.visible = false;
        return;
      }
      s.texture = tex;
      s.visible = true;
      s.position.set(a.x, a.y);
      const scale = a.h / 0.842 / tex.height;
      s.scale.set(scale * (a.flip ? -1 : 1), scale);
      s.tint = hexToNumber(a.tint);
      s.alpha = alpha;
    });
    for (let i = afterimages.length; i < this.ghostPool.length; i++) this.ghostPool[i].visible = false;
  }

  private syncFlash(vfx: VfxSystem): void {
    const g = this.flashGraphics;
    g.clear();
    if (vfx.time < vfx.flashUntil) {
      const remain = vfx.flashUntil - vfx.time;
      g.rect(0, 0, this.stageW, this.stageH).fill({
        color: hexToNumber(vfx.flashColor),
        alpha: Math.min(0.4, remain * 3),
      });
    }
  }

  destroy(): void {
    this.behind.destroy({ children: true });
    this.front.destroy({ children: true });
    this.flashLayer.destroy({ children: true });
  }
}

export type { GlyphKind };
