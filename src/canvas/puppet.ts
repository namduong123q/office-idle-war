// Cutout puppet animation: characters are cut into jointed parts (head,
// torso, arms, legs) from their SIDE-PROFILE sprites (office-facing-left /
// arena-turned-180) and posed procedurally with forward kinematics, so they
// step leg-by-leg, raise the weapon arm, recoil, droop and fall instead of
// sliding as one stiff picture. Rigs live in public/parts/<slug>/<side>/
// (rig.json + part WebPs, produced by puppet-tools/cut_parts.py). Characters
// without a rig keep the pose-sprite path — this module returns false and
// the caller falls back.

import { assetUrl, getSpriteImage } from './artManifest';

export type PuppetRole = 'melee' | 'shooter' | 'mage';

export interface PuppetPart {
  name: string;
  file: string;
  parent: string | null;
  joint: string;
  z: number;
  pivot: [number, number];
  offset: [number, number];
  size: [number, number];
}

export interface PuppetRig {
  slug: string;
  facing: 'left' | 'right';
  role: PuppetRole;
  weaponArm: string;
  quadruped?: boolean;
  canvas: [number, number];
  feetY: number;
  anchorX: number;
  joints: Record<string, [number, number]>;
  parts: PuppetPart[];
}

export interface PuppetState {
  time: number;
  seed?: number;
  moving?: boolean;
  walkPhase?: number; // radians, advanced by distance travelled
  walkBlend?: number; // 0 idle .. 1 full walk
  attacking?: boolean;
  attackPhase?: number; // 0..1
  casting?: boolean;
  castPhase?: number; // 0..1
  hit?: number; // 1 at impact -> 0 recovered
  stunned?: boolean;
  death?: number; // 0 alive .. 1 fully fallen
  alpha?: number;
  flash?: boolean;
  squash?: number; // -1..1, applied around the feet like drawSpriteFx
}

// Rig registry: folder slug -> sides available. Add a slug here when its
// parts land in public/parts/<slug>/.
export const PUPPET_RIGS: Record<string, { left: boolean; right: boolean }> = {
  'gate-keeper': { left: true, right: true },
  'tax-officer': { left: true, right: true },
  'code-wizard': { left: true, right: true },
  'ledger-witch': { left: true, right: true },
  'iron-gate': { left: true, right: true },
  'warm-heart': { left: true, right: true },
  'stamp-master': { left: true, right: true },
  'deal-closer': { left: true, right: true },
  'strategist': { left: true, right: true },
  'viral-queen': { left: true, right: true },
  'truong-ve-si': { left: true, right: true },
  'team-spirit': { left: true, right: true },
  'shadow-executive': { left: true, right: true },
  'telesales': { left: true, right: true },
  'sprinter': { left: true, right: true },
  'senior-inspector': { left: true, right: true },
  'stamp-officer': { left: true, right: true },
  'drone-operator': { left: true, right: true },
  'undercover-auditor': { left: true, right: true },
  'audit-robot': { left: true, right: true },
  'chief-inspector': { left: true, right: true },
  'shredder-golem': { left: true, right: true },
  'office-cat': { left: true, right: true },
};

const rigCache = new Map<string, PuppetRig | null>();
const rigLoading = new Set<string>();

export function loadPuppetRig(slug: string, side: 'left' | 'right'): PuppetRig | null {
  const key = `${slug}/${side}`;
  if (rigCache.has(key)) return rigCache.get(key) ?? null;
  if (!PUPPET_RIGS[slug]?.[side]) return null;
  if (!rigLoading.has(key)) {
    rigLoading.add(key);
    // Offline demo (file://) embeds rig JSONs on window; fetch is blocked
    // there, so prefer the embedded copy when present.
    const embedded = (globalThis as any).__EMBEDDED_RIGS__?.[`parts/${slug}/${side}`];
    if (embedded) {
      rigCache.set(key, embedded as PuppetRig);
      for (const p of (embedded as PuppetRig).parts) getSpriteImage(`/parts/${slug}/${side}/${p.file}`);
      return embedded as PuppetRig;
    }
    fetch(assetUrl(`/parts/${slug}/${side}/rig.json`))
      .then((r) => (r.ok ? r.json() : null))
      .then((rig: PuppetRig | null) => {
        rigCache.set(key, rig);
        if (rig) {
          for (const p of rig.parts) getSpriteImage(`/parts/${slug}/${side}/${p.file}`);
        }
      })
      .catch(() => rigCache.set(key, null));
  }
  return null;
}

