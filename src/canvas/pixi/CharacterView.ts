// CharacterView: the seam between the Pixi rooms stage and character
// renderers. The stage owns placement (feet point, depth order, bars);
// a CharacterView owns how one actor looks and animates.
//
// SpriteCharacterView (this file) is the current implementation: atlas
// pose sprites with a clean vector placeholder while art loads / when a
// hero has no sprite folder yet. The mannequin team plugs its
// articulated MannequinCharacter in behind this same interface —
// container + setState + update — without touching the stage.

import { BitmapText, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { HeroAppearance } from '../../types/game';
import { resolveAvailablePose, type SpritePose } from '../artManifest';
import {
  DEFAULT_FEET_ANCHOR_Y,
  DEFAULT_STANDING_RATIO,
  getPixiSpritePlacement,
  parseSpriteSlugPose,
} from '../spriteMetrics';
import { getTexture, loadTextureLoose } from './atlas';
import { FLOAT_FONT, bitmapFontsReady } from './bitmapFont';

/** Sprite canvases are 1024x1200 (downscaled in atlas) with the ground
 *  line at y=1160; visible standing height is ~84.2% of canvas height. */
export const FEET_ANCHOR_Y = DEFAULT_FEET_ANCHOR_Y;
export const STANDING_RATIO = DEFAULT_STANDING_RATIO;

export interface CharacterViewState {
  /** Atlas frame name, e.g. "sprites/gate-keeper/office-facing-left.webp". */
  textureName: string | null;
  flip: boolean;
  /** Standing height in world px. */
  heightPx: number;
  hpRatio: number;
  manaRatio: number;
  stacks: number;
  hitFlash: boolean;
  casting: boolean;
  knockedOut: boolean;
  moving: boolean;
  alpha: number;
  seed: number;
  /** Skill name shown in a pill above the caster; null hides it. */
  skillLabel: string | null;
  /** Brief eye-blink cue (~120ms every ~3.4s, same cadence as the
   *  Canvas2D renderer): the stage sets this only while the actor is
   *  idling, never mid-attack/cast. */
  blinking?: boolean;
  /** Optional eye position for the blink cue, as fractions of
   *  heightPx (dx from centre, dy above the feet). When absent the
   *  legacy (-0.08h, -0.66h) calibrated for the old 1024x1200
   *  sprites is used. */
  blinkDx?: number;
  blinkDy?: number;
  /** True while the body texture is a frame of a hand-drawn motion
   *  strip (idle/intro/celebrate for characters #1-#15): the strip
   *  already carries the breathing, so the procedural breath/sway
   *  in update() is skipped to avoid double-breathing. */
  isMotionStrip?: boolean;
  isSpecialty: boolean;
  /** Warm lamp light reaching this actor, 0..1 (nearer lamp = brighter). */
  lightBoost: number;
  /** Distance haze for back floor lanes, 0..1 (farther = paler). */
  haze: number;
  // Placeholder-art inputs (used until / unless sprite art is present).
  appearance?: HeroAppearance;
  role?: string;
  isEnemy?: boolean;
  suitColor?: string;
  accentColor?: string;
  isElite?: boolean;
  isBoss?: boolean;
}

export interface CharacterView {
  /** Origin is the actor's feet point on the floor. */
  container: Container;
  /** True once a body (sprite, mannequin mesh or vector placeholder)
   *  is actually on stage. Stages must not draw the contact shadow,
   *  bars or caster ring before this flips — a shadow with no body
   *  reads as an orphan ellipse on the floor. */
  readonly bodyReady: boolean;
  setState(s: CharacterViewState): void;
  update(dt: number, time: number): void;
  destroy(): void;
}

const INK = 0x09040f;

function hex(css: string | undefined, fallback: number): number {
  if (!css) return fallback;
  const n = parseInt(css.replace('#', ''), 16);
  return Number.isNaN(n) ? fallback : n;
}

function mixColor(a: number, b: number, k: number): number {
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * k);
  return (r << 16) | (g << 8) | bl;
}

function resolveStandingTexture(slug: string): Texture | null {
  return (
    getTexture(`sprites/${slug}/full-body.webp`) ??
    getTexture(`sprites/${slug}/office-facing-left.webp`) ??
    getTexture(`sprites/${slug}/arena-turned-180.webp`)
  );
}

