import type { Texture } from 'pixi.js';

/** Fallback framing constants when pixels/trim metadata aren't readable (e.g. file:// CORS). */
export const DEFAULT_FEET_ANCHOR_Y = 1160 / 1200;
export const DEFAULT_STANDING_RATIO = 0.842;

const ALPHA_THRESHOLD = 8;
const MAX_SCAN_DIM = 600;

export interface SpriteBounds {
  origW: number;
  origH: number;
  anchorX: number;
  anchorY: number;
  heightRatio: number;
}

export interface SpritePlacement {
  anchorX: number;
  anchorY: number;
  scale: number;
  drawW: number;
  drawH: number;
  standingRatio: number;
}

const STANDING_POSE_PRIORITY: Readonly<Record<string, number>> = {
  'full-body': 3,
  'office-facing-left': 2,
  'arena-turned-180': 1,
};

const standingRatioBySlug = new Map<string, { ratio: number; priority: number }>();
const imageBoundsCache = new WeakMap<object, SpriteBounds>();
const pixiBoundsCache = new Map<string, SpriteBounds>();

let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function getScratchCtx(w: number, h: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!scratchCtx) return null;
  if (scratchCanvas.width !== w) scratchCanvas.width = w;
  if (scratchCanvas.height !== h) scratchCanvas.height = h;
  return scratchCtx;
}