export function preloadPuppets(slugs?: string[]): void {
  // Default: every rig. Callers in battle pass only the participants'
  // slugs — loading all 46 rigs at once spikes memory on weak devices.
  for (const slug of slugs ?? Object.keys(PUPPET_RIGS)) {
    loadPuppetRig(slug, 'left');
    loadPuppetRig(slug, 'right');
  }
}

// ---- pose math (mirrors puppet-tools/preview_fk.py) ----

type Angles = Record<string, number>;

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function chain3(p: number, v0: number, v1: number, v2: number, v3: number): number {
  if (p < 0.35) return lerp(v0, v1, smooth(0, 0.35, p));
  if (p < 0.55) return lerp(v1, v2, smooth(0.35, 0.55, p));
  return lerp(v2, v3, smooth(0.55, 1, p));
}

interface PoseOut {
  A: Angles;
  rootA: number;
  rootDx: number;
  rootDy: number;
}

function zeroAngles(): Angles {
  return {
    head: 0, torso: 0, upperArmNear: 0, forearmNear: 0, upperArmFar: 0,
    forearmFar: 0, thighNear: 0, shinNear: 0, thighFar: 0, shinFar: 0,
    legBackNear: 0, legBackFar: 0, tail: 0,
  };
}

function idlePose(t: number, seed: number): PoseOut {
  const A = zeroAngles();
  A.torso = 0.02 * Math.sin(t * 1.8 + seed);
  A.head = 0.045 * Math.sin(t * 0.9 + seed + 1);
  A.upperArmNear = 0.035 * Math.sin(t * 1.8 + seed + Math.PI);
  A.upperArmFar = 0.035 * Math.sin(t * 1.8 + seed);
  A.forearmNear = -0.04 + 0.02 * Math.sin(t * 1.8 + seed);
  A.forearmFar = -0.03;
  return { A, rootA: 0, rootDx: 0, rootDy: 2.5 * Math.sin(t * 1.8 + seed) };
}

function walkPose(ph: number): PoseOut {
  const A = zeroAngles();
  const s = Math.sin(ph);
  const sf = Math.sin(ph + Math.PI);
  A.thighNear = -0.55 * s;
  A.thighFar = -0.55 * sf;
  A.shinNear = 0.08 + 0.8 * Math.pow(Math.max(0, Math.sin(ph - 0.9)), 1.3);
  A.shinFar = 0.08 + 0.8 * Math.pow(Math.max(0, Math.sin(ph + Math.PI - 0.9)), 1.3);
  A.upperArmNear = 0.38 * s;
  A.upperArmFar = 0.38 * sf;
  A.forearmNear = -0.18 + 0.1 * Math.sin(ph + 0.7);
  A.forearmFar = -0.18 + 0.1 * Math.sin(ph + Math.PI + 0.7);
  A.torso = -0.07 + 0.03 * Math.sin(2 * ph);
  A.head = 0.05 * Math.sin(2 * ph + 1);
  return { A, rootA: 0, rootDx: 0, rootDy: -11 * Math.abs(Math.cos(ph)) };
}

// Poses are authored for a LEFT-facing character (positive angle swings a
// limb toward the facing side / forward). Right-facing rigs negate the
// angular channels so the same choreography reads forward on both sides.
function applyFacing(pose: PoseOut, facing: 'left' | 'right'): PoseOut {
  if (facing === 'left') return pose;
  for (const k of Object.keys(pose.A)) pose.A[k] = -pose.A[k];
  pose.rootA = -pose.rootA;
  pose.rootDx = -pose.rootDx;
  return pose;
}