function resolveTextureName(textureName: string | null): string | null {
  if (!textureName) return null;
  const parsed = parseSpriteSlugPose(textureName);
  if (!parsed) return textureName;
  // Hand-drawn frame-set poses (attack-1..10, walk-r-1..8, ...) ship
  // with the code; a stale generated index must not blank them.
  if (/^(attack(-l)?|walk-[rl]|hurt|stun|celebrate|idle)-\d+$/.test(parsed.pose)) return textureName;
  const actual = resolveAvailablePose(parsed.slug, parsed.pose as SpritePose);
  return actual ? `sprites/${parsed.slug}/${actual}.webp` : null;
}

/** Scale that makes a sprite texture stand `heightPx` tall using its alpha bbox. */
export function spriteScaleFor(
  tex: Texture,
  heightPx: number,
  frameName?: string | null
): number {
  return getPixiSpritePlacement(tex, heightPx, frameName, resolveStandingTexture).scale;
}

// ---------------------------------------------------------------------------
// Vector placeholder character: bold clean outlines, flat colour, soft cel
// shadow — matches the locked Dungeon line standard (no wobbly ink).
// Drawn facing right in a ~110px-tall local space, feet at y=0.
// ---------------------------------------------------------------------------

function drawPlaceholderStaff(g: Graphics, a: HeroAppearance, role: string | undefined): void {
  const skin = hex(a.skin, 0xf3c09a);
  const hair = hex(a.hair, 0x2a1842);
  const shirt = hex(a.shirt, 0x38bdf8);
  const pants = hex(a.pants, 0x1b142e);
  const stroke = { width: 3, color: INK, alpha: 1 };

  // Legs + shoes
  g.roundRect(-13, -26, 10, 24, 4).fill(pants).stroke(stroke);
  g.roundRect(3, -26, 10, 24, 4).fill(pants).stroke(stroke);
  g.roundRect(-15, -5, 14, 6, 3).fill(0x1f2937).stroke(stroke);
  g.roundRect(2, -5, 14, 6, 3).fill(0x1f2937).stroke(stroke);
  // Torso (trapezoid, smooth corners) + cel shadow on the far side
  g.moveTo(-20, -28).lineTo(-16, -58).quadraticCurveTo(0, -63, 16, -58).lineTo(20, -28)
    .quadraticCurveTo(0, -24, -20, -28).fill(shirt).stroke(stroke);
  g.moveTo(-20, -28).lineTo(-16, -58).quadraticCurveTo(-8, -60, -6, -58).lineTo(-8, -28)
    .quadraticCurveTo(-14, -26, -20, -28).fill({ color: 0x000000, alpha: 0.18 });
  // Role prop (front hand)
  if (a.deskItem === 'shield' || role === 'tank') {
    g.roundRect(12, -62, 17, 38, 6).fill(0x38bdf8).stroke(stroke);
    g.roundRect(16, -56, 9, 26, 4).fill(0xe0f2fe);
  } else if (a.deskItem === 'tea' || role === 'support') {
    g.roundRect(13, -48, 18, 15, 5).fill(0xffd23f).stroke(stroke);
    g.circle(24, -58, 5).fill(0xec4899).stroke(stroke);
  } else if (role === 'assassin' || a.deskItem === 'blade') {
    g.roundRect(13, -58, 18, 28, 5).fill(0xdc2626).stroke(stroke);
    g.roundRect(17, -66, 10, 9, 3).fill(0x991b1b).stroke(stroke);
  } else {
    g.roundRect(14, -52, 15, 12, 4).fill(0xfffdf7).stroke(stroke);
  }
  // Head + hair + face (side profile facing right)
  g.roundRect(-17, -92, 34, 32, 9).fill(skin).stroke(stroke);
  g.roundRect(-19, -98, 38, 13, 6).fill(hair).stroke(stroke);
  g.roundRect(-19, -92, 9, 22, 4).fill(hair);
  g.roundRect(15, -80, 6, 8, 3).fill(skin).stroke(stroke); // nose
  g.roundRect(3, -82, 8, 8, 3).fill(0xfffdf7).stroke({ width: 2, color: INK });
  g.circle(8, -78, 2.2).fill(INK);
  g.roundRect(8, -70, 7, 3, 1.5).fill(INK); // mouth
  if (a.hat === 'crown') {
    g.moveTo(-13, -98).lineTo(-13, -110).lineTo(-6, -102).lineTo(0, -112).lineTo(6, -102)
      .lineTo(13, -110).lineTo(13, -98).closePath().fill(0xffd23f).stroke(stroke);
  }
}