export function parseSpriteSlugPose(pathOrName: string | null | undefined): { slug: string; pose: string } | null {
  if (!pathOrName) return null;
  const clean = pathOrName.split(/[?#]/, 1)[0];
  const m = /(?:^|\/)sprites\/([^/]+)\/([^/]+)\.webp$/.exec(clean);
  if (!m) return null;
  return { slug: m[1], pose: m[2] };
}

function defaultBounds(origW: number, origH: number): SpriteBounds {
  return {
    origW: origW > 0 ? origW : 1024,
    origH: origH > 0 ? origH : 1200,
    anchorX: 0.5,
    anchorY: DEFAULT_FEET_ANCHOR_Y,
    heightRatio: DEFAULT_STANDING_RATIO,
  };
}

function recordStandingRatio(pathOrName: string | null | undefined, heightRatio: number): void {
  const parsed = parseSpriteSlugPose(pathOrName);
  if (!parsed) return;
  const pri = STANDING_POSE_PRIORITY[parsed.pose] ?? 0;
  if (pri <= 0 || heightRatio <= 0.05 || heightRatio > 1) return;
  const prev = standingRatioBySlug.get(parsed.slug);
  if (!prev || pri >= prev.priority) {
    standingRatioBySlug.set(parsed.slug, { ratio: heightRatio, priority: pri });
  }
}

function scanDrawableAlphaBounds(
  source: CanvasImageSource,
  origW: number,
  origH: number
): SpriteBounds {
  if (origW <= 0 || origH <= 0) return defaultBounds(origW, origH);
  const k = Math.min(1, MAX_SCAN_DIM / Math.max(origW, origH));
  const scanW = Math.max(1, Math.round(origW * k));
  const scanH = Math.max(1, Math.round(origH * k));
  const ctx = getScratchCtx(scanW, scanH);
  if (!ctx) return defaultBounds(origW, origH);

  try {
    ctx.clearRect(0, 0, scanW, scanH);
    ctx.drawImage(source, 0, 0, scanW, scanH);
    const { data } = ctx.getImageData(0, 0, scanW, scanH);

    let minX = scanW;
    let minY = scanH;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < scanH; y++) {
      const row = y * scanW * 4;
      for (let x = 0; x < scanW; x++) {
        if (data[row + x * 4 + 3] > ALPHA_THRESHOLD) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < 0 || maxY < 0) return defaultBounds(origW, origH);

    return {
      origW,
      origH,
      anchorX: (minX + maxX + 1) / (2 * scanW),
      anchorY: (maxY + 1) / scanH,
      heightRatio: Math.max(0.05, (maxY - minY + 1) / scanH),
    };
  } catch {
    return defaultBounds(origW, origH);
  }
}

export function measureImageBounds(
  img: HTMLImageElement | HTMLCanvasElement,
  pathOrName?: string | null
): SpriteBounds {
  const cached = imageBoundsCache.get(img);
  if (cached) {
    if (pathOrName) recordStandingRatio(pathOrName, cached.heightRatio);
    return cached;
  }
  const origW = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const origH = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const bounds = scanDrawableAlphaBounds(img, origW, origH);
  if (origW > 0 && origH > 0) {
    imageBoundsCache.set(img, bounds);
    if (pathOrName) recordStandingRatio(pathOrName, bounds.heightRatio);
  }
  return bounds;
}

export function getCanvasSpritePlacement(
  img: HTMLImageElement | HTMLCanvasElement,
  targetHeightPx: number,
  pathOrName?: string | null,
  resolveStandingImage?: (slug: string) => HTMLImageElement | HTMLCanvasElement | null
): SpritePlacement {
  const bounds = measureImageBounds(img, pathOrName);
  const parsed = parseSpriteSlugPose(pathOrName);

  let standingRatio = DEFAULT_STANDING_RATIO;
  if (parsed) {
    let entry = standingRatioBySlug.get(parsed.slug);
    if ((!entry || entry.priority < 3) && resolveStandingImage) {
      const standImg = resolveStandingImage(parsed.slug);
      if (standImg) {
        measureImageBounds(standImg, `sprites/${parsed.slug}/full-body.webp`);
        entry = standingRatioBySlug.get(parsed.slug);
      }
    }
    if (entry) {
      standingRatio = entry.ratio;
    } else if (STANDING_POSE_PRIORITY[parsed.pose]) {
      standingRatio = bounds.heightRatio;
    }
  } else if (bounds.heightRatio > 0.25) {
    standingRatio = bounds.heightRatio;
  }

  const scale = targetHeightPx / (bounds.origH * standingRatio);
  return {
    anchorX: bounds.anchorX,
    anchorY: bounds.anchorY,
    scale,
    drawW: bounds.origW * scale,
    drawH: bounds.origH * scale,
    standingRatio,
  };
}

export function measurePixiTextureBounds(
  tex: Texture,
  frameName?: string | null
): SpriteBounds {
  const cacheKey = `${tex.uid}:${frameName ?? ''}`;
  const cached = pixiBoundsCache.get(cacheKey);
  if (cached) {
    if (frameName) recordStandingRatio(frameName, cached.heightRatio);
    return cached;
  }

  let bounds: SpriteBounds;
  const origW = tex.orig?.width || tex.width || 1024;
  const origH = tex.orig?.height || tex.height || 1200;

  // Trimmed atlas frames store their exact alpha bounding box in tex.trim.
  if (tex.trim && tex.trim.width > 0 && tex.trim.height > 0 && origW > 0 && origH > 0) {
    bounds = {
      origW,
      origH,
      anchorX: (tex.trim.x + tex.trim.width / 2) / origW,
      anchorY: (tex.trim.y + tex.trim.height) / origH,
      heightRatio: Math.max(0.05, tex.trim.height / origH),
    };
  } else {
    // Untrimmed loose texture: inspect underlying resource once if readable.
    const resource = (tex.source as { resource?: unknown } | undefined)?.resource;
    if (
      resource &&
      typeof resource === 'object' &&
      'width' in resource &&
      'height' in resource
    ) {
      bounds = scanDrawableAlphaBounds(resource as CanvasImageSource, origW, origH);
    } else {
      bounds = defaultBounds(origW, origH);
    }
  }

  pixiBoundsCache.set(cacheKey, bounds);
  if (frameName) recordStandingRatio(frameName, bounds.heightRatio);
  return bounds;
}

export function getPixiSpritePlacement(
  tex: Texture,
  heightPx: number,
  frameName?: string | null,
  resolveStandingTexture?: (slug: string) => Texture | null
): SpritePlacement {
  const bounds = measurePixiTextureBounds(tex, frameName);
  const parsed = parseSpriteSlugPose(frameName);

  let standingRatio = DEFAULT_STANDING_RATIO;
  if (parsed) {
    let entry = standingRatioBySlug.get(parsed.slug);
    if ((!entry || entry.priority < 3) && resolveStandingTexture) {
      const standTex = resolveStandingTexture(parsed.slug);
      if (standTex) {
        measurePixiTextureBounds(standTex, `sprites/${parsed.slug}/full-body.webp`);
        entry = standingRatioBySlug.get(parsed.slug);
      }
    }
    if (entry) {
      standingRatio = entry.ratio;
    } else if (STANDING_POSE_PRIORITY[parsed.pose]) {
      standingRatio = bounds.heightRatio;
    }
  } else if (bounds.heightRatio > 0.25) {
    standingRatio = bounds.heightRatio;
  }

  const scale = heightPx / (bounds.origH * standingRatio);
  return {
    anchorX: bounds.anchorX,
    anchorY: bounds.anchorY,
    scale,
    drawW: bounds.origW * scale,
    drawH: bounds.origH * scale,
    standingRatio,
  };
}