function attackPose(p: number, role: PuppetRole, rig: PuppetRig): PoseOut {
  const A = zeroAngles();
  let rootDy = 0;
  if (role === 'melee') {
    // Overhead chop computed from the weapon arm's rest direction so arms
    // that start raised/forward (stamp, hammer) chop forward too.
    const far = rig.weaponArm === 'far';
    const sh = rig.joints[far ? 'shoulderFar' : 'shoulder'];
    const el = rig.joints[far ? 'elbowFar' : 'elbow'];
    const restDir = sh && el
      ? Math.atan2(el[1] - sh[1], (rig.facing === 'right' ? -1 : 1) * (el[0] - sh[0]))
      : 1.57;
    const chop = chain3(p, 0, 4.3 - restDir, 2.1 - restDir, 0);
    const whip = chain3(p, 0, -0.55, 0.35, 0);
    if (far) {
      A.upperArmFar = chop; A.forearmFar = whip;
      A.upperArmNear = chain3(p, 0, -0.3, 0.2, 0);
    } else {
      A.upperArmNear = chop; A.forearmNear = whip;
      A.upperArmFar = chain3(p, 0, -0.3, 0.2, 0);
    }
    A.torso = chain3(p, 0, -0.14, 0.16, 0);
    const env = Math.sin(Math.PI * Math.min(1, p * 1.1));
    A.thighNear = -0.14 * env; A.shinNear = 0.18 * env;
    A.thighFar = 0.1 * env; A.shinFar = 0.12 * env;
    rootDy = 7 * env;
  } else if (role === 'shooter') {
    // Raise the weapon arm to a forward-up world direction, computed from
    // the arm's rest direction so behind-the-back arms (phone, knife) and
    // forward arms (bell, book) both end up raised in front.
    const far = rig.weaponArm === 'far';
    const sh = rig.joints[far ? 'shoulderFar' : 'shoulder'];
    const el = rig.joints[far ? 'elbowFar' : 'elbow'];
    // rest direction normalized to left-facing (poses are authored left)
    const restDir = sh && el
      ? Math.atan2(el[1] - sh[1], (rig.facing === 'right' ? -1 : 1) * (el[0] - sh[0]))
      : 1.57;
    const raise = chain3(p, 0, 3.95 - restDir, 3.55 - restDir, 0);
    const fold = chain3(p, 0, -0.55, -0.25, 0);
    if (far) {
      A.upperArmFar = raise; A.forearmFar = fold;
      A.upperArmNear = chain3(p, 0, -0.25, 0.15, 0);
    } else {
      A.upperArmNear = raise; A.forearmNear = fold;
    }
    A.torso = chain3(p, 0, -0.05, -0.1, 0);
    A.head = chain3(p, 0, -0.06, -0.06, 0);
  } else {
    const far = rig.weaponArm === 'far';
    const sh = rig.joints[far ? 'shoulderFar' : 'shoulder'];
    const el = rig.joints[far ? 'elbowFar' : 'elbow'];
    const restDir = sh && el
      ? Math.atan2(el[1] - sh[1], (rig.facing === 'right' ? -1 : 1) * (el[0] - sh[0]))
      : 1.57;
    const raise = chain3(p, 0, 4.25 - restDir, 3.95 - restDir, 0);
    const fold = chain3(p, 0, -1.1, -0.7, 0);
    if (far) {
      A.upperArmFar = raise; A.forearmFar = fold;
    } else {
      A.upperArmNear = raise; A.forearmNear = fold;
    }
    A.torso = chain3(p, 0, -0.07, 0.1, 0);
    A.head = chain3(p, 0, -0.12, -0.05, 0);
  }
  A.head += A.torso * 0.5;
  return { A, rootA: 0, rootDx: 0, rootDy };
}

function castPose(p: number): PoseOut {
  const A = zeroAngles();
  const hop = Math.sin(Math.PI * Math.min(1, p * 1.15));
  A.upperArmNear = chain3(p, 0, 2.3, 1.95, 0);
  A.forearmNear = chain3(p, 0, -1.2, -0.85, 0);
  A.upperArmFar = chain3(p, 0, 1.9, 1.6, 0);
  A.forearmFar = chain3(p, 0, -1.0, -0.7, 0);
  A.torso = chain3(p, 0, -0.13, 0.2, 0);
  A.head = chain3(p, 0, -0.15, 0.05, 0);
  A.thighNear = 0.35 * hop; A.shinNear = 0.5 * hop;
  A.thighFar = 0.15 * hop; A.shinFar = 0.35 * hop;
  return { A, rootA: 0, rootDx: 0, rootDy: -30 * hop };
}