function drawPlaceholderEnemy(
  g: Graphics,
  suitColor: string | undefined,
  accentColor: string | undefined,
  isElite: boolean,
  isBoss: boolean
): void {
  const suit = hex(suitColor, 0x3b4859);
  const accent = hex(accentColor, 0xe5483c);
  const stroke = { width: 3, color: INK, alpha: 1 };
  if (isElite) {
    g.ellipse(0, -56, 34, 58).stroke({ width: 3, color: 0xffd23f });
  }
  g.roundRect(-14, -28, 11, 26, 4).fill(0x0f172a).stroke(stroke);
  g.roundRect(3, -28, 11, 26, 4).fill(0x0f172a).stroke(stroke);
  g.roundRect(-23, -64, 46, 38, 8).fill(suit).stroke(stroke);
  g.moveTo(-23, -64).lineTo(-11, -64).lineTo(-11, -26).lineTo(-23, -26).closePath()
    .fill({ color: 0x000000, alpha: 0.2 });
  g.roundRect(4, -62, 8, 24, 3).fill(accent); // tie
  g.roundRect(19, -48, 20, 16, 4).fill(0x78350f).stroke(stroke); // briefcase
  g.roundRect(-15, -94, 30, 31, 8).fill(0xf3c09a).stroke(stroke);
  g.roundRect(-16, -98, 32, 10, 5).fill(0x1f2937).stroke(stroke); // hair
  g.roundRect(-1, -84, 16, 9, 4).fill(INK); // shades
  g.roundRect(3, -81, 9, 3.4, 1.6).fill(0xef4444);
  g.roundRect(13, -75, 6, 7, 3).fill(0xf3c09a).stroke(stroke); // nose
  g.roundRect(5, -69, 7, 2.6, 1.3).fill(INK); // mouth
  if (isBoss) {
    g.moveTo(-14, -96).lineTo(-14, -108).lineTo(-7, -100).lineTo(0, -110).lineTo(7, -100)
      .lineTo(14, -108).lineTo(14, -96).closePath().fill(0xffd23f).stroke(stroke);
  }
}

// ---------------------------------------------------------------------------
// SpriteCharacterView
// ---------------------------------------------------------------------------

const DEFAULT_APPEARANCE: HeroAppearance = {
  skin: '#F3C09A',
  hair: '#2A1842',
  hairStyle: 'short',
  shirt: '#38BDF8',
  pants: '#1B142E',
  chair: '#334155',
  deskItem: 'inkwell',
};

export class SpriteCharacterView implements CharacterView {
  container = new Container();
  private body = new Container();
  private sprite: Sprite | null = null;
  private flashSprite: Sprite | null = null;
  private placeholder = new Graphics();
  private placeholderKey = '';
  private placeholderDrawn = false;
  private spriteReady = false;

  get bodyReady(): boolean {
    return (
      (this.spriteReady && this.sprite !== null && this.sprite.visible) ||
      (this.placeholder.visible && this.placeholderDrawn)
    );
  }
  private pill = new Container();
  private pillBg = new Graphics();
  private pillText: BitmapText | null = null;
  /** Eye-blink cue line, drawn once centred at the origin and
   *  positioned over the eye in update() (same approximation as
   *  the Canvas2D renderer: eye ~0.66 * height above the feet,
   *  ~0.08 * height toward the facing side). */
  private blinkG = new Graphics();
  private state: CharacterViewState | null = null;
  private textureToken = 0;
  private currentTextureName: string | null = null;
  private loadingTextureName: string | null = null;
  private failedTextures = new Set<string>();
  private destroyed = false;

  constructor() {
    this.pill.addChild(this.pillBg);
    this.pill.visible = false;
    this.blinkG
      .moveTo(-3.5, 0)
      .lineTo(3.5, 0)
      .stroke({ width: 2, color: INK });
    this.blinkG.visible = false;
    this.body.addChild(this.placeholder, this.blinkG);
    this.container.addChild(this.body, this.pill);
  }

