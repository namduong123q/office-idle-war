// Art hookup manifest: maps game ids to sprite folders under /sprites/ and
// selects poses from simulation state. Final art drops into
// public/sprites/<folder>/<pose>.webp and Vite's sprite index automatically
// activates them on dev/build; characters without files on disk fall back
// cleanly to procedural/vector placeholders with zero 404 requests.

import { AVAILABLE_SPRITE_POSES } from './spriteIndex.generated';
import { hasSpritePose, resolveSpritePose } from './spriteManifest';
import { getCanvasSpritePlacement } from './spriteMetrics';

export type SpritePose =
  | 'avatar'
  | 'portrait'
  | 'full-body'
  | 'office-facing-left'
  | 'arena-turned-180'
  | 'attack-start'
  | 'attack-end'
  | 'skill-start'
  | 'skill-end'
  | 'stunned'
  | 'death-1'
  | 'death-2';

export const ALL_POSES: SpritePose[] = [
  'avatar',
  'portrait',
  'full-body',
  'office-facing-left',
  'arena-turned-180',
  'attack-start',
  'attack-end',
  'skill-start',
  'skill-end',
  'stunned',
  'death-1',
  'death-2',
];

// Hero id → canonical roster-24 sprite folder.
export const HERO_SPRITE_FOLDER: Record<string, string> = {
  gate_keeper: 'gate-keeper',
  iron_gate: 'iron-gate',
  gate_latch: 'gate-latch',
  warm_heart: 'warm-heart',
  iron_stapler: 'stamp-master',
  visitor_badge: 'visitor-badge',
  ledger_witch: 'ledger-witch',
  little_safe: 'little-safe',
  pocket_calculator: 'pocket-calculator',
  tea_lady: 'team-spirit',
  swivel_chair: 'swivel-chair',
  first_aid_kit: 'first-aid-kit',
  magma_fist: 'deal-closer',
  silent_blade: 'telesales',
  sale_sign: 'sale-sign',
  pixel_oracle: 'code-wizard',
  network_cable: 'network-cable',
  cooling_fan: 'cooling-fan',
  color_rain: 'viral-queen',
  cold_ruler: 'strategist',
  billboard: 'billboard',
  steel_umbrella: 'truong-ve-si',
  aegis_director: 'shadow-executive',
  tea_cart: 'tea-cart',
  // Rebuild 07/12/2026: characters #1–#15 (art in public/sprites/char-NN/).
  'char-01': 'char-01',
  'char-02': 'char-02',
  'char-03': 'char-03',
  'char-04': 'char-04',
  'char-05': 'char-05',
  'char-06': 'char-06',
  'char-07': 'char-07',
  'char-08': 'char-08',
  'char-09': 'char-09',
  'char-10': 'char-10',
  'char-11': 'char-11',
  'char-12': 'char-12',
  'char-13': 'char-13',
  'char-14': 'char-14',
  'char-15': 'char-15',
};

// Enemy type → sprite folder. Types without art (team_leader,
// red_tape_officer, tunnel_auditor, copycat_auditor) use the placeholder.
export const ENEMY_SPRITE_FOLDER: Record<string, string> = {
  tax_officer: 'tax-officer',
  tax_sprinter: 'sprinter',
  senior_inspector: 'senior-inspector',
  stamp_officer: 'stamp-officer',
  audit_drone: 'drone-operator',
  undercover_auditor: 'undercover-auditor',
  audit_robot: 'audit-robot',
  chief_inspector: 'chief-inspector',
  demolition_auditor: 'shredder-golem',
};

export const PET_SPRITE_FOLDER: Record<string, string> = {
  biscuit: 'office-cat',
};

// Asset base: '/' in the hosted build, './' in the offline demo build
// (vite --base=./) so textures also resolve when index.html is opened
// straight from disk.
export const ASSET_BASE: string = (import.meta as any).env?.BASE_URL ?? '/';
export function assetUrl(path: string): string {
  return path.startsWith('/') ? ASSET_BASE + path.slice(1) : path;
}

export function spritePath(folder: string, pose: SpritePose): string {
  return assetUrl(`/sprites/${folder}/${pose}.webp`);
}

export function resolveAvailablePose(folder: string | null | undefined, pose: SpritePose): SpritePose | null {
  if (!folder) return null;
  return resolveSpritePose(folder, pose) as SpritePose | null;
}

export function availableSpritePath(folder: string | null | undefined, pose: SpritePose): string | null {
  const actual = resolveAvailablePose(folder, pose);
  return folder && actual ? spritePath(folder, actual) : null;
}

export function heroSpritePath(heroId: string, pose: SpritePose): string | null {
  return availableSpritePath(HERO_SPRITE_FOLDER[heroId], pose);
}

