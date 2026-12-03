// Skeletal rig renderer for Canvas 2D.
//
// Forward kinematics over the bone tree, rigid part drawing with joint
// overlap, optional linear-blend mesh skinning for parts that carry a mesh
// (torso), white hit-flash variants, and socket lookup for VFX anchoring.
// Falls back cleanly (returns false) until rig data + images are loaded, so
// callers keep the static-sprite path as the safety net.

import { assetUrl } from '../artManifest';
import { samplePose } from './animations';
import { expressionForState } from './expressions';
import {
  BonePose, PoseMap, RigDef, RigDrawState, RigFacing, RigPartDef, zeroPose,
} from './types';

interface LoadedRig {
  def: RigDef;
  images: Map<string, HTMLImageElement>;
  white: Map<string, HTMLCanvasElement>;
  ready: boolean;
}

const cache = new Map<string, LoadedRig>();
const failed = new Set<string>();

function rigKey(folder: string, facing: RigFacing): string {
  return `${folder}/${facing}`;
}

export function rigUrl(folder: string, facing: RigFacing): string {
  return assetUrl(`/rigs/${folder}/${facing}/rig.json`);
}

function loadRig(folder: string, facing: RigFacing): LoadedRig | null {
  const key = rigKey(folder, facing);
  if (failed.has(key)) return null;
  let entry = cache.get(key);
  if (entry) return entry.ready ? entry : null;
  entry = { def: null as unknown as RigDef, images: new Map(), white: new Map(), ready: false };
  cache.set(key, entry);
  // Offline demo embeds rig JSONs on window (fetch is blocked on file://).
  const embedded = (globalThis as any).__EMBEDDED_RIGS__?.[`rigs/${folder}/${facing}`];
  const defPromise: Promise<RigDef> = embedded
    ? Promise.resolve(embedded as RigDef)
    : fetch(rigUrl(folder, facing)).then((r) => {
        if (!r.ok) throw new Error(`rig ${r.status}`);
        return r.json();
      });
  defPromise
    .then((def: RigDef) => {
      entry!.def = def;
      const jobs: Array<[string, string]> = [];
      for (const part of def.parts) {
        jobs.push([part.name, part.image]);
        if (part.variants) {
          for (const [expr, file] of Object.entries(part.variants)) {
            if (file) jobs.push([`${part.name}@${expr}`, file]);
          }
        }
      }
      let pending = jobs.length;
      if (pending === 0) {
        entry!.ready = true;
        return;
      }
      for (const [key, file] of jobs) {
        const img = new Image();
        img.onload = () => {
          entry!.images.set(key, img);
          pending -= 1;
          if (pending <= 0) entry!.ready = true;
        };
        img.onerror = () => {
          pending -= 1;
          if (pending <= 0) entry!.ready = entry!.images.size > 0;
        };
        img.src = assetUrl(`/rigs/${folder}/${facing}/${file}`);
      }
    })
    .catch(() => {
      failed.add(key);
      cache.delete(key);
    });
  return null;
}

export function preloadRigs(folders: string[]): void {
  for (const folder of folders) {
    loadRig(folder, 'left');
    loadRig(folder, 'right');
    loadRig(folder, 'front');
    loadRig(folder, 'back');
    loadRig(folder, 'front-left');
    loadRig(folder, 'front-right');
    loadRig(folder, 'back-left');
    loadRig(folder, 'back-right');
  }
}

export function isRigReady(folder: string, facing: RigFacing): boolean {
  const entry = cache.get(rigKey(folder, facing));
  return !!entry?.ready;
}

// --- 2D affine matrices -----------------------------------------------------

interface Mat { a: number; b: number; c: number; d: number; e: number; f: number }
const IDENTITY: Mat = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

function mul(m: Mat, n: Mat): Mat {
  return {
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
    e: m.a * n.e + m.c * n.f + m.e,
    f: m.b * n.e + m.d * n.f + m.f,
  };
}
const translate = (x: number, y: number): Mat => ({ a: 1, b: 0, c: 0, d: 1, e: x, f: y });
const rotate = (r: number): Mat => {
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { a: c, b: s, c: -s, d: c, e: 0, f: 0 };
};
const scaleM = (x: number, y: number): Mat => ({ a: x, b: 0, c: 0, d: y, e: 0, f: 0 });
const applyM = (m: Mat, x: number, y: number): [number, number] => [
  m.a * x + m.c * y + m.e,
  m.b * x + m.d * y + m.f,
];