function composeCatPose(st: PuppetState, facing: 'left' | 'right'): PoseOut {
  const t = st.time;
  const seed = st.seed ?? 0;
  const A = zeroAngles();
  const death = st.death ?? 0;
  if (death > 0) {
    const e = death * death;
    A.head = 0.35 * e;
    A.thighNear = -0.3 * e; A.shinNear = 0.5 * e;
    A.thighFar = 0.2 * e; A.shinFar = 0.4 * e;
    A.legBackNear = 0.25 * e; A.legBackFar = -0.2 * e;
    A.tail = 0.4 * e;
    return applyFacing({ A, rootA: 1.35 * e, rootDx: 0, rootDy: 0 }, facing);
  }
  let rootDy = 0;
  if (st.casting) {
    const p = Math.min(1, Math.max(0, st.castPhase ?? 0));
    const hop = Math.sin(Math.PI * Math.min(1, p * 1.15));
    A.thighNear = chain3(p, 0, 1.5, 1.1, 0);
    A.thighFar = chain3(p, 0, 1.3, 0.9, 0);
    A.shinNear = -0.3 * hop; A.shinFar = -0.3 * hop;
    A.legBackNear = 0.35 * hop; A.legBackFar = 0.35 * hop;
    A.head = -0.18 * hop;
    A.tail = 0.3 * hop;
    rootDy = -26 * hop;
  } else if (st.attacking) {
    const p = Math.min(1, Math.max(0, st.attackPhase ?? 0));
    A.thighNear = chain3(p, 0, 1.25, 0.35, 0);
    A.shinNear = chain3(p, 0, -0.5, 0.25, 0);
    A.head = chain3(p, 0, -0.12, 0.08, 0);
    A.torso = chain3(p, 0, -0.05, 0.06, 0);
    A.tail = 0.2 * Math.sin(Math.PI * p);
  } else if (st.stunned) {
    A.head = -0.28 + 0.06 * Math.sin(t * 2.6 + seed);
    A.tail = 0.05;
  } else {
    const blend = st.walkBlend ?? (st.moving ? 1 : 0);
    const ph = st.walkPhase ?? 0;
    const s = Math.sin(ph);
    const sf = Math.sin(ph + Math.PI);
    // diagonal gait: front-near + back-far together, front-far + back-near
    A.thighNear = -0.5 * s * blend;
    A.thighFar = -0.5 * sf * blend;
    A.shinNear = (0.05 + 0.55 * Math.pow(Math.max(0, Math.sin(ph - 0.9)), 1.3)) * blend;
    A.shinFar = (0.05 + 0.55 * Math.pow(Math.max(0, Math.sin(ph + Math.PI - 0.9)), 1.3)) * blend;
    A.legBackNear = A.thighFar * 0.95;
    A.legBackFar = A.thighNear * 0.95;
    A.head = 0.04 * Math.sin(t * 0.9 + seed + 1) + 0.03 * Math.sin(2 * ph) * blend;
    A.tail = 0.14 * Math.sin(t * 1.4 + seed) + 0.1 * Math.sin(2 * ph + 0.5) * blend;
    A.torso = 0.015 * Math.sin(t * 1.8 + seed);
    rootDy = lerp(2 * Math.sin(t * 1.8 + seed), -8 * Math.abs(Math.cos(ph)), blend);
  }
  const h = st.hit ?? 0;
  if (h > 0) {
    A.head += 0.25 * h;
    A.thighNear += -0.3 * h;
    A.tail += 0.3 * h;
  }
  return applyFacing({ A, rootA: 0, rootDx: (st.hit ?? 0) * 10, rootDy }, facing);
}

