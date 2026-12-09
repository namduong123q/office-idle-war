// PixiJS v8 application lifecycle for the rooms stage.
//
// One Application per canvas, cached in a WeakMap so React remounts
// (StrictMode double-mount, view switches) reuse the live GL context
// instead of stacking a second app on the same canvas. Release is
// refcounted with a short deferred destroy: a remount that re-acquires
// the canvas within the grace window cancels the destroy.

import { Application, TextureStyle } from 'pixi.js';

/**
 * Pixel-art sampling law (Gói A mục 2): every texture created/loaded
 * after this module evaluates samples NEAREST, so the 920x620 room
 * backdrops shown at 460x310 logic px (and every sprite strip) keep
 * hard pixel edges instead of linear smear. This module is imported
 * before atlas.ts by both stage components (PixiRooms/PixiBattle);
 * atlas.ts and the mannequin loader also call this right before
 * Assets.load, and force the style onto textures that were already
 * cached, so no load path can slip in with the Pixi default 'linear'.
 * Deliberate exceptions (soft radial glow, baked text) opt back into
 * 'linear' at their own creation site.
 */
export function ensurePixelTextureDefaults(): void {
  TextureStyle.defaultOptions.scaleMode = 'nearest';
}
ensurePixelTextureDefaults();

function searchParams(): URLSearchParams {
  // Headless tooling (smoke/gen-test-save) stubs window without location.
  const search =
    typeof window !== 'undefined' && typeof window.location?.search === 'string'
      ? window.location.search
      : '';
  return new URLSearchParams(search);
}

/** Master switch: Pixi rooms stage on; legacy Canvas2D stays as fallback. */
export const USE_PIXI: boolean = !searchParams().has('pixi0');

/** Reference phone-landscape design space (CSS px). World geometry
 *  (ROOM_W/ROOM_H etc.) is unchanged; the stage scales to fit. */
export const DESIGN_W = 915;
export const DESIGN_H = 412;

interface AppEntry {
  app: Application;
  refs: number;
  destroyTimer: ReturnType<typeof setTimeout> | null;
  ready: Promise<Application>;
}

const apps = new WeakMap<HTMLCanvasElement, AppEntry>();

function rendererKind(app: Application): 'webgpu' | 'webgl' | 'unknown' {
  const r = app.renderer as unknown as { type?: number; name?: string };
  // RendererType: WEBGL = 1, WEBGPU = 2 (pixi.js v8)
  if (r.type === 2) return 'webgpu';
  if (r.type === 1) return 'webgl';
  return 'unknown';
}

async function createApp(canvas: HTMLCanvasElement): Promise<Application> {
  const forceWebGL = searchParams().get('renderer') === 'webgl';
  ensurePixelTextureDefaults();
  const app = new Application();
  const parent = canvas.parentElement;
  const width = parent?.clientWidth || canvas.clientWidth || DESIGN_W;
  const height = parent?.clientHeight || canvas.clientHeight || DESIGN_H;
  await app.init({
    canvas,
    // WebGPU when the platform offers it, WebGL otherwise (v8 falls
    // through the preference list automatically).
    preference: forceWebGL ? 'webgl' : ['webgpu', 'webgl'],
    width,
    height,
    // Resolution capped at 1.5 (was 2): pixel art gains nothing from
    // a denser buffer, and the fill-rate saving is real on phones.
    resolution: Math.min(window.devicePixelRatio || 1, 1.5),
    autoDensity: true,
    // No MSAA + renderer-wide pixel rounding: hard pixel edges.
    // (Per-object roundPixels can still override where needed.)
    antialias: false,
    roundPixels: true,
    background: 0x050507,
    powerPreference: 'high-performance',
  });
  // Pixi ticker capped at 30fps (canvas side of Gói A mục 2; the
  // React/sim tick is capped separately). Stepped 4-7fps sprite
  // animation is time-based, so its cadence is unchanged.
  app.ticker.maxFPS = 30;
  (app as unknown as { __rendererKind: string }).__rendererKind = rendererKind(app);
  return app;
}

/**
 * Get (or create) the Pixi Application bound to `canvas`.
 * Safe to call on every React mount: the same canvas always yields the
 * same live app until every holder has released it.
 */
export function getPixiApp(canvas: HTMLCanvasElement): Promise<Application> {
  let entry = apps.get(canvas);
  if (!entry) {
    const ready = createApp(canvas);
    entry = { app: null as unknown as Application, refs: 0, destroyTimer: null, ready };
    apps.set(canvas, entry);
    ready.then(
      (app) => {
        if (entry) entry.app = app;
      },
      () => {
        // Init failed: drop the entry so a later mount can retry cleanly.
        apps.delete(canvas);
      }
    );
  }
  entry.refs++;
  if (entry.destroyTimer) {
    clearTimeout(entry.destroyTimer);
    entry.destroyTimer = null;
  }
  return entry.ready;
}

/**
 * Release one holder's claim on the canvas's app. The app is destroyed
 * after a short grace period unless re-acquired (React remount).
 */
export function releasePixiApp(canvas: HTMLCanvasElement): void {
  const entry = apps.get(canvas);
  if (!entry) return;
  entry.refs = Math.max(0, entry.refs - 1);
  if (entry.refs > 0) return;
  entry.destroyTimer = setTimeout(() => {
    apps.delete(canvas);
    entry.ready.then(
      (app) => {
        try {
          app.destroy({ removeView: false }, { children: true });
        } catch {
          /* context already gone */
        }
      },
      () => undefined
    );
  }, 600);
}

/** Resize the renderer to the canvas's current CSS size. */
export function resizePixiApp(app: Application, canvas: HTMLCanvasElement): void {
  const parent = canvas.parentElement;
  const w = Math.round(parent?.clientWidth || canvas.clientWidth || DESIGN_W);
  const h = Math.round(parent?.clientHeight || canvas.clientHeight || DESIGN_H);
  if (w > 0 && h > 0 && (app.screen.width !== w || app.screen.height !== h)) {
    app.renderer.resize(w, h);
  }
}
