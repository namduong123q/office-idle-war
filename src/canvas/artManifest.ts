// Art hookup manifest: maps game ids to sprite folders under /sprites/ and
// selects poses from simulation state. Gemini's final art drops into
// public/sprites/<folder>/<pose>.webp (1024×1200 transparent, feet anchored
// at y=1160) and every renderer picks it up through here — no other code
// changes needed. Until an image loads, renderers fall back to the
// procedural placeholder drawing (pixelSprites.ts / roomsRenderer.ts).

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

// Hero id → sprite folder. Chapter-1 cast (23 characters) has final art;
// heroes without a folder keep the procedural placeholder until their art
// batch lands — add one line here per finished character.
export const HERO_SPRITE_FOLDER: Record<string, string> = {
  gate_keeper: 'gate-keeper',
  iron_gate: 'iron-gate',
  warm_heart: 'warm-heart',
  ledger_witch: 'ledger-witch',
  pixel_oracle: 'code-wizard',
  iron_stapler: 'stamp-master',
  steel_umbrella: 'truong-ve-si',
  color_rain: 'viral-queen',
  cold_ruler: 'strategist',
  tea_lady: 'team-spirit',
  aegis_director: 'shadow-executive',
  magma_fist: 'deal-closer',
  silent_blade: 'telesales',
  // Roster-24 newcomers: folders reserved so Gemini art is picked up
  // automatically when it lands in public/sprites/<slug>/.
  gate_latch: 'gate-latch',
  visitor_badge: 'visitor-badge',
  little_safe: 'little-safe',
  pocket_calculator: 'pocket-calculator',
  swivel_chair: 'swivel-chair',
  first_aid_kit: 'first-aid-kit',
  sale_sign: 'sale-sign',
  network_cable: 'network-cable',
  cooling_fan: 'cooling-fan',
  billboard: 'billboard',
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

export function heroSpritePath(heroId: string, pose: SpritePose): string | null {
  const folder = HERO_SPRITE_FOLDER[heroId];
  return folder ? spritePath(folder, pose) : null;
}

export function enemySpritePath(enemyType: string, pose: SpritePose): string | null {
  const folder = ENEMY_SPRITE_FOLDER[enemyType];
  return folder ? spritePath(folder, pose) : null;
}

// Avatar rule (owner, 3 Dec): every avatar/profile slot shows the close-up
// face crop (avatar.webp, derived from portrait.webp) — never the
// full-body standing art. full-body is only for the room stage + battles.
export function heroAvatarPath(heroId: string): string | null {
  return heroSpritePath(heroId, 'avatar');
}

export function enemyAvatarPath(enemyType: string): string | null {
  return enemySpritePath(enemyType, 'avatar');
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
    img.onerror = () => failedPaths.add(path);
    imageCache.set(path, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadSprites(): void {
  const folders = [
    ...Object.values(HERO_SPRITE_FOLDER),
    ...Object.values(ENEMY_SPRITE_FOLDER),
    ...Object.values(PET_SPRITE_FOLDER),
  ];
  for (const folder of new Set(folders)) {
    for (const pose of ALL_POSES) getSpriteImage(spritePath(folder, pose));
  }
}

// Feet anchor: sprite canvas is 1024×1200 with the ground line at y=1160,
// so the visible character height is ~1000px of the 1200px canvas.
export const SPRITE_CANVAS_H = 1200;
export const SPRITE_FEET_Y = 1160;

// Draw a sprite anchored by its feet at (x, baselineY), scaled so the
// character is `targetHeightPx` tall. Returns false when art is unavailable
// (caller draws the procedural placeholder instead).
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
  const scale = targetHeightPx / (img.naturalHeight * 0.842); // standing height = targetHeightPx (sprite content ≈84.2% of canvas)
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  const feetOffset = (SPRITE_FEET_Y / SPRITE_CANVAS_H) * h;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(Math.round(x), 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, baselineY - feetOffset, w, h);
  } else {
    ctx.drawImage(img, Math.round(x) - w / 2, baselineY - feetOffset, w, h);
  }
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
