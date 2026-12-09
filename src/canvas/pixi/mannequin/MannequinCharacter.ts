// MannequinCharacter: PixiJS renderer for mannequin (ma no canh) rigs v3.
//
// Each body segment is a Pixi Mesh whose vertices are skinned on the CPU
// (linear blend skinning, <=4 bones/vertex) into the position buffer every
// frame. Segments carry round joint disks painted into both neighbours, so
// elbows/knees/shoulders stay closed at any angle and the dense mesh rows
// near joints keep the bold outline smooth while bending.
//
// Motion reuses the studio clip library (src/canvas/rig): the same sampled
// pose drives every direction set, so gait/attack rhythm survives turns.
// On top of the authored FK clips this layer adds:
//   - two-bone IK for legs (foot planting from gait phase) and for the
//     striking arm (reach toward the strike point),
//   - spring secondary motion for coat skirt / props / head lag,
//   - death limb loosening (joints droop as the body falls),
//   - expression head swaps synced to clip rhythm (pain on the hit frame,
//     exhausted below 30% HP, seeded blink/yawn at rest),
//   - 8-direction selection: 22.5deg buckets, sin squash to 0.78 at bucket
//     edges, 6deg crossfade between neighbouring sets.
//
// Textures load per part today. Atlas integration point: pass
// `atlasTextures` (part name -> Texture) in options, or call
// setAtlasTextures() once the Pixi core atlas lands; geometry/UVs are
// part-local either way.

import { Assets, Container, Graphics, Mesh, MeshGeometry, Point, Texture } from 'pixi.js';
import { CLIP_DURATION, samplePose } from '../../rig/animations';
import { expressionForState } from '../../rig/expressions';
import { clamp01, wrapAngle } from '../../rig/poseUtil';
import type { BonePose, PoseMap, RigDef, RigDrawState } from '../../rig/types';
import { zeroPose } from '../../rig/types';
import { ensurePixelTextureDefaults } from '../PixiApp';
import type {
  ExpressionName, MannequinFacing, MannequinPartDef, MannequinRigDef, MannequinState, RigClipName,
} from './types';

export interface MannequinOptions {
  /** Base URL of the mannequin asset tree. Default '/mannequin'. */
  baseUrl?: string;
  /** Display height in px (characterHeight rig px maps to this). */
  heightPx?: number;
  /** Optional atlas sub-textures keyed `${facing}/${partName}` or partName. */
  atlasTextures?: Map<string, Texture>;
  seed?: number;
  /** Soft contact shadow under the feet (default true). Rooms/battles
   *  depth-sort by container.y (the foot point); setDepthLane() scales
   *  the shadow per depth lane. */
  shadow?: boolean;
}

interface Mat { a: number; b: number; c: number; d: number; e: number; f: number }
const IDENTITY: Mat = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
const mul = (m: Mat, n: Mat): Mat => ({
  a: m.a * n.a + m.c * n.b, b: m.b * n.a + m.d * n.b,
  c: m.a * n.c + m.c * n.d, d: m.b * n.c + m.d * n.d,
  e: m.a * n.e + m.c * n.f + m.e, f: m.b * n.e + m.d * n.f + m.f,
});
const translate = (x: number, y: number): Mat => ({ a: 1, b: 0, c: 0, d: 1, e: x, f: y });
const rotate = (r: number): Mat => {
  const c = Math.cos(r); const s = Math.sin(r);
  return { a: c, b: s, c: -s, d: c, e: 0, f: 0 };
};
const scaleM = (x: number, y: number): Mat => ({ a: x, b: 0, c: 0, d: y, e: 0, f: 0 });
const applyM = (m: Mat, x: number, y: number): [number, number] => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];