  private ensurePillText(): BitmapText | null {
    if (!bitmapFontsReady()) return null;
    if (!this.pillText) {
      this.pillText = new BitmapText({
        text: '',
        style: { fontFamily: FLOAT_FONT, fontSize: 10.6 },
      });
      this.pillText.anchor.set(0.5, 0.5);
      this.pillText.tint = 0xffd23f;
      this.pill.addChild(this.pillText);
    }
    return this.pillText;
  }

  private hideAllBodies(): void {
    this.placeholder.visible = false;
    this.blinkG.visible = false;
    if (this.sprite) this.sprite.visible = false;
    if (this.flashSprite) this.flashSprite.visible = false;
    this.spriteReady = false;
  }

  private showPlaceholder(): void {
    this.spriteReady = false;
    if (this.sprite) this.sprite.visible = false;
    if (this.flashSprite) this.flashSprite.visible = false;
    this.placeholder.visible = true;
    this.refreshPlaceholder();
  }

  private applyTexture(tex: Texture, name: string): void {
    this.currentTextureName = name;
    this.loadingTextureName = null;
    if (!this.sprite) {
      this.sprite = new Sprite(tex);
      this.flashSprite = new Sprite(tex);
      this.sprite.roundPixels = true;
      this.flashSprite.roundPixels = true;
      this.flashSprite.blendMode = 'add';
      this.flashSprite.visible = false;
      this.body.addChild(this.sprite, this.flashSprite);
    } else {
      this.sprite.texture = tex;
      if (this.flashSprite) this.flashSprite.texture = tex;
    }
    this.placeholder.visible = false;
    this.sprite.visible = true;
    this.spriteReady = true;
    this.layoutSprite();
  }

  private layoutSprite(): void {
    if (!this.sprite || !this.state) return;
    const placement = getPixiSpritePlacement(
      this.sprite.texture,
      this.state.heightPx,
      this.currentTextureName,
      resolveStandingTexture
    );
    this.sprite.anchor.set(placement.anchorX, placement.anchorY);
    if (this.flashSprite) {
      this.flashSprite.anchor.set(placement.anchorX, placement.anchorY);
    }
    const flipX = this.state.flip ? -placement.scale : placement.scale;
    this.sprite.scale.set(flipX, placement.scale);
    if (this.flashSprite) this.flashSprite.scale.set(flipX, placement.scale);
  }

  private refreshPlaceholder(): void {
    const st = this.state;
    if (!st) return;
    const key = st.isEnemy
      ? `e|${st.suitColor}|${st.accentColor}|${st.isElite}|${st.isBoss}`
      : `s|${JSON.stringify(st.appearance ?? {})}|${st.role ?? ''}`;
    if (key !== this.placeholderKey) {
      this.placeholderKey = key;
      const g = this.placeholder;
      g.clear();
      // Always draw a body: actors without appearance data (pets,
      // unmapped heroes) still get the vector placeholder, so the
      // stage never shows a contact shadow with nothing above it.
      if (st.isEnemy) {
        drawPlaceholderEnemy(g, st.suitColor, st.accentColor, !!st.isElite, !!st.isBoss);
      } else {
        drawPlaceholderStaff(g, st.appearance ?? DEFAULT_APPEARANCE, st.role);
      }
      this.placeholderDrawn = true;
    }
    // Placeholder art is ~110px tall; scale (and flip) to the
    // requested height every frame — height changes on cast.
    const k = st.heightPx / 110;
    this.placeholder.scale.set(st.flip ? -k : k, k);
  }

  setState(s: CharacterViewState): void {
    this.state = s;
    this.container.alpha = s.alpha;

    const resolvedName = resolveTextureName(s.textureName);
    if (resolvedName && !this.failedTextures.has(resolvedName)) {
      if (resolvedName !== this.currentTextureName) {
        const tex = getTexture(resolvedName);
        if (tex) {
          this.textureToken++;
          this.applyTexture(tex, resolvedName);
        } else if (this.loadingTextureName !== resolvedName) {
          const token = ++this.textureToken;
          this.loadingTextureName = resolvedName;
          if (!this.spriteReady) {
            // Keep bodyReady false while the initial texture is loading so
            // stages never render an orphan contact shadow on the floor.
            this.hideAllBodies();
          }
          void loadTextureLoose(resolvedName).then((t) => {
            if (this.destroyed || token !== this.textureToken) return;
            this.loadingTextureName = null;
            if (t) {
              this.applyTexture(t, resolvedName);
            } else {
              this.failedTextures.add(resolvedName);
              this.currentTextureName = null;
              this.showPlaceholder();
            }
          });
        }
      } else if (this.spriteReady) {
        this.layoutSprite();
      }
    } else {
      this.textureToken++;
      this.loadingTextureName = null;
      this.currentTextureName = null;
      this.showPlaceholder();
    }

    if (this.placeholder.visible) {
      this.refreshPlaceholder();
    }

    // Skill pill (specialty star is drawn by the stage, like the bars)
    const pillText = s.skillLabel ? this.ensurePillText() : null;
    if (s.skillLabel && pillText) {
      if (pillText.text !== s.skillLabel) {
        pillText.text = s.skillLabel;
        const w = pillText.width + 16;
        this.pillBg.clear();
        this.pillBg.roundRect(-w / 2, -10, w, 20, 10)
          .fill({ color: 0x09040f, alpha: 0.88 })
          .stroke({ width: 1.6, color: 0xffd23f });
      }
      this.pill.visible = true;
      this.pill.y = -s.heightPx - 34;
    } else {
      this.pill.visible = false;
    }
  }