/**
 * Compute world matrices per bone. A bone's matrix maps rest rig-space points
 * attached to that bone into posed rig space:
 *   world(p) = bonePos + R(worldRot) * S * (p - boneRestPos)
 */
function computeBoneWorlds(rig: RigDef, pose: PoseMap): Map<string, Mat> {
  const worlds = new Map<string, Mat>();
  const restByName = new Map(rig.bones.map((b) => [b.name, b]));
  for (const bone of rig.bones) {
    const p: BonePose = pose.get(bone.name) ?? zeroPose();
    if (!bone.parent) {
      const pos: [number, number] = [bone.x + p.tx, bone.y + p.ty];
      const m = mul(
        translate(pos[0], pos[1]),
        mul(rotate((bone.restRot ?? 0) + p.rot), mul(scaleM(p.sx, p.sy), translate(-bone.x, -bone.y)))
      );
      worlds.set(bone.name, m);
      continue;
    }
    const parentWorld = worlds.get(bone.parent) ?? IDENTITY;
    const parentRest = restByName.get(bone.parent)!;
    // Joint position: parent transform applied to this bone's rest point
    // (plus its own pose offset, expressed in parent space).
    const joint = applyM(parentWorld, bone.x + p.tx, bone.y + p.ty);
    void parentRest;
    const parentRot = Math.atan2(parentWorld.b, parentWorld.a);
    const m = mul(
      translate(joint[0], joint[1]),
      mul(rotate(parentRot + (bone.restRot ?? 0) + p.rot), mul(scaleM(p.sx, p.sy), translate(-bone.x, -bone.y)))
    );
    worlds.set(bone.name, m);
  }
  return worlds;
}

function whiteVersion(entry: LoadedRig, part: RigPartDef, imgKey?: string): HTMLCanvasElement | null {
  const key = imgKey ?? part.name;
  const hit = entry.white.get(key);
  if (hit) return hit;
  const img = entry.images.get(key);
  if (!img) return null;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  if (!g) return null;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, c.width, c.height);
  entry.white.set(key, c);
  return c;
}

function drawMeshPart(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  part: RigPartDef,
  worlds: Map<string, Mat>,
  base: Mat
): void {
  const mesh = part.mesh!;
  const own = worlds.get(part.bone) ?? IDENTITY;
  const blend = worlds.get(mesh.blendBone) ?? own;
  const cols = mesh.cols + 1;
  const rows = mesh.rows + 1;
  const verts: Array<[number, number]> = [];
  for (let i = 0; i < cols * rows; i++) {
    const x = mesh.verts[i * 2];
    const y = mesh.verts[i * 2 + 1];
    const w = mesh.weights[i];
    const [ax, ay] = applyM(own, x, y);
    const [bx, by] = applyM(blend, x, y);
    verts.push([ax * w + bx * (1 - w), ay * w + by * (1 - w)]);
  }
  const [bx0, by0, bw, bh] = part.box;
  const src = (i: number): [number, number] => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return [bx0 + (bw * col) / mesh.cols, by0 + (bh * row) / mesh.rows];
  };
  const tri = (i0: number, i1: number, i2: number) => {
    const [sx0, sy0] = src(i0);
    const [sx1, sy1] = src(i1);
    const [sx2, sy2] = src(i2);
    const [dx0, dy0] = applyM(base, verts[i0][0], verts[i0][1]);
    const [dx1, dy1] = applyM(base, verts[i1][0], verts[i1][1]);
    const [dx2, dy2] = applyM(base, verts[i2][0], verts[i2][1]);
    const det = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
    if (Math.abs(det) < 1e-6) return;
    const a = ((dx1 - dx0) * (sy2 - sy0) - (dx2 - dx0) * (sy1 - sy0)) / det;
    const b = ((dy1 - dy0) * (sy2 - sy0) - (dy2 - dy0) * (sy1 - sy0)) / det;
    const c = ((dx2 - dx0) * (sx1 - sx0) - (dx1 - dx0) * (sx2 - sx0)) / det;
    const d = ((dy2 - dy0) * (sx1 - sx0) - (dy1 - dy0) * (sx2 - sx0)) / det;
    const e = dx0 - a * sx0 - c * sy0;
    const f = dy0 - b * sx0 - d * sy0;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(dx0, dy0);
    ctx.lineTo(dx1, dy1);
    ctx.lineTo(dx2, dy2);
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, bx0, by0, bw, bh);
    ctx.restore();
  };
  for (let r = 0; r < mesh.rows; r++) {
    for (let c = 0; c < mesh.cols; c++) {
      const i = r * cols + c;
      tri(i, i + 1, i + cols);
      tri(i + 1, i + cols + 1, i + cols);
    }
  }
}