function computeBoneWorlds(rig: MannequinRigDef, pose: PoseMap): Map<string, Mat> {
  const worlds = new Map<string, Mat>();
  for (const bone of rig.bones) {
    const p: BonePose = pose.get(bone.name) ?? zeroPose();
    if (!bone.parent) {
      worlds.set(bone.name, mul(
        translate(bone.x + p.tx, bone.y + p.ty),
        mul(rotate((bone.restRot ?? 0) + p.rot), mul(scaleM(p.sx, p.sy), translate(-bone.x, -bone.y))),
      ));
      continue;
    }
    const parentWorld = worlds.get(bone.parent) ?? IDENTITY;
    const joint = applyM(parentWorld, bone.x + p.tx, bone.y + p.ty);
    const parentRot = Math.atan2(parentWorld.b, parentWorld.a);
    worlds.set(bone.name, mul(
      translate(joint[0], joint[1]),
      mul(rotate(parentRot + (bone.restRot ?? 0) + p.rot), mul(scaleM(p.sx, p.sy), translate(-bone.x, -bone.y))),
    ));
  }
  return worlds;
}

/** Analytic two-bone IK. Returns joint angles (absolute, rig space) for the
 *  root and mid joints, or null when the chain is degenerate. */
export function solveTwoBoneIK(
  root: [number, number], len1: number, len2: number,
  target: [number, number], bendSign: 1 | -1,
): { rootAngle: number; midAngle: number } | null {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  let dist = Math.hypot(dx, dy);
  if (dist < 1e-4 || len1 < 1e-4 || len2 < 1e-4) return null;
  dist = Math.min(dist, (len1 + len2) * 0.999);
  const cosMid = Math.max(-1, Math.min(1, (len1 * len1 + len2 * len2 - dist * dist) / (2 * len1 * len2)));
  const midInterior = Math.acos(cosMid);
  const cosRoot = Math.max(-1, Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)));
  const rootOffset = Math.acos(cosRoot);
  const base = Math.atan2(dy, dx);
  const rootAngle = base + bendSign * rootOffset;
  const midAngle = rootAngle + bendSign * (Math.PI - midInterior);
  return { rootAngle, midAngle };
}

interface PartInstance {
  def: MannequinPartDef;
  mesh: Mesh;
  positions: Float32Array;
  restVerts: Float32Array;
  boneIdx: number[][];   // per vertex: indices into rig.bones
  boneW: number[][];
  variantTextures: Map<string, Texture>;
  baseTexture: Texture;
}

interface DirInstance {
  rig: MannequinRigDef;
  container: Container;
  parts: PartInstance[];
  boneIndex: Map<string, number>;
  ready: boolean;
}

const DIRECTIONS: Array<{ facing: MannequinFacing; angle: number }> = [
  { facing: 'right', angle: 0 },
  { facing: 'front-right', angle: Math.PI / 4 },
  { facing: 'front', angle: Math.PI / 2 },
  { facing: 'front-left', angle: (3 * Math.PI) / 4 },
  { facing: 'left', angle: Math.PI },
  { facing: 'back-left', angle: (-3 * Math.PI) / 4 },
  { facing: 'back', angle: -Math.PI / 2 },
  { facing: 'back-right', angle: -Math.PI / 4 },
];
const BUCKET_HALF = Math.PI / 8;               // 22.5deg
const FADE_WIDTH = (6 * Math.PI) / 180;        // 6deg crossfade
const MIN_SQUASH = 0.78;

class Spring {
  value = 0;
  velocity = 0;
  constructor(private stiffness: number, private damping: number) {}
  step(target: number, dt: number): number {
    const force = (target - this.value) * this.stiffness - this.velocity * this.damping;
    this.velocity += force * dt;
    this.value += this.velocity * dt;
    return this.value;
  }
}

export class MannequinCharacter {
  readonly container: Container;
  private shadowGfx: Graphics | null = null;
  private depthLane = 0.5;
  private slug: string;
  private baseUrl: string;
  private heightPx: number;
  private atlasTextures?: Map<string, Texture>;
  private dirs = new Map<MannequinFacing, DirInstance>();
  private loadPromise: Promise<void> | null = null;

  private state: MannequinState = { clip: 'idle' };
  private heading = Math.PI / 2; // radians, atan2 screen space (PI/2 = toward viewer)
  private time = 0;
  private clipTime = 0;
  private clipLoop = true;
  private seed: number;
  private lastWorlds = new Map<string, Mat>();
  private lastRig: MannequinRigDef | null = null;
  private lastSquash = 1;