export function enemySpritePath(enemyType: string, pose: SpritePose): string | null {
  return availableSpritePath(ENEMY_SPRITE_FOLDER[enemyType], pose);
}

export function petSpritePath(petId: string, pose: SpritePose = 'full-body'): string | null {
  return availableSpritePath(PET_SPRITE_FOLDER[petId], pose);
}

// Avatar rule (owner, 3 Dec): every avatar/profile slot shows the close-up
// face crop (avatar.webp, derived from portrait.webp) — never the
// full-body standing art. full-body is only for the room stage + battles.
export function heroAvatarPath(heroId: string): string | null {
  const folder = HERO_SPRITE_FOLDER[heroId];
  return folder && hasSpritePose(folder, 'avatar') ? spritePath(folder, 'avatar') : null;
}

// Rebuild 07/12/2026: intro strip for characters #1–#15 — the 6-frame
// intro.webp shipped with the character art (public/characters/char-NN/).
// No display name is attached to the motion; the strip is shown as-is.
export function heroIntroStripPath(heroId: string): string | null {
  const folder = HERO_SPRITE_FOLDER[heroId];
  if (!folder || !/^char-\d{2}$/.test(folder)) return null;
  return assetUrl(`/characters//intro.webp`);
}

// Phase 2 (07/12/2026): eye position of each rebuilt character,
// measured by eye from the idle-1 face sheet (frame 512x512, feet
// y=451). Fractions of the room display height: dx = horizontal
// offset of the visible (left) eye from the sprite centre, dy =
// height of the eye above the feet. The procedural blink line in
// CharacterView is drawn at (dx*h, -dy*h). The old generic factor
// (-0.08h, -0.66h) was calibrated for the old 1024x1200 sprites and
// lands ~15 screen px too high on these strips (on the brow, not
// the eye) — measured 07/12/2026 via the blink-burst QC probe.
export const CHAR_EYE: Record<string, { dx: number; dy: number }> = {
  'char-01': { dx: -0.12, dy: 0.51 },
  'char-02': { dx: -0.07, dy: 0.56 },
  'char-03': { dx: -0.03, dy: 0.54 },
  'char-04': { dx: 0.03, dy: 0.54 }, // winks in the art; open eye is right
  'char-05': { dx: -0.06, dy: 0.56 },
  'char-06': { dx: -0.07, dy: 0.52 },
  'char-07': { dx: -0.06, dy: 0.52 },
  'char-08': { dx: -0.08, dy: 0.51 },
  'char-09': { dx: -0.08, dy: 0.49 },
  'char-10': { dx: -0.06, dy: 0.42 }, // eyes already closed in the art
  'char-11': { dx: -0.12, dy: 0.39 },
  'char-12': { dx: -0.05, dy: 0.36 },
  'char-13': { dx: -0.09, dy: 0.35 },
  'char-14': { dx: -0.06, dy: 0.41 },
  'char-15': { dx: -0.05, dy: 0.41 },
};

// Phase 2 (07/12/2026): per-frame motion poses for characters #1–#15 —
// the 6-frame strips (idle/celebrate/intro) split into
// public/sprites/char-NN/<action>-<1..6>.webp (see
// scripts/split-char-strips.py). Returns null when the frame is not
// in the sprite index, so callers fall back to the static pose.
// No display name is attached to any motion (owner rule).
export function heroMotionFramePath(
  heroId: string,
  action: 'idle' | 'intro' | 'celebrate',
  frame: number
): string | null {
  const folder = HERO_SPRITE_FOLDER[heroId];
  if (!folder || !/^char-\d{2}$/.test(folder)) return null;
  const pose = `${action}-${frame}`;
  return hasSpritePose(folder, pose) ? `sprites/${folder}/${pose}.webp` : null;
}

// Frame-set heroes (10/12/2026, owner order): hero #1 ships a full
// hand-drawn frame set — idle (v5 pose + blink frame), one attack
// cycle split into 10 frames, walk cycle 8 frames per direction
// (separate art, never mirrored), hurt 4, stun 4, celebrate 6.
// No intro. Renderers pick frames from this table; other heroes
// keep the legacy pose/motion-strip paths until their sets land.
export type HeroFrameAction = 'idle' | 'attack' | 'attack-l' | 'walk-r' | 'walk-l' | 'hurt' | 'stun' | 'celebrate';
export const HERO_FRAME_COUNTS: Readonly<Record<string, Readonly<Record<HeroFrameAction, number>>>> = {
  'char-01': { idle: 2, attack: 10, 'attack-l': 10, 'walk-r': 8, 'walk-l': 8, hurt: 4, stun: 4, celebrate: 6 },
};
export function hasHeroFrameSet(heroId: string): boolean {
  return Boolean(HERO_FRAME_COUNTS[heroId]);
}
/** Frame texture path (public-relative, no leading slash) or null.
 *  Returned unconditionally for frame-set heroes: the files ship
 *  with the code, and a stale sprite index must not blank them. */