  update(_dt: number, time: number): void {
    const s = this.state;
    if (!s) return;
    const seed = s.seed;
    let bob = 0;
    let sway = 0;
    let breath = 1;
    if (!s.knockedOut) {
      // Idle breathing scales the body from the feet point so the
      // feet stay planted on the floor lane; only the walk gait
      // lifts the body (docs/room-floor-wall.md). Motion strips
      // (idle/intro/celebrate) already carry their own breathing,
      // so the procedural breath/sway is skipped for them.
      bob = s.moving ? -Math.abs(Math.sin(time * 9 + seed)) * 3 : 0;
      if (!s.isMotionStrip) {
        breath = s.moving ? 1 : 1 + Math.sin(time * 2.1 + seed) * 0.012;
        sway = s.moving ? Math.sin(time * 9 + seed) * 0.03 : Math.sin(time * 1.7 + seed) * 0.012;
      }
    }
    this.body.y = Math.round(bob); // integer px (stepped pixel motion)
    this.body.rotation = s.knockedOut && !this.sprite ? (s.flip ? 1.15 : -1.15) : sway;
    const castPulse = s.casting && !s.knockedOut ? 1 + Math.sin(time * 14 + seed) * 0.02 : 1;
    this.body.scale.set(castPulse, castPulse * breath);
    if (this.flashSprite) {
      // Hit flash only: a permanent additive overlay would break sprite
      // batching for every actor. Lamp warmth rides the tint instead,
      // and the stage's radial glow sprites add the actual light.
      this.flashSprite.visible = s.hitFlash;
      this.flashSprite.alpha = 0.75;
    }
    // Warm lamp cast (nearer lamp = more amber) + distance haze
    // (back lanes pale toward the wall haze colour), one tint.
    const tint = mixColor(
      mixColor(0xffffff, 0xffe2b8, Math.min(1, s.lightBoost) * 0.65),
      0xcfc4e8,
      Math.min(1, s.haze) * 0.45
    );
    if (this.sprite) this.sprite.tint = tint;
    this.placeholder.tint = tint;
    // Eye-blink cue: a short dark line over the eye, shown only
    // while the stage flags blinking (idle, ~120ms every ~3.4s).
    // Hidden while knocked out or while a static pose is showing
    // (the line belongs to the motion-strip idle, not to combat).
    if (s.blinking && !s.knockedOut && s.isMotionStrip && this.spriteReady) {
      const h = s.heightPx;
      const dx = s.blinkDx ?? (s.flip ? 0.08 : -0.08);
      const dy = s.blinkDy ?? 0.66;
      this.blinkG.position.set(dx * h, -dy * h);
      this.blinkG.visible = true;
      // The sprite is added to `body` after blinkG in the display
      // list, so bring the cue to the front or it hides behind the
      // face (caught by the blink-burst QC probe, 07/12/2026).
      this.body.addChild(this.blinkG);
    } else {
      this.blinkG.visible = false;
    }
    if (this.pill.visible) {
      const ps = 1 + Math.sin(time * 10) * 0.04;
      this.pill.scale.set(ps, ps);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.textureToken++;
    this.container.destroy({ children: true });
  }
}

// The stage factory lives in ./createCharacterView.ts (it imports
// MannequinCharacterView, which imports SpriteCharacterView from here;
// keeping the factory here would form an import cycle).