  // secondary-motion springs
  private skirtSpring = new Spring(90, 11);
  private propSpring = new Spring(130, 13);
  private headSpring = new Spring(70, 10);
  private prevRootRot = 0;
  private prevHeading = this.heading;

  constructor(slug: string, opts: MannequinOptions = {}) {
    this.slug = slug;
    this.baseUrl = (opts.baseUrl ?? '/mannequin').replace(/\/$/, '');
    this.heightPx = opts.heightPx ?? 226;
    this.atlasTextures = opts.atlasTextures;
    this.seed = opts.seed ?? Math.random() * 100;
    this.container = new Container();
    this.container.sortableChildren = true;
    if (opts.shadow !== false) {
      this.shadowGfx = new Graphics();
      this.shadowGfx.zIndex = -10;
      this.container.addChild(this.shadowGfx);
      this.drawShadow();
    }
  }

  /** Soft layered ellipse at the foot point (container origin). */
  private drawShadow(): void {
    if (!this.shadowGfx) return;
    const rx = this.heightPx * 0.30;
    const ry = this.heightPx * 0.075;
    const g = this.shadowGfx;
    g.clear();
    g.ellipse(0, 0, rx * 1.18, ry * 1.18).fill({ color: 0x000000, alpha: 0.10 });
    g.ellipse(0, 0, rx, ry).fill({ color: 0x000000, alpha: 0.13 });
    g.ellipse(0, 0, rx * 0.78, ry * 0.78).fill({ color: 0x000000, alpha: 0.15 });
    this.applyDepthLane();
  }

  private applyDepthLane(): void {
    if (!this.shadowGfx) return;
    const t = Math.max(0, Math.min(1, this.depthLane));
    const s = 0.82 + 0.3 * t;
    this.shadowGfx.scale.set(s, s);
    this.shadowGfx.alpha = 0.72 + 0.38 * t;
  }

  /** Depth lane 0 (far) .. 1 (near): near lanes get a larger, darker
   *  contact shadow. Sort characters by container.y (foot point). */
  setDepthLane(t: number): void {
    this.depthLane = t;
    this.applyDepthLane();
  }

  setShadowVisible(v: boolean): void {
    if (this.shadowGfx) this.shadowGfx.visible = v;
  }

  /** Tint every part mesh (lamp warmth / distance haze from the stage). */
  setTint(color: number): void {
    for (const dir of this.dirs.values()) {
      for (const part of dir.parts) part.mesh.tint = color;
    }
  }

  /** Load all 8 direction rigs + part textures. Safe to call once. */
  load(): Promise<void> {
    if (!this.loadPromise) this.loadPromise = this.loadAll();
    return this.loadPromise;
  }

  get ready(): boolean {
    return this.dirs.size > 0 && [...this.dirs.values()].every((d) => d.ready);
  }

  /** True once at least one direction set is built and drawable —
   *  the stage swaps the loading fallback out at this point. */
  get bodyVisible(): boolean {
    return this.dirs.size > 0;
  }

  // Offline demo (file://) embeds rig + part textures as data URIs on
  // window.__EMBEDDED_MANNEQUIN__[`${slug}/${facing}`] — fetch and WebGL
  // texture upload from file:// images are blocked there.
  private embeddedDir(facing: string): { rig: MannequinRigDef; tex: Record<string, string> } | undefined {
    return (globalThis as unknown as {
      __EMBEDDED_MANNEQUIN__?: Record<string, { rig: MannequinRigDef; tex: Record<string, string> }>;
    }).__EMBEDDED_MANNEQUIN__?.[`${this.slug}/${facing}`];
  }

