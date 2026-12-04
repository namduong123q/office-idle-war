// MannequinCharacterView: plugs the articulated mannequin renderer into
// the CharacterView seam (container + setState + update) used by the
// Pixi rooms stage. Actors whose sprite folder has a mannequin rig set
// (gate-keeper, code-wizard) render as skinned mannequins; every other
// actor delegates to SpriteCharacterView unchanged, so the stage can
// swap the factory with no other changes.
//
// The stage owns placement, bars and the contact shadow (drawn by
// PixiRooms), so the mannequin's own shadow stays off here. Clip choice
// derives from the same pose name the sprite path uses
// (artManifest.selectPose), keeping both renderers in sync.

import { BitmapText, Container, Graphics } from 'pixi.js';
import {
  SpriteCharacterView,
  type CharacterView,
  type CharacterViewState,
} from '../CharacterView';
import { FLOAT_FONT, bitmapFontsReady } from '../bitmapFont';
import { MannequinCharacter } from './MannequinCharacter';
import type { RigClipName } from './types';

/** Sprite folders with a mannequin rig set, and their basic attack clip. */
const MANNEQUIN_ATTACK: Record<string, RigClipName> = {
  'gate-keeper': 'attackMelee',
  'code-wizard': 'attackMagic',
  'iron-gate': 'attackMelee',
  'warm-heart': 'attackMagic',
  'team-spirit': 'attackMagic',
  'stamp-master': 'attackMelee',
  'deal-closer': 'attackMelee',
  'ledger-witch': 'attackMagic',
};

function mixColor(a: number, b: number, k: number): number {
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * k);
  return (r << 16) | (g << 8) | bl;
}

export class MannequinCharacterView implements CharacterView {
  container = new Container();
  private fallback = new SpriteCharacterView();
  private mannequin: MannequinCharacter | null = null;
  private mannequinActive = false;

  get bodyReady(): boolean {
    if (this.mannequinActive && this.mannequin?.bodyVisible) return true;
    return this.fallback.bodyReady;
  }
  private slug: string | null = null;
  private pill = new Container();
  private pillBg = new Graphics();
  private pillText: BitmapText | null = null;
  private state: CharacterViewState | null = null;
  private destroyed = false;
  private lastX: number | null = null;
  private walkPhase = 0;
  private hitTimer = 0;
  private lastHeightPx = 0;

  constructor() {
    this.pill.addChild(this.pillBg);
    this.pill.visible = false;
    this.container.addChild(this.fallback.container, this.pill);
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

  private ensureMannequin(slug: string, seed: number): MannequinCharacter {
    if (!this.mannequin || this.slug !== slug) {
      if (this.mannequin) {
        this.container.removeChild(this.mannequin.container);
        this.mannequin.destroy();
      }
      this.slug = slug;
      this.mannequin = new MannequinCharacter(slug, { shadow: false, seed });
      this.container.addChildAt(this.mannequin.container, 0);
      void this.mannequin.load();
    }
    return this.mannequin;
  }

  setState(s: CharacterViewState): void {
    this.state = s;
    this.container.alpha = s.alpha;
    const m = s.textureName ? /^sprites\/([^/]+)\/(.+)\.webp$/.exec(s.textureName) : null;
    const slug = m?.[1] ?? null;
    const pose = m?.[2] ?? '';

    if (!slug || !(slug in MANNEQUIN_ATTACK)) {
      // No mannequin rig for this actor yet: sprite path unchanged.
      this.mannequinActive = false;
      if (this.mannequin) this.mannequin.container.visible = false;
      this.fallback.container.visible = true;
      this.fallback.setState(s);
      this.pill.visible = false;
      return;
    }

    this.mannequinActive = true;
    const mq = this.ensureMannequin(slug, s.seed);
    // Rig textures load asynchronously: until the first direction
    // set is drawable, keep the sprite/placeholder fallback on
    // stage so the actor always has a body above its shadow.
    if (!mq.bodyVisible) {
      mq.container.visible = false;
      this.fallback.container.visible = true;
      this.fallback.setState(s);
      this.pill.visible = false;
      return;
    }
    this.fallback.container.visible = false;
    mq.container.visible = true;

    let clip: RigClipName;
    if (s.knockedOut || pose.startsWith('death')) clip = 'death';
    else if (pose === 'stunned') clip = 'stun';
    else if (s.casting || pose.startsWith('skill')) clip = 'skill';
    else if (pose.startsWith('attack')) clip = MANNEQUIN_ATTACK[slug];
    else if (s.moving) clip = 'walk';
    else clip = 'idle';

    // Office-facing art faces left; flip / arena art faces right.
    mq.setFacing(pose === 'arena-turned-180' || s.flip ? 0 : 180);
    if (s.heightPx !== this.lastHeightPx) {
      this.lastHeightPx = s.heightPx;
      mq.setHeightPx(s.heightPx);
    }
    if (s.hitFlash && this.hitTimer <= 0) this.hitTimer = 0.18;
    mq.setState({
      clip,
      hpRatio: s.hpRatio,
      seed: s.seed,
      walkPhase: this.walkPhase,
      speed: s.moving ? 70 : 0,
      hitPhase: this.hitTimer > 0 ? 0.15 : undefined,
    });
    mq.setDepthLane(Math.max(0, Math.min(1, 1 - s.haze / 0.65)));
    // Same lamp-warmth + haze tint blend as the sprite view.
    mq.setTint(mixColor(
      mixColor(0xffffff, 0xffe2b8, Math.min(1, s.lightBoost) * 0.65),
      0xcfc4e8,
      Math.min(1, s.haze) * 0.45
    ));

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

  update(dt: number, time: number): void {
    if (this.destroyed) return;
    const dtMs = dt <= 0.5 ? dt * 1000 : dt;
    // Tie gait phase to distance travelled (stage moves the container).
    const x = this.container.x;
    if (this.lastX !== null && this.state?.moving) {
      const stride = Math.max(24, this.lastHeightPx * 0.55);
      this.walkPhase += (Math.abs(x - this.lastX) / stride) * Math.PI;
    }
    this.lastX = x;
    if (this.hitTimer > 0) this.hitTimer -= dtMs / 1000;
    // Swap the loading fallback out the frame the rig becomes
    // drawable, even if no setState lands between load and update.
    if (
      this.mannequinActive &&
      this.mannequin &&
      !this.mannequin.container.visible &&
      this.mannequin.bodyVisible
    ) {
      this.fallback.container.visible = false;
      this.mannequin.container.visible = true;
    }
    if (this.mannequin && this.mannequin.container.visible) {
      this.mannequin.update(dtMs);
    }
    if (this.fallback.container.visible) {
      this.fallback.update(dt, time);
    }
    if (this.pill.visible) {
      const ps = 1 + Math.sin(time * 10) * 0.04;
      this.pill.scale.set(ps, ps);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.fallback.destroy();
    if (this.mannequin) this.mannequin.destroy();
    this.container.destroy({ children: true });
  }
}
