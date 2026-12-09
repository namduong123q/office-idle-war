// Texture atlas access for the Pixi stage.
//
// Atlases are built by scripts/pixi/build-atlas.mjs into public/atlas/
// (PixiJS spritesheet JSON, multi-pack via meta.related_multi_packs).
// Frame names are paths relative to public/, e.g.
//   "sprites/gate-keeper/full-body.webp"
//   "parts/gate-keeper/left/parts/head.webp"
//   "vfx/light_01.png"
//
// getTexture() is synchronous and returns null until loadAtlas() has
// resolved (or when the frame is absent) so renderers can fall back to
// placeholder art for a frame or two instead of blocking.

import { Assets, Spritesheet, Texture } from 'pixi.js';
import { assetUrl } from '../artManifest';
import { ensurePixelTextureDefaults } from './PixiApp';

// Nearest sampling must be the default BEFORE any Assets.load below
// creates a texture source (see PixiApp.ensurePixelTextureDefaults).
ensurePixelTextureDefaults();

/** Force nearest on a texture that may have been cached/loaded before
 *  the default was set (Assets cache hits keep their old style). */
function forceNearest(tex: Texture): Texture {
  if (tex.source.style.scaleMode !== 'nearest') {
    tex.source.style.scaleMode = 'nearest';
    tex.source.style.update();
  }
  return tex;
}

const textures = new Map<string, Texture>();
let loadPromise: Promise<void> | null = null;
let loaded = false;

function absorb(sheet: Spritesheet): void {
  for (const [name, tex] of Object.entries(sheet.textures)) {
    textures.set(name, forceNearest(tex));
  }
}

async function doLoad(): Promise<void> {
  ensurePixelTextureDefaults();
  // Offline demo packaging (file://): fetch is blocked, so the demo
  // build embeds atlas pages as data URIs on window.__EMBEDDED_ATLAS__.
  const embedded = (globalThis as unknown as {
    __EMBEDDED_ATLAS__?: Array<{ json: unknown; image: string }>;
  }).__EMBEDDED_ATLAS__;
  if (embedded && embedded.length > 0) {
    for (const page of embedded) {
      // Assets.load awaits the image decode; Texture.from would hand
      // Spritesheet an unloaded texture and parse() would fail.
      const texture = forceNearest((await Assets.load(page.image)) as Texture);
      const sheet = new Spritesheet(
        texture,
        page.json as ConstructorParameters<typeof Spritesheet>[1],
      );
      await sheet.parse();
      absorb(sheet);
    }
    loaded = true;
    return;
  }
  // Load every page explicitly via the build manifest. (Relying on
  // related_multi_packs merging proved build-dependent: the returned
  // Spritesheet exposed page 0 only, silently dropping the rest.)
  let pages: string[] = ['atlas.json'];
  try {
    const res = await fetch(assetUrl('/atlas/atlas-manifest.json'));
    if (res.ok) {
      const manifest = (await res.json()) as { pages?: string[] };
      if (manifest.pages && manifest.pages.length > 0) pages = manifest.pages;
    }
  } catch {
    /* fall through to atlas.json entry */
  }
  const urls = pages.map((name) => assetUrl(`/atlas/${name}`));
  const loadedSheets = (await Assets.load(urls)) as Record<string, Spritesheet>;
  for (const sheet of Object.values(loadedSheets)) {
    if (sheet && sheet.textures) absorb(sheet);
  }
  if (textures.size === 0) {
    // Last resort: single entry point with multi-pack metadata.
    const sheet = (await Assets.load(assetUrl('/atlas/atlas.json'))) as Spritesheet;
    absorb(sheet);
  }
  loaded = true;
}

/** Load all atlas pages once. Safe to call repeatedly / concurrently. */
export function loadAtlas(): Promise<void> {
  if (!loadPromise) {
    loadPromise = doLoad().catch(() => {
      // Atlas is optional (loose textures are the fallback): never let
      // a missing/failed atlas surface as an unhandled rejection.
      // Allow a later retry (e.g. transient network failure on device).
      loadPromise = null;
    });
  }
  return loadPromise;
}

export function isAtlasLoaded(): boolean {
  return loaded;
}

/** Frame count currently resident (diagnostics / perf overlay). */
export function atlasFrameCount(): number {
  return textures.size;
}

/**
 * Texture for a public-relative frame name, or null when the atlas is
 * not loaded yet / the frame does not exist.
 */
const looseLoaded = new Set<string>();
/** Frame-set hero art ships as loose files newer than the atlas
 *  pages; never serve the stale atlas copy for these names. */
function isLooseFirst(name: string): boolean {
  return name.startsWith('sprites/char-01/');
}
export function getTexture(name: string): Texture | null {
  if (isLooseFirst(name) && !looseLoaded.has(name)) return null;
  return textures.get(name) ?? null;
}

/**
 * Async fallback for frames missing from the atlas: load the loose file
 * through Assets (cached). Resolves null when the file is unavailable.
 */
export async function loadTextureLoose(name: string): Promise<Texture | null> {
  const hit = textures.get(name);
  if (hit && !(isLooseFirst(name) && !looseLoaded.has(name))) return hit;
  try {
    ensurePixelTextureDefaults();
    const tex = forceNearest((await Assets.load(assetUrl(`/${name}`))) as Texture);
    if (tex) { textures.set(name, tex); looseLoaded.add(name); }
    return tex ?? null;
  } catch {
    return null;
  }
}