  private async loadAll(): Promise<void> {
    await Promise.all(DIRECTIONS.map(async ({ facing }) => {
      const embedded = this.embeddedDir(facing);
      let rig: MannequinRigDef;
      if (embedded) {
        rig = embedded.rig;
      } else {
        const res = await fetch(`${this.baseUrl}/${this.slug}/${facing}/rig.json`);
        if (!res.ok) return;
        rig = (await res.json()) as MannequinRigDef;
      }
      const dir = await this.buildDir(rig);
      this.dirs.set(facing, dir);
      this.container.addChild(dir.container);
    }));
    this.layout();
  }

  private textureFor(rig: MannequinRigDef, part: MannequinPartDef, file: string): Promise<Texture> {
    const key = `${rig.facing}/${file}`;
    const atlas = this.atlasTextures?.get(key) ?? this.atlasTextures?.get(part.name);
    if (atlas && file === part.image) return Promise.resolve(atlas);
    const dataUri = this.embeddedDir(rig.facing)?.tex[file];
    // Nearest default before load + forced on the result (cache hits
    // may predate the default) — see PixiApp.ensurePixelTextureDefaults.
    ensurePixelTextureDefaults();
    const loaded = dataUri
      ? Assets.load<Texture>(dataUri)
      : Assets.load<Texture>(`${this.baseUrl}/${this.slug}/${rig.facing}/${file}`);
    return loaded.then((tex) => {
      if (tex.source.style.scaleMode !== 'nearest') {
        tex.source.style.scaleMode = 'nearest';
        tex.source.style.update();
      }
      return tex;
    });
  }