function composePose(rig: PuppetRig, st: PuppetState): PoseOut {
  if (rig.quadruped) return composeCatPose(st, rig.facing);
  const t = st.time;
  const seed = st.seed ?? 0;
  const death = st.death ?? 0;
  if (death > 0) {
    const A = zeroAngles();
    const e = death * death;
    A.head = 0.3 * e;
    A.upperArmNear = 0.55 * e; A.forearmNear = 0.7 * e;
    A.upperArmFar = -0.4 * e; A.forearmFar = 0.5 * e;
    A.thighNear = -0.18 * e; A.shinNear = 0.4 * e;
    A.thighFar = 0.12 * e; A.shinFar = 0.3 * e;
    A.torso = 0.1 * e;
    return applyFacing({ A, rootA: 1.45 * e, rootDx: 0, rootDy: 0 }, rig.facing);
  }
  let pose: PoseOut;
  if (st.casting) {
    pose = castPose(Math.min(1, Math.max(0, st.castPhase ?? 0)));
  } else if (st.attacking) {
    pose = attackPose(Math.min(1, Math.max(0, st.attackPhase ?? 0)), rig.role, rig);
  } else if (st.stunned) {
    const A = zeroAngles();
    A.head = -0.3 + 0.07 * Math.sin(t * 2.6 + seed);
    A.torso = -0.06 + 0.03 * Math.sin(t * 2.6 + seed + 1);
    A.upperArmNear = 0.12; A.forearmNear = 0.1;
    A.upperArmFar = 0.1; A.forearmFar = 0.08;
    pose = { A, rootA: 0.04 * Math.sin(t * 2.6 + seed + 1), rootDx: 0, rootDy: 0 };
  } else {
    const blend = st.walkBlend ?? (st.moving ? 1 : 0);
    if (blend > 0.01) {
      const walk = walkPose(st.walkPhase ?? 0);
      const idle = idlePose(t, seed);
      const A = zeroAngles();
      for (const k of Object.keys(A)) A[k] = lerp(idle.A[k], walk.A[k], blend);
      pose = {
        A, rootA: 0, rootDx: 0,
        rootDy: lerp(idle.rootDy, walk.rootDy, blend),
      };
    } else {
      pose = idlePose(t, seed);
    }
  }
  // weapon in the far hand: cast choreography gives the far arm the bigger
  // raise (attack handles the far arm inside attackPose)
  if (rig.weaponArm === 'far' && st.casting) {
    const ua = pose.A.upperArmNear; pose.A.upperArmNear = pose.A.upperArmFar; pose.A.upperArmFar = ua;
    const fa = pose.A.forearmNear; pose.A.forearmNear = pose.A.forearmFar; pose.A.forearmFar = fa;
  }
  // far forearm counter-rotates so a held prop (coffee cup) stays level
  if (rig.weaponArm !== 'far' && (st.casting || st.attacking || (st.walkBlend ?? 0) > 0.01 || st.moving)) {
    pose.A.forearmFar -= pose.A.upperArmFar * 0.55;
  }
  // hit reaction overlays on top of the base pose (recoil backward)
  const h = st.hit ?? 0;
  if (h > 0) {
    pose.A.torso += 0.22 * h;
    pose.A.head += 0.3 * h;
    pose.A.upperArmNear += -0.35 * h;
    pose.A.forearmNear += 0.3 * h;
    pose.A.upperArmFar += 0.3 * h;
    pose.A.forearmFar += -0.25 * h;
    pose.A.thighNear += -0.08 * h;
    pose.A.shinNear += 0.1 * h;
    pose.rootDx += 12 * h;
  }
  return applyFacing(pose, rig.facing);
}

// ---- rendering ----

// Parts are pre-scaled once at load: drawing 130 rotated full-resolution
// crops per frame is needlessly expensive on weak devices; a 0.3x source
// (character ~300px tall) is still sharper than the ~128px on-screen size.
const PART_PRESCALE = 0.3;
const scaledPartCache = new Map<string, HTMLCanvasElement>();

function scaledPart(slug: string, side: string, part: PuppetPart, img: HTMLImageElement): HTMLCanvasElement {
  const key = `${slug}/${side}/${part.name}`;
  let c = scaledPartCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(part.size[0] * PART_PRESCALE));
    c.height = Math.max(1, Math.round(part.size[1] * PART_PRESCALE));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    scaledPartCache.set(key, c);
  }
  return c;
}

// Rotated-part cache: walk/attack angles repeat every cycle, so rasterizing
// each (part, angle bucket, scale bucket) once and blitting it axis-aligned
// afterwards keeps even CPU-raster devices fast. LRU-capped.
const rotatedCache = new Map<string, { canvas: HTMLCanvasElement; cx: number; cy: number }>();
const ROTATED_CACHE_MAX = 800;
const ANGLE_BUCKET = 0.035; // ~2 degrees

