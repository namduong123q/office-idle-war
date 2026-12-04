import { Rarity } from '../types/game';
import {
  ALL_POSES,
  BUNDLED_SPRITE_SLUGS,
  CharacterAnimState,
  SpritePose,
  getPoseAssetPath,
  getSlashColor,
  resolveSpriteSlug,
} from './spriteManifest';

const SPRITE_W = 1024;
const SPRITE_H = 1200;
const BASELINE_Y = 1160;
const OUTLINE_DARK = '#09040F';

interface CachedFrame {
  canvas: HTMLCanvasElement;
  whiteMask?: HTMLCanvasElement;
}

const frameCache = new Map<string, CachedFrame>();
const loadingKeys = new Set<string>();
let preloaded = false;

function buildWhiteSilhouette(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d');
  if (g) {
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

/**
 * Owner spec fix:
 * Telesales' full-body & office-facing-left (plus arena-turned-180) source PNGs
 * were cropped at the ankles/lower thighs at y=1160. Scale the upper figure cleanly
 * to 0.855 from y=155 and hand-ink matching tan cargo calves + laced sneakers
 * down to the shared y=1160 baseline so height, silhouette, and outline weight match.
 */
function buildTelesalesFixedFrame(
  img: HTMLImageElement,
  pose: 'full-body' | 'office-facing-left' | 'arena-turned-180'
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SPRITE_W;
  c.height = SPRITE_H;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const scale = 0.855;
  const drawW = Math.round(SPRITE_W * scale);
  const drawH = Math.round(SPRITE_H * scale);
  const drawX = Math.round((SPRITE_W - drawW) / 2);
  const drawY = 24;

  // Clip bottom 14px of original slightly ragged crop before drawing extension
  const srcCropH = SPRITE_H - 18;
  const dstCropH = Math.round(srcCropH * scale);
  ctx.drawImage(img, 0, 0, SPRITE_W, srcCropH, drawX, drawY, drawW, dstCropH);

  const pantsFill = '#BBA174';
  const pantsShadow = '#8E754B';
  const shoeUpper = '#4B392C';
  const shoeHighlight = '#6B5442';
  const shoeSole = '#C7C9CE';

  const drawCalfAndSneaker = (
    hipX: number,
    topY: number,
    footX: number,
    shoeDir: 'left' | 'right' | 'front-left' | 'front-right',
    widthTop: number,
    widthBot: number
  ) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const ankleY = BASELINE_Y - 52;
    // Lower cargo trouser leg
    ctx.beginPath();
    ctx.moveTo(hipX - widthTop / 2, topY);
    ctx.lineTo(hipX + widthTop / 2, topY);
    ctx.quadraticCurveTo(
      hipX + widthBot * 0.56,
      (topY + ankleY) * 0.5,
      footX + widthBot / 2,
      ankleY
    );
    ctx.lineTo(footX - widthBot / 2, ankleY);
    ctx.quadraticCurveTo(
      hipX - widthBot * 0.54,
      (topY + ankleY) * 0.5,
      hipX - widthTop / 2,
      topY
    );
    ctx.closePath();
    ctx.fillStyle = pantsFill;
    ctx.fill();

    // Cel-shade shadow on back edge of pant leg
    ctx.save();
    ctx.clip();
    ctx.fillStyle = pantsShadow;
    if (shoeDir === 'right' || shoeDir === 'front-right') {
      ctx.fillRect(footX - widthTop, topY, widthTop * 0.42, ankleY - topY + 10);
    } else {
      ctx.fillRect(footX + widthBot * 0.14, topY, widthTop * 0.55, ankleY - topY + 10);
    }
    // Trouser cuff crease
    ctx.strokeStyle = '#140C10';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(footX - widthBot * 0.36, ankleY - 14);
    ctx.quadraticCurveTo(footX, ankleY - 8, footX + widthBot * 0.36, ankleY - 14);
    ctx.stroke();
    ctx.restore();

    // Thick hand-inked trouser outline (side edges, keeping top seam blended)
    ctx.strokeStyle = '#140C10';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(hipX - widthTop / 2, topY + 4);
    ctx.quadraticCurveTo(
      hipX - widthBot * 0.54,
      (topY + ankleY) * 0.5,
      footX - widthBot / 2,
      ankleY
    );
    ctx.lineTo(footX + widthBot / 2, ankleY);
    ctx.quadraticCurveTo(
      hipX + widthBot * 0.56,
      (topY + ankleY) * 0.5,
      hipX + widthTop / 2,
      topY + 4
    );
    ctx.stroke();

    // Sneaker
    const soleTop = BASELINE_Y - 14;
    const toeX =
      shoeDir === 'left'
        ? footX - 66
        : shoeDir === 'right'
        ? footX + 66
        : shoeDir === 'front-left'
        ? footX - 42
        : footX + 42;
    const heelX =
      shoeDir === 'left'
        ? footX + 34
        : shoeDir === 'right'
        ? footX - 34
        : shoeDir === 'front-left'
        ? footX + 32
        : footX - 32;

    const minX = Math.min(toeX, heelX);
    const maxX = Math.max(toeX, heelX);

    // Upper leather body
    ctx.beginPath();
    ctx.moveTo(heelX, ankleY - 4);
    ctx.lineTo(footX + (shoeDir === 'left' ? -18 : shoeDir === 'right' ? 18 : 0), ankleY + 10);
    ctx.quadraticCurveTo(toeX, ankleY + 16, toeX, soleTop);
    ctx.lineTo(heelX, soleTop);
    ctx.closePath();
    ctx.fillStyle = shoeUpper;
    ctx.fill();

    // Toe highlight
    ctx.fillStyle = shoeHighlight;
    ctx.beginPath();
    ctx.ellipse(
      (toeX + footX) * 0.5,
      ankleY + 24,
      Math.abs(toeX - footX) * 0.4,
      10,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.strokeStyle = '#140C10';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(heelX, ankleY - 4);
    ctx.lineTo(footX + (shoeDir === 'left' ? -18 : shoeDir === 'right' ? 18 : 0), ankleY + 10);
    ctx.quadraticCurveTo(toeX, ankleY + 16, toeX, soleTop);
    ctx.lineTo(heelX, soleTop);
    ctx.closePath();
    ctx.stroke();

    // Rubber sneaker sole
    ctx.beginPath();
    ctx.roundRect(minX - 2, soleTop - 1, maxX - minX + 4, 16, 6);
    ctx.fillStyle = shoeSole;
    ctx.fill();
    ctx.lineWidth = 6.5;
    ctx.stroke();

    // Laces
    ctx.strokeStyle = '#140C10';
    ctx.lineWidth = 4.5;
    for (let li = 0; li < 3; li++) {
      const lx = footX + (toeX - footX) * (0.28 + li * 0.14);
      const ly = ankleY + 14 + li * 7;
      ctx.beginPath();
      ctx.moveTo(lx - 7, ly - 3);
      ctx.lineTo(lx + 7, ly + 2);
      ctx.stroke();
    }

    ctx.restore();
  };

  if (pose === 'full-body') {
    // Left and right legs matching full-body stance
    drawCalfAndSneaker(426, 995, 420, 'front-left', 72, 66);
    drawCalfAndSneaker(626, 995, 634, 'front-right', 72, 66);
  } else if (pose === 'office-facing-left') {
    // Back leg slightly further forward left, front leg behind
    drawCalfAndSneaker(474, 992, 466, 'left', 66, 60);
    drawCalfAndSneaker(524, 994, 522, 'left', 74, 68);
  } else {
    // arena-turned-180 (facing right)
    drawCalfAndSneaker(526, 992, 534, 'right', 66, 60);
    drawCalfAndSneaker(476, 994, 480, 'right', 74, 68);
  }

  return c;
}

function normalizeImageToCanvas(
  img: HTMLImageElement,
  slug: string,
  pose: SpritePose
): HTMLCanvasElement {
  if (
    slug === 'telesales' &&
    (pose === 'full-body' || pose === 'office-facing-left' || pose === 'arena-turned-180')
  ) {
    return buildTelesalesFixedFrame(img, pose);
  }
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || SPRITE_W;
  c.height = img.naturalHeight || SPRITE_H;
  const g = c.getContext('2d');
  if (g) {
    g.drawImage(img, 0, 0);
  }
  return c;
}

function ensurePoseLoaded(slug: string, pose: SpritePose): CachedFrame | null {
  const key = `${slug}:${pose}`;
  const cached = frameCache.get(key);
  if (cached) return cached;

  if (typeof window === 'undefined' || loadingKeys.has(key)) return null;
  loadingKeys.add(key);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const canvas = normalizeImageToCanvas(img, slug, pose);
    frameCache.set(key, { canvas });
    loadingKeys.delete(key);
  };
  img.onerror = () => {
    loadingKeys.delete(key);
  };
  img.src = getPoseAssetPath(slug, pose);
  return null;
}

export function preloadBundledCharacterSprites(): void {
  if (typeof window === 'undefined' || preloaded) return;
  preloaded = true;
  for (const slug of BUNDLED_SPRITE_SLUGS) {
    for (const pose of ALL_POSES) {
      ensurePoseLoaded(slug, pose);
    }
  }
}

// Kick off eager background preload in browser runtime
preloadBundledCharacterSprites();

export function hasBundledSprite(heroOrEnemyId: string): boolean {
  return resolveSpriteSlug(heroOrEnemyId) !== null;
}

function getWhiteOverlay(key: string, frame: CachedFrame): HTMLCanvasElement {
  if (!frame.whiteMask) {
    frame.whiteMask = buildWhiteSilhouette(frame.canvas);
    frameCache.set(key, frame);
  }
  return frame.whiteMask;
}

export interface DrawSpriteOptions {
  targetHeight?: number;
  isArena?: boolean;
  isEnemy?: boolean;
  view?: 'side' | 'front';
  stateProgress?: number; // 0..1 within attack/skill/defeated/hit
  hitFlash?: boolean;
  opacity?: number;
  seed?: number;
  rarity?: Rarity;
  role?: string;
  isRanged?: boolean;
  skillBannerText?: string;
}

/**
 * Draws a real hand-drawn character sprite with 60fps procedural state animation.
 * Strictly obeys the 180° Arena Turn rule: NEVER applies ctx.scale(-1, 1) pixel flip.
 * Returns true if a bundled sprite was rendered, false if caller should draw fallback.
 */
export function drawCharacterSpriteFrame(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  heroOrEnemyId: string,
  state: CharacterAnimState,
  timeSec: number,
  opts: DrawSpriteOptions = {}
): boolean {
  const slug = resolveSpriteSlug(heroOrEnemyId);
  if (!slug) return false;

  const isArena = Boolean(opts.isArena);
  // Staff face LEFT in Office & RIGHT (arena-turned-180) in Arena;
  // Enemies face RIGHT (arena-turned-180) entering Office & LEFT in Arena.
  // NEVER pixel mirror-flip (ctx.scale(-1, 1)).
  const faceRight = opts.isEnemy ? !isArena : isArena;
  const progress = Math.max(0, Math.min(1, opts.stateProgress ?? 0.5));
  const seed = opts.seed ?? 0;

  // Choose base pose from state + facing rules
  let pose: SpritePose = faceRight
    ? 'arena-turned-180'
    : opts.view === 'front'
    ? 'full-body'
    : 'office-facing-left';

  let offsetX = 0;
  let offsetY = 0;
  let scaleX = 1;
  let scaleY = 1;
  let rotRad = 0;
  let alpha = opts.opacity ?? 1;

  if (state === 'idle') {
    const breath = Math.sin(timeSec * 3.4 + seed);
    scaleY = 1 + breath * 0.018;
    scaleX = 1 - breath * 0.009;
  } else if (state === 'walk') {
    const stride = timeSec * 11 + seed;
    offsetY = -Math.abs(Math.sin(stride)) * 4.2;
    rotRad = Math.sin(stride) * (faceRight ? 0.045 : -0.045);
    scaleY = 1 + Math.abs(Math.cos(stride)) * 0.025;
  } else if (state === 'attack') {
    if (faceRight) {
      // Turned pose preserves handedness via arena-turned-180 + energetic lunge/coil RIGHT
      pose = 'arena-turned-180';
      if (progress < 0.32) {
        const k = progress / 0.32;
        offsetX = -5 * k;
        scaleY = 1 - 0.05 * k;
        scaleX = 1 + 0.04 * k;
        rotRad = -0.06 * k;
      } else if (progress < 0.72) {
        const k = (progress - 0.32) / 0.4;
        const lunge = Math.sin(k * Math.PI);
        offsetX = 12 * lunge;
        offsetY = -3 * lunge;
        rotRad = 0.09 * lunge;
      } else {
        const k = (progress - 0.72) / 0.28;
        offsetX = 4 * (1 - k);
      }
    } else {
      if (progress < 0.32) {
        pose = 'attack-start';
        const k = progress / 0.32;
        offsetX = 4 * k;
        scaleY = 1 - 0.04 * k;
      } else if (progress < 0.78) {
        pose = 'attack-end';
        const k = (progress - 0.32) / 0.46;
        offsetX = -10 * Math.sin(k * Math.PI);
        offsetY = -2.5 * Math.sin(k * Math.PI);
      } else {
        pose = 'office-facing-left';
      }
    }
  } else if (state === 'skill') {
    if (faceRight) {
      pose = 'arena-turned-180';
      if (progress < 0.34) {
        const k = progress / 0.34;
        scaleY = 1 - 0.06 * k;
        scaleX = 1 + 0.05 * k;
        offsetY = 1.5 * k;
      } else if (progress < 0.82) {
        const k = (progress - 0.34) / 0.48;
        const hop = Math.sin(k * Math.PI);
        offsetX = 14 * hop;
        offsetY = -8 * hop;
        scaleY = 1 + 0.04 * hop;
      }
    } else {
      if (progress < 0.34) {
        pose = 'skill-start';
        scaleY = 0.96;
      } else if (progress < 0.85) {
        pose = 'skill-end';
        const k = (progress - 0.34) / 0.51;
        offsetX = -8 * Math.sin(k * Math.PI);
        offsetY = -5 * Math.sin(k * Math.PI);
      } else {
        pose = 'office-facing-left';
      }
    }
  } else if (state === 'hit') {
    const recoil = Math.sin(progress * Math.PI);
    offsetX = (faceRight ? -1 : 1) * 6 * recoil;
    rotRad = (faceRight ? -1 : 1) * 0.08 * recoil;
  } else if (state === 'stunned') {
    pose = faceRight ? 'arena-turned-180' : 'stunned';
    offsetX = Math.sin(timeSec * 16 + seed) * 1.4;
    rotRad = Math.sin(timeSec * 7 + seed) * 0.035;
  } else if (state === 'defeated') {
    if (progress < 0.45) {
      pose = 'death-1';
      offsetY = (progress / 0.45) * 4;
    } else {
      pose = 'death-2';
      const fade = (progress - 0.45) / 0.55;
      alpha *= Math.max(0.18, 1 - fade * 0.82);
    }
  } else if (state === 'celebrate') {
    pose = 'full-body';
    const hop = Math.abs(Math.sin(timeSec * 9.5 + seed));
    offsetY = -hop * 9;
    scaleY = 1 + hop * 0.04;
  }

  let frame = ensurePoseLoaded(slug, pose);
  if (!frame) {
    // Try idle pose fallback while pose asset finishes loading
    const fallbackPose: SpritePose = faceRight ? 'arena-turned-180' : 'office-facing-left';
    frame = ensurePoseLoaded(slug, fallbackPose);
    if (!frame) return false;
  }

  const targetH = opts.targetHeight ?? 88;
  // Standard sprite figure spans ~1000px inside 1200px height with feet at y=1160.
  const drawScale = targetH / 1000;
  const drawW = frame.canvas.width * drawScale;
  const drawH = frame.canvas.height * drawScale;
  const anchorBottomOffset = (SPRITE_H - BASELINE_Y) * drawScale; // 40px scaled below feet

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(Math.round(footX + offsetX), Math.round(footY + offsetY));
  if (rotRad !== 0) ctx.rotate(rotRad);
  ctx.scale(scaleX, scaleY);

  // Contact shadow under feet
  if (state !== 'defeated' || progress < 0.6) {
    ctx.fillStyle = 'rgba(9, 4, 15, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 2, targetH * 0.24, targetH * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Skill wind-up aura ring on floor
  if (state === 'skill' && progress < 0.45) {
    const ringR = (targetH * 0.28) * (0.6 + progress);
    ctx.strokeStyle = getSlashColor(heroOrEnemyId, opts.rarity);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 1, ringR, ringR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const dx = -drawW / 2;
  const dy = -drawH + anchorBottomOffset;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(frame.canvas, dx, dy, drawW, drawH);

  // Subtle idle eye-blink visual cue (~every 3.4s for 120ms) on idle stance
  if (state === 'idle') {
    const blinkCycle = (timeSec + seed * 0.7) % 3.4;
    if (blinkCycle > 3.26) {
      const eyeY = -targetH * 0.66;
      const eyeX = opts.view === 'front' ? 0 : faceRight ? targetH * 0.08 : -targetH * 0.08;
      ctx.strokeStyle = OUTLINE_DARK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (opts.view === 'front') {
        ctx.moveTo(eyeX - 6, eyeY);
        ctx.lineTo(eyeX - 2, eyeY);
        ctx.moveTo(eyeX + 2, eyeY);
        ctx.lineTo(eyeX + 6, eyeY);
      } else {
        ctx.moveTo(eyeX - 3, eyeY);
        ctx.lineTo(eyeX + 3, eyeY);
      }
      ctx.stroke();
    }
  }

  // Hit white flash silhouette overlay
  if (opts.hitFlash) {
    const whiteMask = getWhiteOverlay(`${slug}:${pose}`, frame);
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(whiteMask, dx, dy, drawW, drawH);
    ctx.restore();
  }

  ctx.restore();

  // Orbiting stars + birds when stunned
  if (state === 'stunned') {
    drawStunOrbitStarsAndBirds(ctx, footX + offsetX, footY - targetH * 0.94, timeSec, targetH / 86);
  }

  // Signature slash or water-drop splash during basic attack strike window
  if (state === 'attack' && progress >= 0.34 && progress <= 0.76) {
    const strikeProg = (progress - 0.34) / 0.42;
    const fxDir: 1 | -1 = faceRight ? 1 : -1;
    const fxX = footX + fxDir * (targetH * 0.38);
    const fxY = footY - targetH * 0.44;
    if (opts.isRanged && (opts.rarity === 'rare' || !opts.rarity)) {
      drawWaterDropSplash(ctx, fxX, fxY, strikeProg, targetH / 86);
    } else {
      const slashCol = getSlashColor(heroOrEnemyId, opts.rarity);
      drawCrescentSlash(ctx, fxX, fxY, fxDir, strikeProg, slashCol, targetH / 86);
    }
  }

  // Signature skill VFX overlay during cast window
  if (state === 'skill' && progress >= 0.32 && progress <= 0.9) {
    const castProg = (progress - 0.32) / 0.58;
    const fxDir: 1 | -1 = faceRight ? 1 : -1;
    drawSignatureSkillVfx(
      ctx,
      slug,
      opts.role ?? 'brawler',
      footX,
      footY - targetH * 0.45,
      fxDir,
      castProg,
      targetH / 86
    );
  }

  return true;
}

/**
 * Hand-inked crescent-moon slash arc.
 * Rare melee uses pure #FFFFFF; Epic/Legendary/Heroic melee use character signature color.
 */
export function drawCrescentSlash(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 1 | -1,
  prog: number,
  color = '#FFFFFF',
  scale = 1
): void {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(dir * scale, scale);
  const alpha = prog < 0.7 ? 1 : Math.max(0, 1 - (prog - 0.7) / 0.3);
  ctx.globalAlpha = alpha;

  const r = 24 + prog * 14;
  ctx.beginPath();
  ctx.arc(0, 0, r, -1.15, 1.15, false);
  ctx.arc(-7 - prog * 4, 0, r * 0.82, 1.08, -1.08, true);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = OUTLINE_DARK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Sharp highlight core
  ctx.beginPath();
  ctx.arc(1, 0, r * 0.9, -0.75, 0.75, false);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

/**
 * Water-drop splash burst on contact for Rare ranged attacks (e.g. Telesales / Stamp Officer).
 */
export function drawWaterDropSplash(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.max(0, 1 - prog * 0.9);

  // Expanding splash ring
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 6 + prog * 18, 0, Math.PI * 2);
  ctx.stroke();

  const drops = 6;
  for (let i = 0; i < drops; i++) {
    const ang = (i / drops) * Math.PI * 2 + 0.35;
    const dist = 5 + prog * 22;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(ang + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.quadraticCurveTo(4, 1, 0, 5);
    ctx.quadraticCurveTo(-4, 1, 0, -5);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#E0F2FE';
    ctx.fill();
    ctx.strokeStyle = OUTLINE_DARK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Orbiting 4-point golden stars + cute flapping little birds above stunned unit's head.
 */
export function drawStunOrbitStarsAndBirds(
  ctx: CanvasRenderingContext2D,
  cx: number,
  headY: number,
  timeSec: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(headY));
  ctx.scale(scale, scale);

  // Faint dizzy orbit ring
  ctx.strokeStyle = 'rgba(255, 210, 63, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 6.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    const ang = timeSec * 4.5 + (i / 4) * Math.PI * 2;
    const ox = Math.cos(ang) * 18;
    const oy = Math.sin(ang) * 6.5;

    if (i % 2 === 0) {
      // 4-point cartoon star
      ctx.save();
      ctx.translate(ox, oy);
      ctx.fillStyle = '#FFD23F';
      ctx.strokeStyle = OUTLINE_DARK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const r = p % 2 === 0 ? 5.5 : 2.1;
        const a = (p / 8) * Math.PI * 2;
        if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Flapping tiny cartoon bird
      ctx.save();
      ctx.translate(ox, oy);
      const wing = Math.sin(timeSec * 18 + i) * 3.5;
      ctx.fillStyle = '#7DD3FC';
      ctx.strokeStyle = OUTLINE_DARK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Wing
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.lineTo(-5, -4 + wing);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fillStyle = '#BAE6FD';
      ctx.fill();
      ctx.stroke();
      // Tiny beak
      ctx.fillStyle = '#FF7A00';
      ctx.fillRect(3, -1, 3, 2);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Rising green '+' signs around chest when healed.
 */
export function drawHealPlusParticles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  for (let i = 0; i < 6; i++) {
    const localP = (prog + i * 0.14) % 1;
    const px = Math.sin(i * 1.9) * 18;
    const py = -localP * 38 + (i % 2) * 8;
    const sz = 4 + (i % 2) * 1.5;
    ctx.globalAlpha = Math.max(0, 1 - localP);
    ctx.fillStyle = '#34C759';
    ctx.strokeStyle = OUTLINE_DARK;
    ctx.lineWidth = 1.6;
    ctx.fillRect(px - sz * 0.25, py - sz, sz * 0.5, sz * 2);
    ctx.fillRect(px - sz, py - sz * 0.25, sz * 2, sz * 0.5);
    ctx.strokeRect(px - sz, py - sz * 0.25, sz * 2, sz * 0.5);
    ctx.strokeRect(px - sz * 0.25, py - sz, sz * 0.5, sz * 2);
  }

  ctx.restore();
}

/**
 * Signature character / role skill VFX matching skill sheet & pack skill-end art.
 */
export function drawSignatureSkillVfx(
  ctx: CanvasRenderingContext2D,
  slugOrId: string,
  role: string,
  cx: number,
  cy: number,
  dir: 1 | -1,
  prog: number,
  scale = 1
): void {
  const alpha = prog < 0.78 ? 1 : Math.max(0, 1 - (prog - 0.78) / 0.22);
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  if (slugOrId === 'iron-gate' || role === 'tank') {
    // 4 glowing golden protective shields wall in front
    for (let i = 0; i < 4; i++) {
      const sx = dir * (20 + i * 6);
      const sy = -18 + i * 11;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(7, -9);
      ctx.lineTo(7, 1);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, 1);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 210, 63, 0.85)';
      ctx.fill();
      ctx.strokeStyle = OUTLINE_DARK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }
  } else if (slugOrId === 'warm-heart' || role === 'support') {
    // 7 rising pink hearts + glowing pink aura ring
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.75)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 26, 20 + prog * 18, 9 + prog * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const hx = Math.sin(i * 1.45 + prog * 3) * 24;
      const hy = 10 - prog * 44 - (i % 3) * 10;
      ctx.fillStyle = i % 2 === 0 ? '#F472B6' : '#FB7185';
      ctx.strokeStyle = OUTLINE_DARK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hx, hy + 4);
      ctx.bezierCurveTo(hx - 6, hy - 2, hx - 5, hy - 8, hx, hy - 4);
      ctx.bezierCurveTo(hx + 5, hy - 8, hx + 6, hy - 2, hx, hy + 4);
      ctx.fill();
      ctx.stroke();
    }
    drawHealPlusParticles(ctx, 0, 8, prog, 0.85);
  } else if (slugOrId === 'stamp-master' || slugOrId === 'deal-closer') {
    // Swirling office documents + big red/gold stamp burst
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + prog * 7;
      const r = 14 + prog * 26;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * (r * 0.55) - prog * 14;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = i % 3 === 0 ? '#FFE89E' : '#FFFDF7';
      ctx.strokeStyle = OUTLINE_DARK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-5, -4, 10, 7);
      ctx.strokeRect(-5, -4, 10, 7);
      ctx.restore();
    }
    ctx.strokeStyle = slugOrId === 'deal-closer' ? '#FFD23F' : '#A855F7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(dir * 16, 12, 16 + prog * 24, 9 + prog * 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (slugOrId === 'gate-keeper') {
    // Teal security scan cone + coffee/baton splash
    ctx.fillStyle = 'rgba(28, 202, 216, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(dir * 52, -32);
    ctx.lineTo(dir * 52, 18);
    ctx.closePath();
    ctx.fill();
    drawCrescentSlash(ctx, dir * 24, -4, dir, prog, '#1CCAD8', 1.25);
  } else if (slugOrId === 'team-spirit') {
    // Green/red pom-pom shockwave + morale stars
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dir * 18, -4, 10 + prog * 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dir * 18, -4, 4 + prog * 18, 0, Math.PI * 2);
    ctx.stroke();
  } else if (slugOrId === 'truong-ve-si') {
    // Golden stanchion spin vortex + shield flash
    ctx.strokeStyle = '#FFD23F';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + prog * 20, prog * 5, prog * 5 + Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 27 + prog * 20, -prog * 5, -prog * 5 + Math.PI * 1.3);
    ctx.stroke();
  } else if (slugOrId === 'code-wizard') {
    // Glowing cyan matrix code curtain
    ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
    ctx.fillRect(dir * 12, -32, dir * 32, 56);
    for (let i = 0; i < 6; i++) {
      const cyLine = -24 + i * 9;
      const len = 10 + ((i * 7 + Math.floor(prog * 12)) % 18);
      ctx.fillStyle = i % 2 === 0 ? '#2DD4BF' : '#7DD3FC';
      ctx.fillRect(dir * 16, cyLine, dir * len, 3);
    }
  } else if (slugOrId === 'strategist') {
    // Tactical golden chess grid + upward strategy arrows
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    for (let g = -1; g <= 1; g++) {
      ctx.beginPath();
      ctx.moveTo(dir * 10 + g * 11, 24);
      ctx.lineTo(dir * 10 + g * 11, 24 - prog * 36);
      ctx.stroke();
    }
    drawCrescentSlash(ctx, dir * 20, -4, dir, prog, '#FFD23F', 1.25);
  } else if (slugOrId === 'ledger-witch') {
    // Cascading golden coins + emerald arcane ring
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(dir * 14, 16, 16 + prog * 18, 7 + prog * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let c = 0; c < 7; c++) {
      const cxCoin = dir * 18 + Math.sin(c * 2.1) * 14;
      const cyCoin = -28 + ((prog * 52 + c * 9) % 52);
      ctx.fillStyle = '#FFD23F';
      ctx.strokeStyle = OUTLINE_DARK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cxCoin, cyCoin, 4.5, 3, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (slugOrId === 'viral-queen') {
    // Streaming pink viral hearts + pop shockwave
    for (let h = 0; h < 6; h++) {
      const hx = dir * (14 + prog * 30 + (h % 3) * 7);
      const hy = -18 + h * 7 + Math.sin(prog * 6 + h) * 4;
      ctx.fillStyle = h % 2 === 0 ? '#EC4899' : '#F472B6';
      ctx.strokeStyle = OUTLINE_DARK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(hx, hy + 4);
      ctx.bezierCurveTo(hx - 6, hy - 2, hx - 5, hy - 7, hx, hy - 3);
      ctx.bezierCurveTo(hx + 5, hy - 7, hx + 6, hy - 2, hx, hy + 4);
      ctx.fill();
      ctx.stroke();
    }
  } else if (slugOrId === 'shadow-executive') {
    // Swirling dark violet/obsidian shadow vortex orb
    const orbX = dir * (22 + prog * 10);
    const orbR = 14 + Math.sin(prog * Math.PI) * 14;
    ctx.fillStyle = 'rgba(76, 29, 149, 0.78)';
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(orbX, -4, orbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawCrescentSlash(ctx, orbX, -4, dir, prog, '#8B5CF6', 1.25);
  } else if (slugOrId === 'shredder-golem') {
    // Swirling kraft-paper tornado funnel
    for (let r = 0; r < 5; r++) {
      const ry = 18 - r * 9;
      const rw = 8 + r * 4.5 + prog * 6;
      ctx.strokeStyle = r % 2 === 0 ? '#D97706' : '#FEF3C7';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(dir * 22, ry, rw, 5, prog * 4, 0, Math.PI * 1.6);
      ctx.stroke();
    }
  } else if (slugOrId === 'audit-robot') {
    // Glowing orange command antenna pulse rings
    for (let ring = 0; ring < 3; ring++) {
      const rad = 12 + prog * 26 + ring * 7;
      ctx.strokeStyle = ring % 2 === 0 ? '#FF7A00' : '#FFD23F';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, -24 + ring * 5, rad, rad * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (slugOrId === 'chief-inspector') {
    // Massive crimson AUDIT hammer slam shockwave + ground crater sparks
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(dir * 24, 22, 16 + prog * 28, 7 + prog * 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawCrescentSlash(ctx, dir * 24, 4, dir, prog, '#EF4444', 1.4);
  } else if (slugOrId === 'undercover-auditor') {
    // Violet shadow stealth puff + strike
    ctx.fillStyle = 'rgba(168, 85, 247, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 14 + prog * 22, 0, Math.PI * 2);
    ctx.fill();
    drawCrescentSlash(ctx, dir * 20, -4, dir, prog, '#A855F7', 1.2);
  } else {
    // Default vibrant crescent/shockwave
    drawCrescentSlash(ctx, dir * 20, -2, dir, prog, '#FFD23F', 1.3);
  }

  ctx.restore();
}

/**
 * Shared combat status bars:
 * - Red HP bar (#E53935), with white shield overlay segment and optional green-to-red heal flash
 * - Cyan Mana bar (#1CCAD8)
 * - Stack dots (max 5; 5th dot highlights #FF7A00)
 */
export function drawUnitStatusBars(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  opts: {
    hpRatio: number;
    shieldRatio?: number;
    healFlash?: number; // 0..1 fading after heal
    manaRatio?: number;
    stacks?: number;
    showMana?: boolean;
    width?: number;
  }
): void {
  const bw = opts.width ?? 36;
  const x0 = Math.round(cx - bw / 2);
  const y0 = Math.round(topY);

  // Stack dots above HP bar
  const stacks = Math.min(5, Math.max(0, opts.stacks ?? 0));
  if (stacks > 0) {
    for (let i = 0; i < stacks; i++) {
      ctx.fillStyle = OUTLINE_DARK;
      ctx.fillRect(cx - 13 + i * 5.5 - 0.5, y0 - 6.5, 5, 4);
      ctx.fillStyle = i === 4 ? '#FF7A00' : '#FFD23F';
      ctx.fillRect(cx - 13 + i * 5.5, y0 - 6, 4, 3);
    }
  }

  // Dark frame
  ctx.fillStyle = OUTLINE_DARK;
  ctx.fillRect(x0 - 1.5, y0 - 1.5, bw + 3, 7);
  ctx.fillStyle = '#2B1424';
  ctx.fillRect(x0, y0, bw, 4.5);

  const hpClamped = Math.max(0, Math.min(1, opts.hpRatio));
  const hpW = Math.round(bw * hpClamped);
  // Red base HP bar; briefly flashes green when healed
  ctx.fillStyle = '#E53935';
  ctx.fillRect(x0, y0, hpW, 4.5);

  if (opts.healFlash && opts.healFlash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, opts.healFlash);
    ctx.fillStyle = '#34C759';
    ctx.fillRect(x0, y0, hpW, 4.5);
    ctx.restore();
  }

  // White shield overlay segment on top of red HP bar
  const shRatio = Math.max(0, opts.shieldRatio ?? 0);
  if (shRatio > 0) {
    const shW = Math.min(bw, Math.max(3, Math.round(bw * shRatio)));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0 + Math.max(0, hpW - shW), y0, shW, 4.5);
  }

  // Mana bar
  if (opts.showMana) {
    const manaClamped = Math.max(0, Math.min(1, opts.manaRatio ?? 0));
    ctx.fillStyle = OUTLINE_DARK;
    ctx.fillRect(x0 - 1.5, y0 + 5.5, bw + 3, 4.5);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x0, y0 + 6.5, bw, 2.5);
    ctx.fillStyle = '#1CCAD8';
    ctx.fillRect(x0, y0 + 6.5, Math.round(bw * manaClamped), 2.5);
  }
}