  private async buildDir(rig: MannequinRigDef): Promise<DirInstance> {
    const container = new Container();
    container.sortableChildren = true;
    const boneIndex = new Map(rig.bones.map((b, i) => [b.name, i]));
    const sorted = [...rig.parts].sort((a, b) => a.z - b.z);
    // Load part textures in parallel; zIndex ordering (sortableChildren)
    // keeps draw order regardless of completion order.
    const parts: PartInstance[] = await Promise.all(sorted.map(async (def) => {
      const texture = await this.textureFor(rig, def, def.image);
      const n = def.mesh.verts.length / 2;
      const positions = new Float32Array(def.mesh.verts);
      const uvs = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        uvs[i * 2] = (def.mesh.verts[i * 2] - def.box[0]) / def.box[2];
        uvs[i * 2 + 1] = (def.mesh.verts[i * 2 + 1] - def.box[1]) / def.box[3];
      }
      const geometry = new MeshGeometry({
        positions,
        uvs,
        indices: new Uint32Array(def.mesh.indices),
      });
      const mesh = new Mesh({ geometry, texture });
      mesh.zIndex = def.z;
      container.addChild(mesh);
      const variantTextures = new Map<string, Texture>();
      if (def.variants) {
        await Promise.all(Object.entries(def.variants).map(async ([expr, file]) => {
          if (file) variantTextures.set(expr, await this.textureFor(rig, def, file));
        }));
      }
      return {
        def,
        mesh,
        positions,
        restVerts: new Float32Array(def.mesh.verts),
        boneIdx: def.mesh.weights.map((w) => w.bones.map((b) => boneIndex.get(b) ?? 0)),
        boneW: def.mesh.weights.map((w) => w.weights),
        variantTextures,
        baseTexture: texture,
      };
    }));
    return { rig, container, parts, boneIndex, ready: true };
  }

  /** Swap in atlas sub-textures (Pixi core integration point). */
  setAtlasTextures(map: Map<string, Texture>): void {
    this.atlasTextures = map;
    for (const dir of this.dirs.values()) {
      for (const part of dir.parts) {
        const tex = map.get(`${dir.rig.facing}/${part.def.image}`) ?? map.get(part.def.name);
        if (tex) {
          part.baseTexture = tex;
          part.mesh.texture = tex;
        }
      }
    }
  }

  setHeightPx(px: number): void {
    this.heightPx = px;
    this.layout();
    this.drawShadow();
  }

  private layout(): void {
    for (const dir of this.dirs.values()) {
      const s = this.heightPx / dir.rig.characterHeight;
      dir.container.scale.set(s, s);
      dir.container.position.set(-dir.rig.root[0] * s, -dir.rig.root[1] * s);
    }
  }

  setState(state: MannequinState): void {
    const clipChanged = state.clip !== this.state.clip;
    this.state = { ...this.state, ...state };
    if (clipChanged) {
      this.clipTime = 0;
      this.clipLoop = state.clip === 'idle' || state.clip === 'walk' || state.clip === 'stun';
      // a fresh clip runs on its own clock unless the caller drives phase
      if (state.phase === undefined) this.state.phase = undefined;
    }
  }

  /** Facing in degrees, atan2 screen space: 0=E, 90=S (toward viewer), 180=W, 270=N. */
  setFacing(deg: number): void {
    this.heading = (deg * Math.PI) / 180;
  }

  playClip(name: RigClipName): void {
    this.setState({ clip: name });
    this.state.phase = undefined; // run on the internal clip clock
    this.clipTime = 0;
  }

  /** World (stage) position of a named socket, e.g. 'handR', 'face', 'prop'. */
  getSocketWorld(name: string): { x: number; y: number } {
    const rig = this.lastRig;
    if (!rig) return { x: this.container.x, y: this.container.y };
    const boneName = rig.sockets[name] ?? name;
    const m = this.lastWorlds.get(boneName);
    const bone = rig.bones.find((b) => b.name === boneName);
    if (!m || !bone) return { x: this.container.x, y: this.container.y };
    const [lx, ly] = applyM(m, bone.x, bone.y);
    const s = this.heightPx / rig.characterHeight;
    const local = new Point((lx - rig.root[0]) * s * this.lastSquash, (ly - rig.root[1]) * s);
    const g = this.container.toGlobal(local);
    return { x: g.x, y: g.y };
  }

  private pickDirections(): { primary: DirInstance; secondary?: DirInstance; blend: number; pSquash: number; sSquash: number } | null {
    const ready = DIRECTIONS.filter((d) => this.dirs.get(d.facing)?.ready);
    if (ready.length === 0) return null;
    const ranked = ready
      .map((d) => ({ d, delta: wrapAngle(this.heading - d.angle) }))
      .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta));
    const squash = (delta: number) => 1 - (1 - MIN_SQUASH) * Math.sin(clamp01(Math.abs(delta) / BUCKET_HALF) * (Math.PI / 2));
    const primary = ranked[0];
    const secondary = ranked[1];
    let blend = 0;
    if (secondary && Math.abs(primary.delta) > BUCKET_HALF - FADE_WIDTH) {
      const t = clamp01((Math.abs(primary.delta) - (BUCKET_HALF - FADE_WIDTH)) / FADE_WIDTH);
      blend = t * t * (3 - 2 * t);
    }
    return {
      primary: this.dirs.get(primary.d.facing)!,
      secondary: blend > 0 && secondary ? this.dirs.get(secondary.d.facing) : undefined,
      blend,
      pSquash: squash(primary.delta),
      sSquash: secondary ? squash(secondary.delta) : 1,
    };
  }

  /** Leg IK: plant feet from gait phase so steps do not slide. Applied as
   *  pose deltas on thigh/shin (or hip/knee) bones, blended over FK. */
  private applyLegIK(rig: MannequinRigDef, pose: PoseMap, worlds: Map<string, Mat>): void {
    const st = this.state;
    // Foot planting belongs to locomotion only: a stale speed value
    // must not keep gait IK alive through attacks/skills.
    if (st.clip !== 'walk' && !(st.clip === 'idle' && (st.speed ?? 0) > 4)) return;
    const wp = st.walkPhase ?? this.time * 9.5;
    const chains: Array<{ root: string; mid: string; end: string; phase: number; bend: 1 | -1 }> =
      rig.view === 'side'
        ? [
            { root: 'thighNear', mid: 'shinNear', end: 'footNear', phase: 0, bend: rig.forwardSign === 1 ? 1 : -1 },
            { root: 'thighFar', mid: 'shinFar', end: 'footFar', phase: Math.PI, bend: rig.forwardSign === 1 ? 1 : -1 },
          ]
        : [
            { root: 'hipR', mid: 'kneeR', end: 'ankleR', phase: 0, bend: 1 },
            { root: 'hipL', mid: 'kneeL', end: 'ankleL', phase: Math.PI, bend: 1 },
          ];
    const rest = new Map(rig.bones.map((b) => [b.name, b]));
    for (const ch of chains) {
      const rb = rest.get(ch.root); const mb = rest.get(ch.mid); const eb = rest.get(ch.end);
      if (!rb || !mb || !eb) continue;
      const len1 = Math.hypot(mb.x - rb.x, mb.y - rb.y);
      const len2 = Math.hypot(eb.x - mb.x, eb.y - mb.y);
      const rootW = worlds.get(ch.root);
      if (!rootW) continue;
      const [rx, ry] = applyM(rootW, rb.x, rb.y);
      // foot target: strides fore/aft, lifts during swing, plants at
      // ground. Reach stays well inside full extension so the knee
      // keeps a natural bend at stride extremes (no straight-leg kick).
      const stride = (len1 + len2) * 0.22 * rig.legSwing;
      const ph = wp + ch.phase;
      const fwd = rig.view === 'side' ? rig.forwardSign : 1;
      const groundY = rig.root[1] - (len1 + len2) * 0.06;
      const lift = Math.max(0, Math.sin(ph)) * (len1 + len2) * 0.14;
      const target: [number, number] = [
        rx + fwd * Math.cos(ph) * stride * (rig.view === 'side' ? 1 : 0.35),
        Math.min(groundY, ry + (len1 + len2) * 0.82) - lift,
      ];
      const sol = solveTwoBoneIK([rx, ry], len1, len2, target, ch.bend);
      if (!sol) continue;
      // convert absolute angles to pose deltas against current FK.
      // Side sets carry the full planting weight; front/back gait is
      // mostly depth motion, so screen-plane IK only nudges there
      // (full weight double-counts the FK swing into a splayed leg).
      const curRoot = Math.atan2((worlds.get(ch.root)?.b ?? 0), (worlds.get(ch.root)?.a ?? 1));
      const restDir = Math.atan2(mb.y - rb.y, mb.x - rb.x);
      const w = rig.view === 'side' ? 0.55 : 0.18;
      const rp = pose.get(ch.root) ?? zeroPose();
      rp.rot += wrapAngle(sol.rootAngle - restDir - (curRoot - restDir)) * w;
      pose.set(ch.root, rp);
      const mp = pose.get(ch.mid) ?? zeroPose();
      mp.rot += wrapAngle(sol.midAngle - sol.rootAngle) * w * 0.6;
      pose.set(ch.mid, mp);
    }
  }

  /** Arm IK: pull the striking hand toward the strike point at contact. */
  private applyArmIK(rig: MannequinRigDef, pose: PoseMap, worlds: Map<string, Mat>, phase: number): void {
    const st = this.state;
    if (st.clip !== 'attackMelee' && st.clip !== 'attackMagic' && st.clip !== 'skill') return;
    const side = rig.view === 'side';
    // Front/back clips always strike with the character's right arm
    // (gate-keeper's baton, code-wizard's free casting hand); castArm
    // 'far' only swaps the arm on side sets, where near holds the prop.
    const useFar = side && rig.castArm === 'far' && st.clip !== 'attackMelee';
    const chain = side
      ? (useFar
          ? { root: 'upperArmFar', mid: 'forearmFar', end: 'handFar' }
          : { root: 'upperArmNear', mid: 'forearmNear', end: 'handNear' })
      : { root: 'shoulderR', mid: 'elbowR', end: 'wristR' };
    const rest = new Map(rig.bones.map((b) => [b.name, b]));
    const rb = rest.get(chain.root); const mb = rest.get(chain.mid); const eb = rest.get(chain.end);
    if (!rb || !mb || !eb) return;
    const len1 = Math.hypot(mb.x - rb.x, mb.y - rb.y);
    const len2 = Math.hypot(eb.x - mb.x, eb.y - mb.y);
    const rootW = worlds.get(chain.root);
    if (!rootW) return;
    const [rx, ry] = applyM(rootW, rb.x, rb.y);
    const reach = (len1 + len2) * 0.96;
    const strike = Math.sin(clamp01(phase) * Math.PI); // peak mid-clip
    const fwd = side ? rig.forwardSign : 1;
    const target: [number, number] = [
      rx + fwd * reach * (0.35 + 0.65 * strike),
      ry + (st.clip === 'attackMagic' || st.clip === 'skill' ? -reach * 0.35 * strike : reach * 0.1),
    ];
    const sol = solveTwoBoneIK([rx, ry], len1, len2, target, side && rig.forwardSign === -1 ? 1 : -1);
    if (!sol) return;
    const restDir = Math.atan2(mb.y - rb.y, mb.x - rb.x);
    const curRoot = Math.atan2(rootW.b, rootW.a);
    const w = 0.5 * strike;
    const rp = pose.get(chain.root) ?? zeroPose();
    rp.rot += wrapAngle(sol.rootAngle - restDir - (curRoot - restDir)) * w;
    pose.set(chain.root, rp);
    const mp = pose.get(chain.mid) ?? zeroPose();
    mp.rot += wrapAngle(sol.midAngle - sol.rootAngle) * w * 0.6;
    pose.set(chain.mid, mp);
  }

  private applyDeathLoosen(rig: MannequinRigDef, pose: PoseMap, phase: number): void {
    if (this.state.clip !== 'death') return;
    const droop = clamp01((phase - 0.25) / 0.6);
    if (droop <= 0) return;
    const limbs = rig.view === 'side'
      ? ['forearmNear', 'forearmFar', 'shinNear', 'shinFar', 'handNear', 'handFar']
      : ['elbowR', 'elbowL', 'kneeR', 'kneeL', 'wristR', 'wristL'];
    for (const name of limbs) {
      const p = pose.get(name) ?? zeroPose();
      p.rot += 0.5 * droop * (name.includes('L') || name.includes('Far') ? -1 : 1);
      pose.set(name, p);
    }
    const head = pose.get('head') ?? zeroPose();
    head.rot += 0.3 * droop;
    pose.set('head', head);
  }

  private skinDir(dir: DirInstance, pose: PoseMap, dt: number, expression: ExpressionName): Map<string, Mat> {
    const rig = dir.rig;
    let worlds = computeBoneWorlds(rig, pose);
    this.applyLegIK(rig, pose, worlds);
    const phase = clamp01(this.state.phase ?? (this.clipLoop ? 0 : this.clipTime / (CLIP_DURATION[this.state.clip] ?? 1)));
    this.applyArmIK(rig, pose, worlds, phase);
    this.applyDeathLoosen(rig, pose, phase);
    worlds = computeBoneWorlds(rig, pose);

    // secondary springs driven by root motion
    const rootRot = pose.get('root')?.rot ?? 0;
    const rootVel = dt > 0 ? (rootRot - this.prevRootRot) / dt : 0;
    const headVel = dt > 0 ? wrapAngle(this.heading - this.prevHeading) / dt : 0;
    const skirtRot = this.skirtSpring.step(-rootVel * 0.12 - headVel * 0.05, dt);
    const propRot = this.propSpring.step(-rootVel * 0.2, dt);
    const headLag = this.headSpring.step(-headVel * 0.08, dt);

    const mats: Mat[] = rig.bones.map((b) => worlds.get(b.name) ?? IDENTITY);
    const pelvis = rig.bones.find((b) => b.name === 'pelvis');
    for (const part of dir.parts) {
      const { positions, restVerts, boneIdx, boneW } = part;
      const n = restVerts.length / 2;
      const isSkirt = part.def.secondary === true;
      const isProp = part.def.prop === true;
      const isHead = part.def.name === 'head';
      const extra = isSkirt ? skirtRot : isProp ? propRot : isHead ? headLag : 0;
      const pivot = isSkirt && pelvis ? [pelvis.x, pelvis.y] : part.def.pivot;
      const ec = Math.cos(extra); const es = Math.sin(extra);
      for (let i = 0; i < n; i++) {
        const vx = restVerts[i * 2];
        const vy = restVerts[i * 2 + 1];
        let ax = 0; let ay = 0;
        const idxs = boneIdx[i];
        const ws = boneW[i];
        for (let k = 0; k < idxs.length; k++) {
          const [px, py] = applyM(mats[idxs[k]], vx, vy);
          ax += px * ws[k];
          ay += py * ws[k];
        }
        if (extra !== 0) {
          const dx = ax - pivot[0];
          const dy = ay - pivot[1];
          ax = pivot[0] + dx * ec - dy * es;
          ay = pivot[1] + dx * es + dy * ec;
        }
        positions[i * 2] = ax;
        positions[i * 2 + 1] = ay;
      }
      const geo = part.mesh.geometry as MeshGeometry;
      geo.getBuffer('aPosition').update();
      if (isHead) {
        const tex = part.variantTextures.get(expression) ?? part.baseTexture;
        if (part.mesh.texture !== tex) part.mesh.texture = tex;
      }
      // hit flash: brief warm tint at impact (multiply tint; subtle by design)
      const hp = this.state.hitPhase;
      part.mesh.tint = hp !== undefined && hp < 0.18 ? 0xffe2e2 : 0xffffff;
    }
    this.prevRootRot = rootRot;
    return worlds;
  }

  update(dtMs: number): void {
    const dt = Math.min(0.05, Math.max(0, dtMs / 1000));
    this.time += dt;
    this.clipTime += dt;
    const pick = this.pickDirections();
    if (!pick) return;

    const dur = CLIP_DURATION[this.state.clip] ?? 1;
    const phase = this.state.phase ?? (this.clipLoop ? (this.clipTime % dur) / dur : clamp01(this.clipTime / dur));
    const drawState: RigDrawState = {
      clip: this.state.clip,
      phase,
      // callers tie walkPhase to distance travelled; fall back to a
      // time-driven gait so standalone use still steps
      walkPhase: this.state.walkPhase ?? this.time * 9.5,
      speed: this.state.speed,
      hitPhase: this.state.hitPhase,
      time: this.time,
      hpRatio: this.state.hpRatio,
      expression: this.state.expression,
      hitDir: this.state.hitDir,
      heading: this.heading,
      seed: this.state.seed ?? this.seed,
    };
    const expression = expressionForState(drawState);

    const renderDir = (dir: DirInstance, alpha: number, squash: number) => {
      dir.container.visible = alpha > 0.001;
      dir.container.alpha = alpha;
      const s = this.heightPx / dir.rig.characterHeight;
      dir.container.scale.set(s * squash, s);
      if (!dir.container.visible) return;
      const pose = samplePose(dir.rig as unknown as RigDef, drawState);
      const worlds = this.skinDir(dir, pose, dt, expression);
      if (dir === pick.primary) {
        this.lastWorlds = worlds;
        this.lastRig = dir.rig;
        this.lastSquash = squash;
      }
    };

    for (const dir of this.dirs.values()) {
      if (dir !== pick.primary && dir !== pick.secondary) dir.container.visible = false;
    }
    renderDir(pick.primary, 1 - pick.blend, pick.pSquash);
    if (pick.secondary) renderDir(pick.secondary, pick.blend, pick.sSquash);
    this.prevHeading = this.heading;
    // contact shadow follows the body: widens as the character falls,
    // tightens on the celebrate hop
    if (this.shadowGfx) {
      const t = Math.max(0, Math.min(1, this.depthLane));
      const base = 0.82 + 0.3 * t;
      let widen = 1;
      if (this.state.clip === 'death') widen = 1 + 0.4 * clamp01((phase - 0.3) / 0.5);
      else if (this.state.clip === 'celebrate') widen = 1 - 0.18 * Math.abs(Math.sin(phase * Math.PI * 2));
      this.shadowGfx.scale.set(base * widen, base);
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
    this.dirs.clear();
  }
}