function rotatedPart(
  slug: string, side: string, part: PuppetPart, img: HTMLImageElement, ang: number, scale: number
): { canvas: HTMLCanvasElement; cx: number; cy: number } {
  const bucket = Math.round(ang / ANGLE_BUCKET);
  const scaleBucket = Math.round(scale * 24);
  const key = `${slug}/${side}/${part.name}/${bucket}/${scaleBucket}`;
  const hit = rotatedCache.get(key);
  if (hit) {
    rotatedCache.delete(key);
    rotatedCache.set(key, hit);
    return hit;
  }
  const src = scaledPart(slug, side, part, img);
  const w = part.size[0] * scale;
  const h = part.size[1] * scale;
  const diag = Math.ceil(Math.hypot(w, h)) + 4;
  let c = document.createElement('canvas');
  c.width = diag;
  c.height = diag;
  const cctx = c.getContext('2d')!;
  cctx.translate(diag / 2, diag / 2);
  cctx.rotate(bucket * ANGLE_BUCKET);
  cctx.drawImage(
    src,
    (part.offset[0] - part.pivot[0]) * scale,
    (part.offset[1] - part.pivot[1]) * scale,
    w, h
  );
  // Crop to content bbox so blits don't pay for transparent corners.
  // file:// demos taint the canvas (getImageData throws) — skip the
  // crop there and blit the full rotated canvas instead.
  let data: Uint8ClampedArray;
  try {
    data = cctx.getImageData(0, 0, diag, diag).data;
  } catch {
    const entry = { canvas: c, cx: diag / 2, cy: diag / 2 };
    rotatedCache.set(key, entry);
    return entry;
  }
  let minX = diag, minY = diag, maxX = -1, maxY = -1;
  for (let yy = 0; yy < diag; yy++) {
    for (let xx = 0; xx < diag; xx++) {
      if (data[(yy * diag + xx) * 4 + 3] > 4) {
        if (xx < minX) minX = xx;
        if (xx > maxX) maxX = xx;
        if (yy < minY) minY = yy;
        if (yy > maxY) maxY = yy;
      }
    }
  }
  let cx = diag / 2;
  let cy = diag / 2;
  if (maxX >= 0) {
    const cropped = document.createElement('canvas');
    cropped.width = maxX - minX + 1;
    cropped.height = maxY - minY + 1;
    cropped.getContext('2d')!.drawImage(c, -minX, -minY);
    c = cropped;
    cx = diag / 2 - minX;
    cy = diag / 2 - minY;
  }
  const entry = { canvas: c, cx, cy };
  rotatedCache.set(key, entry);
  if (rotatedCache.size > ROTATED_CACHE_MAX) {
    const oldest = rotatedCache.keys().next().value;
    if (oldest) rotatedCache.delete(oldest);
  }
  return entry;
}

const OFF_W = 400;
const OFF_H = 260;
const OFF_ANCHOR_X = 200;
const OFF_ANCHOR_Y = 225;
let offCanvas: HTMLCanvasElement | null = null;
let silCanvas: HTMLCanvasElement | null = null;

function getOff(): [CanvasRenderingContext2D, CanvasRenderingContext2D] {
  if (!offCanvas) {
    offCanvas = document.createElement('canvas');
    offCanvas.width = OFF_W; offCanvas.height = OFF_H;
    silCanvas = document.createElement('canvas');
    silCanvas.width = OFF_W; silCanvas.height = OFF_H;
  }
  return [offCanvas.getContext('2d')!, silCanvas!.getContext('2d')!];
}

/**
 * Draw a rigged character anchored by its feet at (x, baselineY), scaled so
 * the character is targetHeightPx tall (same convention as drawSprite).
 * `side` selects the left-facing or right-facing (turned-180) rig — real
 * turned artwork, never a mirror flip, so handedness is preserved.
 * Returns false when the rig or its images are not ready yet.
 */
