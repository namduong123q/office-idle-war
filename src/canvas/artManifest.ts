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