export interface RigDrawOptions {
  /** Draw even when qa.enabled is false (preview/QA pages). */
  force?: boolean;
  /** Horizontal squash around the feet anchor (360 turn interpolation). */
  scaleX?: number;
}

/**
 * Draw a rigged character anchored by its feet at (x, baselineY), scaled so
 * the character is targetHeightPx tall. Returns false when the rig is not
 * loaded or not QA-enabled (caller falls back to the static sprite).
 */
export function drawRiggedCharacter(
  ctx: CanvasRenderingContext2D,
  folder: string,
  facing: RigFacing,
  x: number,
  baselineY: number,
  targetHeightPx: number,
  state: RigDrawState,
  opts: RigDrawOptions = {}
): boolean {
  const entry = loadRig(folder, facing);
  if (!entry) return false;
  const rig = entry.def;
  if (!opts.force && !rig.qa.enabled) return false;
  const pose = samplePose(rig, state);
  const worlds = computeBoneWorlds(rig, pose);
  const s = targetHeightPx / rig.characterHeight;
  // Compose with the caller's current transform (camera scale/offset):
  // part drawing uses setTransform, which would otherwise discard it and
  // draw the character at raw rig coordinates.
  const cur = ctx.getTransform();
  const curMat: Mat = { a: cur.a, b: cur.b, c: cur.c, d: cur.d, e: cur.e, f: cur.f };
  const base = mul(
    curMat,
    mul(
      translate(x, baselineY),
      mul(scaleM(s * (opts.scaleX ?? 1), s), translate(-rig.root[0], -rig.root[1]))
    )
  );
  const alpha = state.alpha ?? 1;
  const expression = expressionForState(state);
  const parts = [...rig.parts].sort((a, b) => a.z - b.z);
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  for (const part of parts) {
    const variantKey = part.variants?.[expression] ? `${part.name}@${expression}` : undefined;
    const imgKey = variantKey && entry.images.has(variantKey) ? variantKey : part.name;
    const img = entry.images.get(imgKey);
    if (!img) continue;
    const world = worlds.get(part.bone) ?? IDENTITY;
    if (part.mesh) {
      drawMeshPart(ctx, img, part, worlds, base);
    } else {
      const m = mul(base, world);
      ctx.save();
      ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      ctx.drawImage(img, part.box[0], part.box[1], part.box[2], part.box[3]);
      ctx.restore();
    }
    if (state.flash) {
      const wc = whiteVersion(entry, part, imgKey);
      if (wc) {
        const m = mul(base, world);
        ctx.save();
        ctx.globalAlpha = alpha * 0.45;
        ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
        ctx.drawImage(wc, part.box[0], part.box[1], part.box[2], part.box[3]);
        ctx.restore();
      }
    }
  }
  ctx.restore();
  return true;
}

/** World position of a socket (e.g. handNear) for VFX anchoring. */
export function rigSocketWorld(
  folder: string,
  facing: RigFacing,
  socket: string,
  x: number,
  baselineY: number,
  targetHeightPx: number,
  state: RigDrawState
): [number, number] | null {
  const entry = loadRig(folder, facing);
  if (!entry) return null;
  const rig = entry.def;
  const boneName = rig.sockets[socket] ?? socket;
  const bone = rig.bones.find((b) => b.name === boneName);
  if (!bone) return null;
  const pose = samplePose(rig, state);
  const worlds = computeBoneWorlds(rig, pose);
  const world = worlds.get(boneName) ?? IDENTITY;
  const s = targetHeightPx / rig.characterHeight;
  const base = mul(
    translate(x, baselineY),
    mul(scaleM(s, s), translate(-rig.root[0], -rig.root[1]))
  );
  const [px, py] = applyM(world, bone.x, bone.y);
  return applyM(base, px, py);
}