export function heroFramePath(heroId: string, action: HeroFrameAction, frame: number): string | null {
  const counts = HERO_FRAME_COUNTS[heroId];
  const folder = HERO_SPRITE_FOLDER[heroId];
  if (!counts || !folder) return null;
  const f = Math.max(1, Math.min(counts[action], Math.round(frame)));
  return `sprites/${folder}/${action}-${f}.webp`;
}

export function enemyAvatarPath(enemyType: string): string | null {
  const folder = ENEMY_SPRITE_FOLDER[enemyType];
  return folder && hasSpritePose(folder, 'avatar') ? spritePath(folder, 'avatar') : null;
}

// ---- Image cache / loader ----
const imageCache = new Map<string, HTMLImageElement>();
const failedPaths = new Set<string>();

export function getSpriteImage(path: string): HTMLImageElement | null {
  if (failedPaths.has(path)) return null;
  let img = imageCache.get(path);
  if (!img) {
    img = new Image();
    img.src = assetUrl(path);
    img.onerror = () => {
      // Transient load failures (slow network, aborted request) must not
      // blank a character for the whole session: forget the failure after
      // a short cooldown so a later draw retries the load.
      failedPaths.add(path);
      imageCache.delete(path);
      window.setTimeout(() => failedPaths.delete(path), 8000);
    };
    imageCache.set(path, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getStandingSpriteImageForSlug(slug: string): HTMLImageElement | null {
  if (hasSpritePose(slug, 'full-body')) {
    const img = getSpriteImage(spritePath(slug, 'full-body'));
    if (img) return img;
  }
  if (hasSpritePose(slug, 'office-facing-left')) {
    const img = getSpriteImage(spritePath(slug, 'office-facing-left'));
    if (img) return img;
  }
  if (hasSpritePose(slug, 'arena-turned-180')) {
    const img = getSpriteImage(spritePath(slug, 'arena-turned-180'));
    if (img) return img;
  }
  return null;
}

export function preloadSprites(): void {
  const folders = new Set([
    ...Object.values(HERO_SPRITE_FOLDER),
    ...Object.values(ENEMY_SPRITE_FOLDER),
    ...Object.values(PET_SPRITE_FOLDER),
  ]);
  for (const folder of folders) {
    const poses = AVAILABLE_SPRITE_POSES[folder];
    if (!poses) continue;
    for (const pose of poses) {
      getSpriteImage(spritePath(folder, pose as SpritePose));
    }
  }
}

// Fallback canvas geometry when pixel alpha cannot be inspected.
export const SPRITE_CANVAS_H = 1200;
export const SPRITE_FEET_Y = 1160;

// Draw a sprite anchored at the bottom-center of its alpha bounding box on (x, baselineY),
// scaled by the character's standing silhouette height (`targetHeightPx`).
// Returns false when art is unavailable (caller draws procedural placeholder).
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  path: string | null,
  x: number,
  baselineY: number,
  targetHeightPx: number,
  flip = false,
  alpha = 1
): boolean {
  if (!path) return false;
  const img = getSpriteImage(path);
  if (!img) return false;
  const { anchorX, anchorY, drawW, drawH } = getCanvasSpritePlacement(
    img,
    targetHeightPx,
    path,
    getStandingSpriteImageForSlug
  );
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.translate(Math.round(x), baselineY);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -anchorX * drawW, -anchorY * drawH, drawW, drawH);
  ctx.restore();
  return true;
}

// Pose selection from simulation state (shared by all renderers).
export interface PoseState {
  knockedOut?: boolean;
  dying?: boolean;
  stunned?: boolean;
  casting?: boolean;
  attacking?: boolean;
  attackPhase?: number; // 0..1 progress of the attack window
  castPhase?: number;
  arena?: boolean; // Arena facing (180°-turned art, never mirrored)
}

export function selectPose(s: PoseState): SpritePose {
  if (s.dying) return 'death-2';
  if (s.knockedOut) return 'death-1';
  if (s.stunned) return 'stunned';
  if (s.casting) return (s.castPhase ?? 0) < 0.5 ? 'skill-start' : 'skill-end';
  if (s.attacking) return (s.attackPhase ?? 0) < 0.5 ? 'attack-start' : 'attack-end';
  if (s.arena) return 'arena-turned-180';
  return 'office-facing-left';
}