export function drawPuppet(
  ctx: CanvasRenderingContext2D,
  slug: string,
  side: 'left' | 'right',
  x: number,
  baselineY: number,
  targetHeightPx: number,
  st: PuppetState
): boolean {
  const rig = loadPuppetRig(slug, side);
  if (!rig) return false;
  const imgs = new Map<string, HTMLImageElement>();
  for (const p of rig.parts) {
    const img = getSpriteImage(`/parts/${slug}/${side}/${p.file}`);
    if (!img) return false;
    imgs.set(p.name, img);
  }
  const pose = composePose(rig, st);
  const byName = new Map(rig.parts.map((p) => [p.name, p]));
  // Coat/dress rigs have no thigh parts: fold the thigh swing into the shin.
  if (!byName.has('thighNear')) {
    pose.A.shinNear = (pose.A.shinNear ?? 0) + (pose.A.thighNear ?? 0);
    pose.A.shinFar = (pose.A.shinFar ?? 0) + (pose.A.thighFar ?? 0);
  }
  const world = new Map<string, { pos: [number, number]; ang: number }>();
  const anchor: [number, number] = [rig.anchorX, rig.feetY];

  const solve = (name: string): { pos: [number, number]; ang: number } => {
    const hit = world.get(name);
    if (hit) return hit;
    const part = byName.get(name)!;
    const pivot = part.pivot;
    let out: { pos: [number, number]; ang: number };
    const parentPart = part.parent ? byName.get(part.parent) : undefined;
    if (!part.parent || !parentPart) {
      const ox = pivot[0] - anchor[0];
      const oy = pivot[1] - anchor[1];
      const c = Math.cos(pose.rootA);
      const s = Math.sin(pose.rootA);
      out = {
        pos: [anchor[0] + ox * c - oy * s + pose.rootDx, anchor[1] + ox * s + oy * c + pose.rootDy],
        ang: pose.rootA + (pose.A[name] ?? 0),
      };
    } else {
      const pw = solve(part.parent);
      const pp = byName.get(part.parent)!.pivot;
      const ox = pivot[0] - pp[0];
      const oy = pivot[1] - pp[1];
      const c = Math.cos(pw.ang);
      const s = Math.sin(pw.ang);
      out = {
        pos: [pw.pos[0] + ox * c - oy * s, pw.pos[1] + ox * s + oy * c],
        ang: pw.ang + (pose.A[name] ?? 0),
      };
    }
    world.set(name, out);
    return out;
  };

  const scale = targetHeightPx / 1000;
  const squash = st.squash ?? 0;

  const drawParts = (c: CanvasRenderingContext2D) => {
    // A far-hand weapon (phone, bell, hammer, knife) reaches forward when
    // attacking/casting, so its arm must draw in front of the torso then.
    const farArmFront = rig.weaponArm === 'far' && (st.attacking || st.casting);
    const ordered = farArmFront
      ? [...rig.parts].sort((a, b) => effZ(a) - effZ(b))
      : rig.parts;
    function effZ(p: PuppetPart): number {
      if (p.name === 'upperArmFar') return 7.5;
      if (p.name === 'forearmFar') return 8.5;
      return p.z;
    }
    for (const part of ordered) {
      const w = solve(part.name);
      const rot = rotatedPart(slug, side, part, imgs.get(part.name)!, w.ang, scale);
      c.save();
      c.translate(w.pos[0], w.pos[1]);
      c.drawImage(rot.canvas, -rot.cx / scale, -rot.cy / scale, rot.canvas.width / scale, rot.canvas.height / scale);
      c.restore();
    }
  };

  if (!st.flash) {
    // Fast path: draw parts straight to the target canvas.
    ctx.save();
    if ((st.alpha ?? 1) < 1) ctx.globalAlpha = st.alpha ?? 1;
    ctx.translate(Math.round(x), baselineY);
    if (squash !== 0) ctx.scale(1 - squash * 0.05, 1 + squash * 0.08);
    ctx.scale(scale, scale);
    ctx.translate(-anchor[0], -anchor[1]);
    drawParts(ctx);
    ctx.restore();
    return true;
  }

  // Flash path: render to an offscreen so a white silhouette can overlay.
  const [octx, sctx] = getOff();
  octx.clearRect(0, 0, OFF_W, OFF_H);
  octx.save();
  octx.translate(OFF_ANCHOR_X, OFF_ANCHOR_Y);
  octx.scale(scale, scale);
  octx.translate(-anchor[0], -anchor[1]);
  drawParts(octx);
  octx.restore();

  ctx.save();
  if ((st.alpha ?? 1) < 1) ctx.globalAlpha = st.alpha ?? 1;
  ctx.translate(Math.round(x), baselineY);
  if (squash !== 0) ctx.scale(1 - squash * 0.05, 1 + squash * 0.08);
  ctx.drawImage(offCanvas!, -OFF_ANCHOR_X, -OFF_ANCHOR_Y);
  sctx.clearRect(0, 0, OFF_W, OFF_H);
  sctx.drawImage(offCanvas!, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#FFFFFF';
  sctx.fillRect(0, 0, OFF_W, OFF_H);
  sctx.globalCompositeOperation = 'source-over';
  // Hit-flash silhouette fades with the remaining flash time and never
  // covers the character fully — a tank hit repeatedly must not read as a
  // white cutout.
  ctx.globalAlpha = 0.45 * Math.min(1, st.hit ?? 1) * (st.alpha ?? 1);
  ctx.drawImage(silCanvas!, -OFF_ANCHOR_X, -OFF_ANCHOR_Y);
  ctx.restore();
  return true;
}
