#!/usr/bin/env node
// Build PixiJS texture atlases from public/sprites, public/parts, public/vfx.
//
// Output (public/atlas/):
//   atlas-0.webp / atlas-0.json, atlas-1.webp / atlas-1.json, ...
//   atlas.json          — page 0 spritesheet + meta.related_multi_packs
//                         (standard PixiJS multi-pack entry point)
//   atlas-manifest.json — page list + frame count (tooling / debugging)
//
// Frame names are paths relative to public/, e.g.
//   "sprites/gate-keeper/full-body.webp", "parts/gate-keeper/left/parts/head.webp"
//
// Frames are alpha-trimmed; spriteSourceSize/sourceSize preserve the
// original anchor geometry so Pixi sprites keep their feet/pivot anchors.
// Pose sprites are downscaled to <=400px tall (they render at ~124-152px);
// rig parts keep full resolution (rig.json pivots are in canvas pixels and
// trimmed textures preserve orig size, so mannequin math stays exact).

import { readdir, mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUT_DIR = path.join(PUBLIC_DIR, 'atlas');
const PAGE = 2048;
const PAD = 2;

const SOURCES = [
  { dir: 'sprites', exts: ['.webp'], scaleFor: (meta) => Math.min(1, 400 / meta.height) },
  { dir: 'parts', exts: ['.webp'], scaleFor: () => 1 },
  { dir: 'vfx', exts: ['.png', '.webp'], scaleFor: (meta) => Math.min(1, 256 / Math.max(meta.width, meta.height)) },
];

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

// Alpha bounding box from raw RGBA pixels.
function alphaBBox(data, w, h, channels) {
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * channels;
    for (let x = 0; x < w; x++) {
      if (data[row + x * channels + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

async function prepareFrame(file, relName, scaleFor) {
  const img = sharp(file);
  const meta = await img.metadata();
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bbox = alphaBBox(data, info.width, info.height, info.channels);
  if (!bbox) return null;
  const scale = scaleFor(meta);
  const sw = Math.max(1, Math.round(info.width * scale));
  const sh = Math.max(1, Math.round(info.height * scale));
  const tw = Math.max(1, Math.round(bbox.w * scale));
  const th = Math.max(1, Math.round(bbox.h * scale));
  const tx = Math.min(sw - tw, Math.round(bbox.x * scale));
  const ty = Math.min(sh - th, Math.round(bbox.y * scale));
  const buf = await sharp(file)
    .extract({ left: bbox.x, top: bbox.y, width: bbox.w, height: bbox.h })
    .resize(tw, th)
    .png()
    .toBuffer();
  // Group key keeps one character's frames on the same page (batching).
  const group = relName.split('/').slice(0, 2).join('/');
  return {
    name: relName,
    group,
    buf,
    w: tw,
    h: th,
    trim: { x: tx, y: ty, w: tw, h: th },
    source: { w: sw, h: sh },
    trimmed: bbox.x !== 0 || bbox.y !== 0 || bbox.w !== info.width || bbox.h !== info.height,
  };
}

// MaxRects packing (best short-side fit). Frames are inserted grouped
// by character folder (height desc within a group) so one character's
// poses land on the same page whenever space allows — fewer texture
// switches when batching sprites.
function pack(frames) {
  const sorted = [...frames].sort((a, b) =>
    a.group === b.group ? b.h - a.h : a.group < b.group ? -1 : 1
  );
  const pages = [];
  const newPage = () => {
    const page = { frames: [], free: [{ x: PAD, y: PAD, w: PAGE - PAD * 2, h: PAGE - PAD * 2 }] };
    pages.push(page);
    return page;
  };
  let page = newPage();

  const splitFree = (free, used) => {
    const out = [];
    for (const r of free) {
      if (used.x >= r.x + r.w || used.x + used.w <= r.x || used.y >= r.y + r.h || used.y + used.h <= r.y) {
        out.push(r);
        continue;
      }
      if (used.x > r.x) out.push({ x: r.x, y: r.y, w: used.x - r.x, h: r.h });
      if (used.x + used.w < r.x + r.w) out.push({ x: used.x + used.w, y: r.y, w: r.x + r.w - (used.x + used.w), h: r.h });
      if (used.y > r.y) out.push({ x: r.x, y: r.y, w: r.w, h: used.y - r.y });
      if (used.y + used.h < r.y + r.h) out.push({ x: r.x, y: used.y + used.h, w: r.w, h: r.y + r.h - (used.y + used.h) });
    }
    // Prune contained rects.
    return out.filter((a, i) => !out.some((b, j) => i !== j && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h));
  };

  const place = (pg, f) => {
    let best = null;
    let bestScore = Infinity;
    for (const r of pg.free) {
      if (f.w + PAD > r.w || f.h + PAD > r.h) continue;
      const score = Math.min(r.w - f.w, r.h - f.h);
      if (score < bestScore) {
        bestScore = score;
        best = r;
      }
    }
    if (!best) return false;
    f.px = best.x;
    f.py = best.y;
    pg.frames.push(f);
    pg.free = splitFree(pg.free, { x: f.px, y: f.py, w: f.w + PAD, h: f.h + PAD });
    return true;
  };

  for (const f of sorted) {
    if (f.w + PAD * 2 > PAGE || f.h + PAD * 2 > PAGE) {
      throw new Error(`frame too large for page: ${f.name} ${f.w}x${f.h}`);
    }
    if (!place(page, f)) {
      // Try earlier pages before opening a new one.
      let placed = false;
      for (const pg of pages) {
        if (place(pg, f)) {
          placed = true;
          break;
        }
      }
      if (!placed) {
        page = newPage();
        if (!place(page, f)) throw new Error(`cannot place ${f.name}`);
      }
    }
  }
  return pages;
}

async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

async function main() {
  const jobs = [];
  for (const src of SOURCES) {
    const dir = path.join(PUBLIC_DIR, src.dir);
    if (!existsSync(dir)) continue;
    const files = (await walk(dir)).filter((f) => src.exts.includes(path.extname(f).toLowerCase()));
    console.log(`${src.dir}: ${files.length} files`);
    for (const file of files) jobs.push({ file, scaleFor: src.scaleFor });
  }
  const prepared = await pool(jobs, 8, async ({ file, scaleFor }) => {
    const rel = path.relative(PUBLIC_DIR, file).split(path.sep).join('/');
    const frame = await prepareFrame(file, rel, scaleFor);
    if (!frame) console.warn(`skip fully-transparent: ${rel}`);
    return frame;
  });
  const frames = prepared.filter(Boolean);
  console.log(`frames prepared: ${frames.length}`);

  const pages = pack(frames);
  console.log(`pages: ${pages.length}`);

  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });

  const pageJsonNames = pages.map((_, i) => `atlas-${i}.json`);
  await pool(pages, 4, async (pg, i) => {
    const imageName = `atlas-${i}.webp`;
    const jsonName = `atlas-${i}.json`;
    await sharp({
      create: { width: PAGE, height: PAGE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite(pg.frames.map((f) => ({ input: f.buf, left: f.px, top: f.py })))
      .webp({ quality: 92, alphaQuality: 100 })
      .toFile(path.join(OUT_DIR, imageName));

    const json = {
      frames: {},
      meta: {
        app: 'office-idle-war build-atlas',
        version: '1.0',
        image: imageName,
        format: 'RGBA8888',
        size: { w: PAGE, h: PAGE },
        scale: '1',
      },
    };
    for (const f of pg.frames) {
      json.frames[f.name] = {
        frame: { x: f.px, y: f.py, w: f.w, h: f.h },
        rotated: false,
        trimmed: f.trimmed,
        spriteSourceSize: f.trim,
        sourceSize: f.source,
      };
    }
    await writeFile(path.join(OUT_DIR, jsonName), JSON.stringify(json));
    console.log(`page ${i}: ${pg.frames.length} frames -> ${imageName}`);
  });

  // atlas.json = page 0 + related multi-packs (PixiJS standard entry).
  const first = JSON.parse(
    await (await import('node:fs/promises')).readFile(path.join(OUT_DIR, pageJsonNames[0]), 'utf8')
  );
  if (pageJsonNames.length > 1) {
    first.meta.related_multi_packs = pageJsonNames.slice(1);
  }
  await writeFile(path.join(OUT_DIR, 'atlas.json'), JSON.stringify(first));
  await writeFile(
    path.join(OUT_DIR, 'atlas-manifest.json'),
    JSON.stringify(
      { pages: pageJsonNames, frameCount: frames.length, pageSize: PAGE, generatedAt: new Date().toISOString() },
      null,
      2
    )
  );
  console.log('done');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
