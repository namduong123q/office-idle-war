// 3D character builder for the Arena (Phần 1B 3D).
//
// Base: Quaternius UAL mannequin (CC0, public/models/UAL1-low.glb —
// decimated by scripts/decimate-ual.mjs: 13,744 -> 5,990 tris,
// skinning-aware) with the Chu-approved prototype treatment
// (research-animation/3d-characters/prototype):
// - clothing VOLUME over every joint (Chu 4/12 graphics principle):
//   sleeve/trouser tubes span elbow/knee, torso shell + collar +
//   hem cover neck/hip joints, shoulder caps + shoe boxes — real
//   lit geometry, never flat paint on the smooth mannequin,
// - dominant-bone vertex coloring from the skin palette (skin only
//   where skin shows: head, neck, hands — or bare forearms/calves
//   for short-sleeve / skirt characters),
// - MeshToonMaterial 3-band gradient + inverted-hull ink outline
//   (viền đen đậm sạch mượt — no wobble, no spikes),
// - hand-drawn face on an elliptical cylinder hugging the head,
//   expressions swapped by battle state,
// - bone-attached props matching the canonical 2D art (door shield,
//   bell, APPROVED stamp, briefcase, ledger book, ...),
// - Proportions per Chu's 4/12 hard rule: head size/width, torso
//   width, leg length and arm scale measured from EACH character's
//   canonical 2D art (gemini-pack full-body), never a uniform chibi
//   factor — identity, outfit, props and ratios must match the
//   canonical character 100%.
//
// Perf (Arena budget: <200 draw calls / 14 units): every garment
// and prop part is baked into ONE vertex-colored SkinnedMesh
// (rigid per-bone skinning) + ONE ink hull; textured details
// (badges, door front, stamp band) share ONE canvas atlas mesh.
// Per character: body 2 + clothes 2 + atlas 1 + face 1 + shadow 1
// = 7 draw calls. Skin configs come from skins.json
// (scripts/skin-pipeline.mjs).

import * as THREE from 'three';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Expression, FaceKind, faceTexture, starTexture } from './faces';
import skinsData from './skins.json';

export interface SkinConfig {
  palette: {
    skin: string; torso: string; sleeves: string; legs: string; shoes: string; hair: string;
    cap?: string; gloves?: string; inner?: string; skirt?: string; trim?: string;
  };
  face: FaceKind;
  props: string[];
  attackClip: string;
  headScale: number;
  armScale: number;
  /** Head width factor relative to headScale (default 1.3). */
  headWidth?: number;
  /** Torso/pelvis width scale (stocky >1, slim <1). */
  torsoScale?: number;
  /** Leg length scale (short legs <1). */
  legScale?: number;
  /** Leg width scale (slim trousers <1). */
  legWidth?: number;
  /** Short sleeves: bare forearms, cuff at the elbow. */
  shortSleeves?: boolean;
}

const SKINS = (skinsData as { skins: Record<string, SkinConfig> }).skins;
export const ARENA_CLIPS = (skinsData as { clips: Record<string, string> }).clips;

export function skinFor(heroId: string, side: 'player' | 'enemy'): SkinConfig {
  // Enemy sample wears the inspector kit (prototype pair); heroes
  // with a generated skin keep theirs on either side.
  if (side === 'enemy' && !SKINS[heroId]) return SKINS.__enemy_sample;
  return SKINS[heroId] ?? SKINS.__enemy_sample;
}

const INK = 0x14060f;

function makeGradient(steps: number): THREE.DataTexture {
  const data = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) data[i] = Math.round((255 * (i + 1)) / steps);
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
const gradientMap = makeGradient(3);

function toonMat(opts: THREE.MeshToonMaterialParameters): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ gradientMap, ...opts });
}

function addOutline(mesh: THREE.Mesh, w: number): void {
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n transformed += normalize(normal) * ${w.toFixed(5)};`
    );
  };
  const skinned = mesh as unknown as THREE.SkinnedMesh;
  const o = skinned.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, m) : new THREE.Mesh(mesh.geometry, m);
  o.frustumCulled = false;
  mesh.frustumCulled = false;
  if (skinned.isSkinnedMesh) (o as unknown as THREE.SkinnedMesh).bind(skinned.skeleton, skinned.bindMatrix);
  o.position.copy(mesh.position);
  o.quaternion.copy(mesh.quaternion);
  o.scale.copy(mesh.scale);
  if (mesh.parent) mesh.parent.add(o);
}

function paletteFor(skin: SkinConfig): (bone: string) => number {
  const P = skin.palette;
  const skinC = new THREE.Color(P.skin).getHex();
  const torso = new THREE.Color(P.torso).getHex();
  const sleeves = new THREE.Color(P.sleeves).getHex();
  const legs = new THREE.Color(P.legs).getHex();
  const shoes = new THREE.Color(P.shoes).getHex();
  const gloves = P.gloves ? new THREE.Color(P.gloves).getHex() : skinC;
  return (b: string) => {
    if (b === 'Head') return skinC;
    if (b === 'neck_01') return skinC;
    if (b.startsWith('spine') || b.startsWith('clavicle') || b.startsWith('upperarm')) return torso;
    if (b.startsWith('lowerarm')) return skin.shortSleeves ? skinC : sleeves;
    if (
      b.startsWith('hand') ||
      b.includes('thumb') ||
      b.includes('index') ||
      b.includes('middle') ||
      b.includes('pinky') ||
      b.includes('ring')
    )
      return gloves;
    if (b === 'pelvis' || b.startsWith('thigh') || b.startsWith('calf')) return legs;
    return shoes;
  };
}

function recolor(mesh: THREE.SkinnedMesh, palette: (bone: string) => number): void {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const si = geo.attributes.skinIndex;
  const sw = geo.attributes.skinWeight;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();
  const bones = mesh.skeleton.bones;
  for (let i = 0; i < pos.count; i++) {
    let best = 0;
    let bw = -1;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w > bw) {
        bw = w;
        best = si.getComponent(i, k);
      }
    }
    col.setHex(palette(bones[best] ? bones[best].name : ''));
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

interface BoneInfo {
  c: THREE.Vector3;
  minY: number;
  maxY: number;
  w: number;
  d: number;
}

function boneCentroids(root: THREE.Object3D): Record<string, BoneInfo> {
  const out: Record<string, BoneInfo> = {};
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const pos = mesh.geometry.attributes.position;
    const si = mesh.geometry.attributes.skinIndex;
    const sw = mesh.geometry.attributes.skinWeight;
    const bones = mesh.skeleton.bones;
    const acc: Record<string, { x: number; y: number; z: number; n: number; minY: number; maxY: number; minX: number; maxX: number; minZ: number; maxZ: number }> = {};
    for (let i = 0; i < pos.count; i++) {
      let best = 0;
      let bw = -1;
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k);
        if (w > bw) {
          bw = w;
          best = si.getComponent(i, k);
        }
      }
      const name = bones[best].name;
      const a =
        acc[name] ||
        (acc[name] = { x: 0, y: 0, z: 0, n: 0, minY: 1e9, maxY: -1e9, minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 });
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      a.x += px;
      a.y += py;
      a.z += pz;
      a.n++;
      a.minY = Math.min(a.minY, py);
      a.maxY = Math.max(a.maxY, py);
      a.minX = Math.min(a.minX, px);
      a.maxX = Math.max(a.maxX, px);
      a.minZ = Math.min(a.minZ, pz);
      a.maxZ = Math.max(a.maxZ, pz);
    }
    for (const k in acc) {
      const a = acc[k];
      out[k] = { c: new THREE.Vector3(a.x / a.n, a.y / a.n, a.z / a.n), minY: a.minY, maxY: a.maxY, w: a.maxX - a.minX, d: a.maxZ - a.minZ };
    }
  });
  return out;
}

function attach(bone: THREE.Bone, obj: THREE.Object3D, worldPos: THREE.Vector3, worldQuat: THREE.Quaternion): void {
  bone.add(obj);
  obj.position.copy(bone.worldToLocal(worldPos.clone()));
  const bq = new THREE.Quaternion();
  bone.getWorldQuaternion(bq);
  obj.quaternion.copy(bq.invert().multiply(worldQuat));
}

export interface Character3D {
  root: THREE.Group;
  bones: Record<string, THREE.Bone>;
  faceMat: THREE.MeshBasicMaterial;
  faceKind: FaceKind;
  stars: THREE.Group;
  shadow: THREE.Mesh;
  setExpression(expr: Expression): void;
  applyProportions(): void;
}

export function buildCharacter3D(gltfScene: THREE.Object3D, skin: SkinConfig): Character3D {
  const scene = skeletonClone(gltfScene) as THREE.Object3D;
  const root = new THREE.Group();
  root.add(scene);
  const meshes: THREE.SkinnedMesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh) meshes.push(m);
  });
  const palette = paletteFor(skin);
  for (const m of meshes) {
    m.geometry = m.geometry.clone(); // clones share geometry; recolor must not leak
    recolor(m, palette);
    m.material = toonMat({ vertexColors: true });
    m.geometry.computeBoundingSphere();
  }
  root.updateMatrixWorld(true);
  const C = boneCentroids(scene);
  const bones: Record<string, THREE.Bone> = {};
  scene.traverse((o) => {
    const b = o as THREE.Bone;
    if (b.isBone) bones[b.name] = b;
  });
  const body = meshes[0];

  let fwd = new THREE.Vector3(0, 0, 1);
  if (C.ball_l && C.foot_l) {
    fwd = C.ball_l.c.clone().sub(C.foot_l.c);
    fwd.y = 0;
    if (fwd.lengthSq() > 0.0001) fwd.normalize();
  }
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const basisQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd));

  // True head bounds from every vertex with meaningful Head weight.
  let hMinX = 1e9,
    hMaxX = -1e9,
    hMinZ = 1e9,
    hMaxZ = -1e9,
    hMinY = 1e9,
    hMaxY = -1e9;
  const headVerts: THREE.Vector3[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const pos = mesh.geometry.attributes.position;
    const si = mesh.geometry.attributes.skinIndex;
    const sw = mesh.geometry.attributes.skinWeight;
    const hi = mesh.skeleton.bones.findIndex((b) => b.name === 'Head');
    for (let i = 0; i < pos.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi) w += sw.getComponent(i, k);
      if (w < 0.2) continue;
      const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
      headVerts.push(v);
      hMinX = Math.min(hMinX, v.x);
      hMaxX = Math.max(hMaxX, v.x);
      hMinZ = Math.min(hMinZ, v.z);
      hMaxZ = Math.max(hMaxZ, v.z);
      hMinY = Math.min(hMinY, v.y);
      hMaxY = Math.max(hMaxY, v.y);
    }
  });
  const headR = Math.max(hMaxX - hMinX, hMaxZ - hMinZ) / 2;
  const headC = new THREE.Vector3((hMinX + hMaxX) / 2, (hMinY + hMaxY) / 2, (hMinZ + hMaxZ) / 2);
  let eMinR = 1e9,
    eMaxR = -1e9,
    eMinF = 1e9,
    eMaxF = -1e9;
  for (const v0 of headVerts) {
    const v = v0.clone().sub(headC);
    const pr = v.dot(right);
    const pf = v.dot(fwd);
    eMinR = Math.min(eMinR, pr);
    eMaxR = Math.max(eMaxR, pr);
    eMinF = Math.min(eMinF, pf);
    eMaxF = Math.max(eMaxF, pf);
  }
  const halfW = Math.max(Math.abs(eMinR), Math.abs(eMaxR));
  const halfD = Math.max(Math.abs(eMinF), Math.abs(eMaxF));
  const headH = hMaxY - hMinY;
  // Head-top props (hair, helmet, cap) are built around headR
  // (depth-based) but must hug the head ellipsoid: scale x/z by the
  // true half-extents so they never balloon wider than the head.
  const headFit = (g: THREE.Group, yScale = 1): void => {
    g.scale.set(halfW / headR, yScale, halfD / headR);
  };

  // ---- part registry -------------------------------------------------
  // Garment/prop parts are first attached to bones as plain meshes
  // (easy world-space placement), then baked into two skinned meshes
  // by bakeParts() below. part() = colored toon part; texPart() =
  // canvas-textured part (atlas).
  const part = (geo: THREE.BufferGeometry, color: number): THREE.Mesh =>
    new THREE.Mesh(geo, toonMat({ color }));
  const texPart = (geo: THREE.BufferGeometry, tex: THREE.Texture): THREE.Mesh =>
    new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));

  // Face: elliptical cylinder hugging the head front (MeshBasic so
  // the ink stays black under any light).
  const segLen = 2.2;
  const faceGeo = new THREE.CylinderGeometry(halfW * 1.14, halfW * 1.14, headH * 1.0, 20, 1, true, -segLen / 2, segLen);
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTexture(skin.face, 'normal'), transparent: true, side: THREE.FrontSide });
  const face = new THREE.Mesh(faceGeo, faceMat);
  attach(bones.Head, face, headC.clone().add(fwd.clone().multiplyScalar(0.012)).add(new THREE.Vector3(0, 0.005, 0)), basisQ);
  face.scale.z = (halfD * 1.14) / (halfW * 1.14);

  // Stunned stars: three star planes in ONE mesh orbiting the head.
  const stars = new THREE.Group();
  {
    const starGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.PlaneGeometry(0.17, 0.17);
      const a = (i / 3) * Math.PI * 2;
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24));
      starGeos.push(g);
    }
    const starMesh = new THREE.Mesh(
      mergeGeometries(starGeos, false),
      new THREE.MeshBasicMaterial({ map: starTexture(), transparent: true, side: THREE.DoubleSide })
    );
    starMesh.name = 'starsSpin';
    stars.add(starMesh);
  }
  stars.visible = false;
  attach(bones.Head, stars, headC.clone().add(new THREE.Vector3(0, headH * 0.62, 0)), basisQ);

  // ---- clothing volume (Chu 4/12 graphics principle) ----
  // Real geometry over every joint: sleeve tubes span the elbow,
  // trouser tubes span the knee, torso shell + collar + hem cover
  // the neck/hip joints, shoulder caps cover the shoulder balls,
  // shoe boxes cover the feet. Toon 3-band + ink outline, lit form
  // — never flat paint on the smooth mannequin.
  const torsoHex = new THREE.Color(skin.palette.torso).getHex();
  const sleevesHex = new THREE.Color(skin.palette.sleeves).getHex();
  const legsHex = new THREE.Color(skin.palette.legs).getHex();
  const shoesHex = new THREE.Color(skin.palette.shoes).getHex();
  const skinHex = new THREE.Color(skin.palette.skin).getHex();
  const hairHex = new THREE.Color(skin.palette.hair).getHex();
  const trimHex = new THREE.Color(skin.palette.trim ?? '#e8b03e').getHex();
  const tubeBetween = (boneName: string, from: THREE.Vector3, to: THREE.Vector3, radius: number, color: number, ext = 0.3): THREE.Group | null => {
    const bone = bones[boneName];
    if (!bone) return null;
    const dir = to.clone().sub(from);
    const len = dir.length();
    if (len < 0.01) return null;
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const g = new THREE.Group();
    g.add(part(new THREE.CylinderGeometry(radius, radius * 0.92, len * (1 + ext * 2), 10, 1), color));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    attach(bone, g, mid, q);
    return g;
  };
  // Bind-pose bounds are axis-aligned: horizontal limbs have w =
  // length, so limb radius uses the smaller cross-section; the
  // vertical torso uses its width.
  const boneR = (bn: string, fallback: number) => (C[bn] ? Math.min(C[bn].w, C[bn].d) / 2 : fallback);
  const torsoR = (bn: string, fallback: number) => (C[bn] ? C[bn].w / 2 : fallback);
  // Torso shell (shirt/jacket body) + collar + hem.
  if (C.pelvis && C.spine_03) {
    const shell = tubeBetween(
      'spine_02',
      C.pelvis.c.clone().add(new THREE.Vector3(0, 0.04, 0)),
      C.spine_03.c.clone().add(new THREE.Vector3(0, 0.11, 0)),
      torsoR('spine_02', 0.17) * 1.1,
      torsoHex,
      0.06
    );
    if (shell) shell.scale.set(1, 1, 0.8);
  }
  if (C.neck_01 && bones.spine_03) {
    const collar = new THREE.Group();
    collar.add(part(new THREE.TorusGeometry(0.085, 0.028, 8, 16), new THREE.Color(torsoHex).multiplyScalar(0.94).getHex()));
    collar.rotation.x = Math.PI / 2;
    attach(bones.spine_03, collar, C.neck_01.c.clone().add(new THREE.Vector3(0, -0.015, 0)), basisQ);
  }
  if (C.pelvis && bones.pelvis) {
    const hem = new THREE.Group();
    hem.add(part(new THREE.CylinderGeometry(torsoR('spine_02', 0.17) * 1.14, torsoR('spine_02', 0.17) * 1.2, 0.14, 14, 1), torsoHex));
    hem.scale.set(1, 1, 0.8);
    attach(bones.pelvis, hem, C.pelvis.c.clone().add(new THREE.Vector3(0, 0.01, 0)), basisQ);
  }
  const has = (p: string) => skin.props.includes(p);
  // Hand-prop orientation corrections: attach() aligns props to the
  // bind-pose hand frame; these local quaternions (measured from the
  // idle pose hand world quaternion vs bind) make held props upright
  // in idle. Attack/walk poses swing them with the hand naturally.
  const HAND_R_UP = new THREE.Quaternion(0.1783, -0.2046, -0.6097, 0.7204);
  const HAND_L_BOOK = new THREE.Quaternion(-0.0769, -0.1657, -0.6245, -0.741);
  const HAND_R_COIN = new THREE.Quaternion(0.6355, -0.5758, -0.2864, 0.3833);
  // Front surface of the torso shell: chest props sit just proud of it.
  const chestZ = torsoR('spine_02', 0.17) * 1.1 * 0.8 + 0.028;
  for (const side of ['l', 'r'] as const) {
    const ua = `upperarm_${side}`;
    const la = `lowerarm_${side}`;
    const ha = `hand_${side}`;
    const th = `thigh_${side}`;
    const ca = `calf_${side}`;
    const ft = `foot_${side}`;
    // Shoulder cap over the shoulder ball.
    if (C[ua] && bones[ua]) {
      const capS = new THREE.Group();
      capS.add(part(new THREE.SphereGeometry(boneR(ua, 0.06) * 1.3, 12, 8), torsoHex));
      capS.scale.set(1, 0.85, 1);
      attach(bones[ua], capS, C[ua].c.clone().add(new THREE.Vector3(0, 0.03, 0)), basisQ);
    }
    // Sleeves spanning the elbow + cuff at the wrist (or at the
    // elbow for short-sleeve characters: bare forearms below).
    if (C[ua] && C[la]) tubeBetween(ua, C[ua].c, C[la].c, boneR(ua, 0.055) * 1.16, sleevesHex, 0.38);
    if (skin.shortSleeves && C[ua] && C[la]) {
      const axis = C[la].c.clone().sub(C[ua].c).normalize();
      const cuff = new THREE.Group();
      cuff.add(part(new THREE.TorusGeometry(boneR(ua, 0.055) * 1.2, 0.016, 8, 14), new THREE.Color(sleevesHex).multiplyScalar(0.82).getHex()));
      const cq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
      attach(bones[ua], cuff, C[ua].c.clone().add(axis.multiplyScalar(0.1)), cq);
    }
    if (!skin.shortSleeves && C[la] && C[ha]) {
      tubeBetween(la, C[la].c, C[ha].c, boneR(la, 0.048) * 1.14, sleevesHex, 0.3);
      const cuff = new THREE.Group();
      cuff.add(part(new THREE.TorusGeometry(boneR(la, 0.048) * 1.18, 0.016, 8, 14), new THREE.Color(sleevesHex).multiplyScalar(0.85).getHex()));
      const axis = C[ha].c.clone().sub(C[la].c).normalize();
      const cq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
      attach(bones[la], cuff, C[ha].c.clone().add(axis.multiplyScalar(-0.03)), cq);
    }
    // Trousers spanning the knee + shoe box over the foot.
    if (C[th] && C[ca]) tubeBetween(th, C[th].c, C[ca].c, boneR(th, 0.085) * 1.13, legsHex, 0.32);
    if (C[ca] && C[ft]) tubeBetween(ca, C[ca].c, C[ft].c, boneR(ca, 0.065) * 1.12, legsHex, 0.26);
    if (has('socks') && C[ca] && C[ft]) {
      const sock = new THREE.Group();
      sock.add(part(new THREE.CylinderGeometry(boneR(ca, 0.065) * 1.16, boneR(ca, 0.065) * 1.2, 0.09, 10, 1), 0xf8f4ea));
      const axis = C[ft].c.clone().sub(C[ca].c).normalize();
      const sq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
      attach(bones[ca], sock, C[ft].c.clone().add(axis.multiplyScalar(-0.05)).add(new THREE.Vector3(0, 0.03, 0)), sq);
    }
    if (C[ft] && bones[ft]) {
      const shoeG = new THREE.Group();
      if (has('boots')) {
        shoeG.add(part(new THREE.BoxGeometry(Math.max(0.09, C[ft].w * 1.08), 0.1, Math.max(0.21, C[ft].d * 1.14)), shoesHex));
        const cuffB = part(new THREE.CylinderGeometry(0.062, 0.068, 0.06, 10, 1), new THREE.Color(shoesHex).multiplyScalar(1.6).getHex());
        cuffB.position.y = 0.07;
        shoeG.add(cuffB);
      } else {
        shoeG.add(part(new THREE.BoxGeometry(Math.max(0.085, C[ft].w * 1.05), 0.06, Math.max(0.2, C[ft].d * 1.12)), shoesHex));
      }
      attach(bones[ft], shoeG, C[ft].c.clone().add(fwd.clone().multiplyScalar(0.025)).add(new THREE.Vector3(0, -0.012, 0)), basisQ);
    }
  }

  // ---- skirts (double-walled lathe volume over the hips/thighs) ----
  const skirtMesh = (len: number, color: number, pleats: boolean, trim: boolean, flare = 1.28): void => {
    if (!C.pelvis || !bones.pelvis) return;
    const rTop = torsoR('pelvis', 0.19) * 1.16;
    const rBot = rTop * flare;
    // Double-walled skirt: outer cylinder + inner cylinder with
    // flipped winding (lathe normals proved unreliable here).
    const pleatify = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
      if (!pleats) return geo;
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const z = p.getZ(i);
        const a = Math.atan2(z, x);
        const sc = 1 + 0.055 * Math.sin(a * 12);
        p.setX(i, x * sc);
        p.setZ(i, z * sc);
      }
      geo.computeVertexNormals();
      return geo;
    };
    const outer = pleatify(new THREE.CylinderGeometry(rTop, rBot, len, 20, 1, true));
    const innerGeo = new THREE.CylinderGeometry(rTop * 0.92, rBot * 0.9, len, 20, 1, true);
    if (innerGeo.index) {
      const idx = innerGeo.index.array;
      for (let i = 0; i < idx.length; i += 3) {
        const t = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = t;
      }
      innerGeo.computeVertexNormals();
    }
    const inner = pleatify(innerGeo);
    const g = new THREE.Group();
    g.add(part(outer, color));
    g.add(part(inner, new THREE.Color(color).multiplyScalar(0.8).getHex()));
    g.scale.set(1, 1, 0.82);
    attach(bones.pelvis, g, C.pelvis.c.clone().add(new THREE.Vector3(0, 0.1 - len / 2, 0)), basisQ);
    if (trim) {
      const tg = new THREE.Group();
      tg.add(part(new THREE.TorusGeometry(rBot * 0.99, 0.014, 8, 20), trimHex));
      tg.rotation.x = Math.PI / 2;
      tg.scale.set(1, 0.82, 1);
      attach(bones.pelvis, tg, C.pelvis.c.clone().add(new THREE.Vector3(0, 0.1 - len + 0.02, 0)), basisQ);
    }
  };
  const skirtHex = new THREE.Color(skin.palette.skirt ?? skin.palette.legs).getHex();
  if (has('skirtKnee')) skirtMesh(0.5, skirtHex, false, false, 1.3);
  if (has('skirtPleat')) skirtMesh(0.34, skirtHex, true, false, 1.45);
  if (has('coatSkirt')) skirtMesh(0.68, torsoHex, false, true, 1.35);

  // ---- props (bone-attached) ----
  if (has('hair')) {
    const hair = new THREE.Group();
    hair.add(part(new THREE.SphereGeometry(headR * 1.16, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairHex));
    headFit(hair, 0.85);
    attach(bones.Head, hair, new THREE.Vector3(headC.x, hMaxY - headR * 0.36, headC.z), basisQ);
  }
  if (has('bunHair')) {
    const g = new THREE.Group();
    const capH = part(new THREE.SphereGeometry(headR * 1.18, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairHex);
    capH.scale.y = 1.0;
    g.add(capH);
    const bun = part(new THREE.SphereGeometry(headR * 0.68, 14, 10), hairHex);
    bun.position.y = headR * 0.98;
    bun.scale.y = 0.82;
    g.add(bun);
    const band = part(new THREE.TorusGeometry(headR * 0.55, headR * 0.13, 8, 16), new THREE.Color(skin.palette.cap ?? '#7c2d3e').getHex());
    band.rotation.x = Math.PI / 2;
    band.position.y = headR * 0.58;
    g.add(band);
    headFit(g);
    attach(bones.Head, g, new THREE.Vector3(headC.x, hMaxY - headR * 0.3, headC.z), basisQ);
  }
  if (has('slickHair')) {
    const g = new THREE.Group();
    const capH = part(new THREE.SphereGeometry(headR * 1.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), hairHex);
    capH.scale.set(1, 0.85, 1.06);
    g.add(capH);
    const sweep = part(new THREE.BoxGeometry(headR * 1.6, headR * 0.3, headR * 0.8), hairHex);
    sweep.position.set(0, headR * 0.42, headR * 0.55);
    sweep.rotation.x = -0.25;
    g.add(sweep);
    headFit(g);
    attach(bones.Head, g, new THREE.Vector3(headC.x, hMaxY - headR * 0.3, headC.z).add(fwd.clone().multiplyScalar(-0.015)), basisQ);
  }
  if (has('messyHair')) {
    const g = new THREE.Group();
    const capH = part(new THREE.SphereGeometry(headR * 1.14, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), hairHex);
    capH.scale.y = 0.7;
    g.add(capH);
    const spikes: [number, number, number][] = [[-0.4, 0.5, 0.1], [-0.15, 0.62, -0.1], [0.15, 0.58, 0.05], [0.4, 0.48, -0.05], [0, 0.66, 0.25]];
    for (const [sx, sy, sz] of spikes) {
      const sp = part(new THREE.ConeGeometry(headR * 0.18, headR * 0.68, 5), hairHex);
      sp.position.set(sx * headR, (sy + 0.18) * headR, sz * headR);
      sp.rotation.z = -sx * 0.7;
      g.add(sp);
    }
    headFit(g);
    attach(bones.Head, g, new THREE.Vector3(headC.x, hMaxY - headR * 0.32, headC.z), basisQ);
  }
  if (has('ponytail')) {
    const g = new THREE.Group();
    const capH = part(new THREE.SphereGeometry(headR * 1.18, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hairHex);
    capH.scale.y = 0.75;
    g.add(capH);
    const tail = part(new THREE.SphereGeometry(headR * 0.5, 12, 9), hairHex);
    tail.scale.set(0.6, 1.9, 0.6);
    tail.position.set(-headR * 0.85, -headR * 0.3, -headR * 0.35);
    tail.rotation.z = 0.35;
    g.add(tail);
    const tie = part(new THREE.SphereGeometry(headR * 0.2, 8, 6), 0x2e8a5a);
    tie.position.set(-headR * 0.55, headR * 0.35, -headR * 0.3);
    g.add(tie);
    headFit(g);
    attach(bones.Head, g, new THREE.Vector3(headC.x, hMaxY - headR * 0.3, headC.z), basisQ);
  }
  if (has('pencilHair')) {
    const mkPencil = (len: number): THREE.Group => {
      const p = new THREE.Group();
      p.add(part(new THREE.CylinderGeometry(0.013, 0.013, len, 6), 0x57a05a));
      const tip = part(new THREE.ConeGeometry(0.013, 0.035, 6), 0xe8cf9e);
      tip.position.y = len / 2 + 0.017;
      p.add(tip);
      const era = part(new THREE.CylinderGeometry(0.0135, 0.0135, 0.02, 6), 0xe8a0b4);
      era.position.y = -len / 2 - 0.008;
      p.add(era);
      return p;
    };
    const p1 = mkPencil(0.24);
    const pp1 = headC.clone().add(right.clone().multiplyScalar(-halfW * 0.55)).add(new THREE.Vector3(0, headH * 0.52, 0));
    attach(bones.Head, p1, pp1, basisQ);
    p1.rotateZ(0.55);
    p1.rotateX(-0.25);
    const p2 = mkPencil(0.2);
    const pp2 = headC.clone().add(right.clone().multiplyScalar(-halfW * 0.8)).add(new THREE.Vector3(0, headH * 0.05, -0.03));
    attach(bones.Head, p2, pp2, basisQ);
    p2.rotateZ(-0.5);
    p2.rotateX(0.45);
  }
  if (has('noseCone')) {
    const g = new THREE.Group();
    const nose = part(new THREE.ConeGeometry(0.03, 0.15, 10), skinHex);
    nose.rotation.x = Math.PI / 2 + 0.42; // point forward + down
    g.add(nose);
    const np = headC.clone().add(fwd.clone().multiplyScalar(halfD * 1.02)).add(new THREE.Vector3(0, -headH * 0.04, 0));
    attach(bones.Head, g, np, basisQ);
  }
  if (has('helmet')) {
    const g = new THREE.Group();
    const helmHex = new THREE.Color(skin.palette.cap ?? '#7fa89e').getHex();
    const dome = part(new THREE.SphereGeometry(headR * 1.28, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), helmHex);
    dome.scale.y = 1.05;
    g.add(dome);
    const band = part(new THREE.TorusGeometry(headR * 1.24, headR * 0.13, 8, 20), new THREE.Color(helmHex).multiplyScalar(0.88).getHex());
    band.rotation.x = Math.PI / 2;
    band.position.y = -headR * 0.18;
    g.add(band);
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * Math.PI * 1.5;
      const rivet = part(new THREE.SphereGeometry(headR * 0.09, 6, 5), 0x2e4a44);
      rivet.position.set(Math.sin(a) * headR * 1.26, -headR * 0.16, Math.cos(a) * headR * 1.26);
      g.add(rivet);
    }
    for (const sgn of [-1, 1]) {
      const flap = part(new THREE.BoxGeometry(headR * 0.16, headR * 1.25, headR * 0.6), new THREE.Color(helmHex).multiplyScalar(0.92).getHex());
      flap.position.set(sgn * headR * 1.16, -headR * 0.75, -headR * 0.05);
      flap.rotation.z = sgn * 0.1;
      g.add(flap);
    }
    const knob = part(new THREE.SphereGeometry(headR * 0.16, 8, 6), new THREE.Color(helmHex).multiplyScalar(0.9).getHex());
    knob.position.y = headR * 0.72;
    g.add(knob);
    headFit(g);
    attach(bones.Head, g, new THREE.Vector3(headC.x, hMaxY - headR * 0.34, headC.z), basisQ);
  }
  if (has('cap')) {
    const cap = new THREE.Group();
    const capHex = new THREE.Color(skin.palette.cap ?? '#1f3f74').getHex();
    const dome = part(new THREE.SphereGeometry(headR * 1.24, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capHex);
    dome.scale.y = 0.6;
    cap.add(dome);
    const brimHex = new THREE.Color(capHex).multiplyScalar(0.72).getHex();
    const brim = part(new THREE.CylinderGeometry(headR * 1.24, headR * 1.24, 0.016, 18, 1, false, -0.5, 1.0), brimHex);
    brim.position.set(0, -0.012, 0);
    brim.rotation.x = 0.08;
    cap.add(brim);
    // Gold badge plate on the cap front (canonical guard/tax caps).
    const plate = part(new THREE.BoxGeometry(0.06, 0.05, 0.014), 0xe8b03e);
    plate.position.copy(fwd.clone().multiplyScalar(headR * 1.2)).add(new THREE.Vector3(0, 0.045, 0));
    plate.quaternion.copy(basisQ);
    cap.add(plate);
    headFit(cap);
    attach(bones.Head, cap, new THREE.Vector3(headC.x, hMaxY - headR * 0.24, headC.z), basisQ);
  }
  if (has('ears')) {
    for (const sgn of [-1, 1]) {
      const ear = new THREE.Group();
      const em = part(new THREE.SphereGeometry(headR * 0.34, 10, 8), skinHex);
      em.scale.set(0.4, 0.62, 0.55);
      ear.add(em);
      const ep = headC.clone().add(right.clone().multiplyScalar(sgn * halfW * 1.04)).add(new THREE.Vector3(0, -headH * 0.02, 0));
      attach(bones.Head, ear, ep, basisQ);
    }
  }
  if (has('earrings')) {
    for (const sgn of [-1, 1]) {
      const hoop = new THREE.Group();
      hoop.add(part(new THREE.TorusGeometry(0.02, 0.006, 6, 12), 0xe8b03e));
      const ep = headC.clone().add(right.clone().multiplyScalar(sgn * halfW * 1.08)).add(new THREE.Vector3(0, -headH * 0.16, 0));
      attach(bones.Head, hoop, ep, basisQ);
    }
  }
  if (has('pearlEar')) {
    for (const sgn of [-1, 1]) {
      const g = new THREE.Group();
      const ear = part(new THREE.ConeGeometry(0.032, 0.1, 8), skinHex);
      ear.rotation.z = sgn * -1.25;
      g.add(ear);
      const pearl = part(new THREE.SphereGeometry(0.013, 8, 6), 0xf8f4ea);
      pearl.position.set(sgn * 0.01, -0.045, 0);
      g.add(pearl);
      const ep = headC.clone().add(right.clone().multiplyScalar(sgn * halfW * 1.02)).add(new THREE.Vector3(0, headH * 0.04, 0));
      attach(bones.Head, g, ep, basisQ);
    }
  }
  if (has('sideHair')) {
    for (const sgn of [-1, 1]) {
      const tuft = new THREE.Group();
      const tm = part(new THREE.SphereGeometry(headR * 0.36, 10, 8), hairHex);
      tm.scale.set(0.3, 0.62, 0.72);
      tuft.add(tm);
      const tp = headC.clone().add(right.clone().multiplyScalar(sgn * halfW * 1.0)).add(fwd.clone().multiplyScalar(-0.02)).add(new THREE.Vector3(0, headH * 0.3, 0));
      attach(bones.Head, tuft, tp, basisQ);
    }
  }
  if (has('badge') && C.spine_03) {
    const chestBadge = part(new THREE.CircleGeometry(0.04, 6), 0xe8b03e);
    const sp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.02)).add(right.clone().multiplyScalar(-0.09)).add(new THREE.Vector3(0, 0.12, 0));
    attach(bones.spine_02, chestBadge, sp, basisQ);
  }
  if (has('tie') && C.spine_03) {
    const tie = new THREE.Group();
    tie.add(part(new THREE.BoxGeometry(0.075, 0.38, 0.015), 0xb7423f));
    const tp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.07)).add(new THREE.Vector3(0, -0.1, 0));
    attach(bones.spine_03, tie, tp, basisQ);
  }
  if (has('goldTie') && C.spine_03) {
    const tie = new THREE.Group();
    tie.add(part(new THREE.BoxGeometry(0.07, 0.34, 0.015), 0xe8b03e));
    const knot = part(new THREE.BoxGeometry(0.055, 0.06, 0.02), 0xd9a83e);
    knot.position.y = 0.19;
    tie.add(knot);
    const tp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.06)).add(new THREE.Vector3(0, -0.06, 0));
    attach(bones.spine_03, tie, tp, basisQ);
  }
  if (has('goldButton') && C.spine_02) {
    const btn = part(new THREE.SphereGeometry(0.018, 8, 6), 0xe8b03e);
    const bp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.015)).add(new THREE.Vector3(0, -0.02, 0));
    attach(bones.spine_02, btn, bp, basisQ);
  }
  if (has('flashlight') && C.hand_r) {
    const fl = new THREE.Group();
    const body = part(new THREE.CylinderGeometry(0.032, 0.036, 0.24, 10), 0x2b2e36);
    body.rotation.x = Math.PI / 2;
    fl.add(body);
    const headFl = part(new THREE.CylinderGeometry(0.05, 0.038, 0.07, 10), 0x3d414d);
    headFl.rotation.x = Math.PI / 2;
    headFl.position.z = 0.15;
    fl.add(headFl);
    const lens = part(new THREE.CircleGeometry(0.042, 10), 0xffe9a8);
    lens.position.z = 0.187;
    fl.add(lens);
    const spot = new THREE.SpotLight(0xffd98a, 5, 4.5, 0.55, 0.6, 1.2);
    spot.position.set(0, 0, 0.19);
    fl.add(spot);
    spot.target.position.set(0, -0.25, 2.2);
    fl.add(spot.target);
    attach(bones.hand_r, fl, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.05)), basisQ);
  }
  if (has('keys') && C.pelvis) {
    const keys = new THREE.Group();
    keys.add(part(new THREE.TorusGeometry(0.035, 0.008, 6, 14), 0xc9a13b));
    for (let i = 0; i < 2; i++) {
      const k = part(new THREE.BoxGeometry(0.016, 0.07, 0.005), 0xd8b34a);
      k.position.set(-0.02 + i * 0.035, -0.07, 0);
      k.rotation.z = -0.2 + i * 0.35;
      keys.add(k);
    }
    const kp = C.pelvis.c.clone().add(right.clone().multiplyScalar(0.17)).add(fwd.clone().multiplyScalar(0.1)).add(new THREE.Vector3(0, 0.02, 0));
    attach(bones.pelvis, keys, kp, basisQ);
  }
  if (has('clipboard') && C.hand_r) {
    const cb = new THREE.Group();
    cb.add(part(new THREE.BoxGeometry(0.25, 0.34, 0.02), 0x6b4226));
    const paper = part(new THREE.PlaneGeometry(0.2, 0.3), 0xfff4d6);
    paper.position.set(0.008, -0.02, -0.012);
    paper.rotation.y = Math.PI;
    cb.add(paper);
    const clip = part(new THREE.BoxGeometry(0.09, 0.03, 0.03), 0xb9bec9);
    clip.position.set(0, 0.17, 0.01);
    cb.add(clip);
    attach(bones.hand_r, cb, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.06)), basisQ);
  }
  if (has('cup') && C.hand_r) {
    const cup = new THREE.Group();
    cup.add(part(new THREE.CylinderGeometry(0.045, 0.035, 0.09, 10), 0xf8fafc));
    const tea = part(new THREE.CircleGeometry(0.04, 10), 0x7c4a24);
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.046;
    cup.add(tea);
    attach(bones.hand_r, cup, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.07)).add(new THREE.Vector3(0, 0.02, 0)), basisQ);
  }
  if (has('pen') && C.hand_l) {
    const pen = new THREE.Group();
    pen.add(part(new THREE.CylinderGeometry(0.011, 0.015, 0.22, 6), 0x26262b));
    attach(bones.hand_l, pen, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.06)), basisQ);
    pen.rotateX(Math.PI / 2.4);
  }
  if (has('shield') && C.hand_l) {
    const sh = new THREE.Group();
    sh.add(part(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 6), 0xd6a94a));
    sh.rotation.x = Math.PI / 2;
    attach(bones.hand_l, sh, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.12)), basisQ);
  }
  if (has('gauntlet') && C.hand_r) {
    const ga = part(new THREE.BoxGeometry(0.11, 0.13, 0.11), 0xe8b03e);
    attach(bones.hand_r, ga, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.03)), basisQ);
  }
  if (has('blade') && C.hand_r) {
    const bl = new THREE.Group();
    bl.add(part(new THREE.BoxGeometry(0.03, 0.1, 0.02), 0x3a2a17));
    const edge = part(new THREE.BoxGeometry(0.015, 0.24, 0.05), 0xc9d4e3);
    edge.position.y = 0.16;
    bl.add(edge);
    attach(bones.hand_r, bl, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.05)), basisQ);
    bl.rotateX(-0.5);
  }
  if (has('phone') && C.hand_r) {
    const ph = part(new THREE.BoxGeometry(0.07, 0.13, 0.015), 0x17181c);
    attach(bones.hand_r, ph, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.05)), basisQ);
  }
  if (has('stamp') && C.hand_r) {
    const st = new THREE.Group();
    st.add(part(new THREE.CylinderGeometry(0.03, 0.04, 0.09, 8), 0x7a2432));
    const base = part(new THREE.BoxGeometry(0.09, 0.03, 0.09), 0x3a2a17);
    base.position.y = -0.06;
    st.add(base);
    attach(bones.hand_r, st, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.05)), basisQ);
  }
  if (has('abacus') && C.hand_l) {
    const ab = new THREE.Group();
    ab.add(part(new THREE.BoxGeometry(0.2, 0.13, 0.02), 0x6b4429));
    for (let i = 0; i < 4; i++) {
      const bead = part(new THREE.SphereGeometry(0.016, 6, 5), 0xe8b03e);
      bead.position.set(-0.06 + i * 0.04, 0.02, 0.015);
      ab.add(bead);
    }
    attach(bones.hand_l, ab, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.07)), basisQ);
  }
  if (has('plant') && C.hand_l) {
    const pl = new THREE.Group();
    pl.add(part(new THREE.CylinderGeometry(0.05, 0.04, 0.07, 8), 0x9a4a2e));
    const leaf = part(new THREE.ConeGeometry(0.045, 0.16, 6), 0x3f7a44);
    leaf.position.y = 0.1;
    pl.add(leaf);
    attach(bones.hand_l, pl, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.06)), basisQ);
  }
  if (has('crown')) {
    const crown = new THREE.Group();
    crown.add(part(new THREE.CylinderGeometry(headR * 1.05, headR * 1.05, 0.07, 10, 1, true), 0xe8b03e));
    for (let i = 0; i < 5; i++) {
      const spike = part(new THREE.ConeGeometry(0.025, 0.07, 4), 0xe8b03e);
      const a = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * headR * 1.02, 0.06, Math.sin(a) * headR * 1.02);
      crown.add(spike);
    }
    attach(bones.Head, crown, new THREE.Vector3(headC.x, hMaxY - headR * 0.18, headC.z), basisQ);
  }
  if (has('baton') && C.hand_r) {
    const bat = new THREE.Group();
    const shaft = part(new THREE.CylinderGeometry(0.02, 0.024, 0.44, 8), 0x17181c);
    shaft.rotation.z = Math.PI / 2;
    shaft.rotation.y = 0.25;
    bat.add(shaft);
    const knob = part(new THREE.SphereGeometry(0.032, 8, 6), 0x26262b);
    knob.position.x = -0.23;
    bat.rotation.set(-0.5, 0.4, 0.35);
    bat.add(knob);
    attach(bones.hand_r, bat, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.08)), basisQ);
  }
  if (has('cupL') && C.hand_l) {
    const cup = new THREE.Group();
    cup.add(part(new THREE.CylinderGeometry(0.05, 0.038, 0.095, 10), 0xf8fafc));
    const coffee = part(new THREE.CircleGeometry(0.044, 10), 0x2b1a10);
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.048;
    cup.add(coffee);
    const handle = part(new THREE.TorusGeometry(0.026, 0.008, 6, 12, Math.PI), 0xf8fafc);
    handle.position.set(0.055, 0, 0);
    handle.rotation.z = -Math.PI / 2;
    cup.add(handle);
    attach(bones.hand_l, cup, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.09)).add(new THREE.Vector3(0, 0.07, 0)), basisQ);
  }
  if (has('nameCard') && C.spine_03) {
    const card = new THREE.Group();
    card.add(part(new THREE.BoxGeometry(0.095, 0.065, 0.01), 0xdfaf5b));
    const faceC = part(new THREE.PlaneGeometry(0.08, 0.05), 0xfff8e6);
    faceC.position.z = 0.006;
    card.add(faceC);
    const cp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.02)).add(right.clone().multiplyScalar(-0.1)).add(new THREE.Vector3(0, 0.12, 0));
    attach(bones.spine_02, card, cp, basisQ);
  }
  if (has('idBadge') && C.spine_03) {
    const bc = document.createElement('canvas');
    bc.width = 160;
    bc.height = 100;
    const bx = bc.getContext('2d')!;
    bx.fillStyle = '#fff8e6';
    bx.fillRect(0, 0, 160, 100);
    bx.strokeStyle = '#17101a';
    bx.lineWidth = 6;
    bx.strokeRect(3, 3, 154, 94);
    bx.fillStyle = '#17101a';
    bx.font = 'bold 30px sans-serif';
    bx.textAlign = 'center';
    bx.fillText('TAX OFF', 80, 42);
    bx.font = 'bold 28px sans-serif';
    bx.fillText('▣ 008', 80, 80);
    const btex = new THREE.CanvasTexture(bc);
    btex.colorSpace = THREE.SRGBColorSpace;
    const card = texPart(new THREE.PlaneGeometry(0.12, 0.075), btex);
    const cp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.02)).add(right.clone().multiplyScalar(-0.11)).add(new THREE.Vector3(0, 0.11, 0));
    attach(bones.spine_02, card, cp, basisQ);
  }
  if (has('idBadgePlain') && C.spine_03) {
    const bc = document.createElement('canvas');
    bc.width = 160;
    bc.height = 110;
    const bx = bc.getContext('2d')!;
    bx.fillStyle = '#fdf6e3';
    bx.fillRect(0, 0, 160, 110);
    bx.strokeStyle = '#17101a';
    bx.lineWidth = 7;
    bx.strokeRect(4, 4, 152, 102);
    bx.fillStyle = '#c9a06a';
    bx.fillRect(14, 18, 44, 52);
    bx.strokeRect(14, 18, 44, 52);
    bx.fillStyle = '#17101a';
    bx.fillRect(68, 24, 78, 9);
    bx.fillRect(68, 44, 62, 9);
    bx.fillRect(68, 64, 70, 9);
    bx.fillRect(14, 84, 132, 8);
    const btex = new THREE.CanvasTexture(bc);
    btex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    g.add(texPart(new THREE.PlaneGeometry(0.095, 0.065), btex));
    const clip = part(new THREE.BoxGeometry(0.03, 0.02, 0.012), 0xb9bec9);
    clip.position.y = 0.04;
    g.add(clip);
    const cp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.02)).add(right.clone().multiplyScalar(-0.105)).add(new THREE.Vector3(0, 0.1, 0));
    attach(bones.spine_02, g, cp, basisQ);
  }
  if (has('hrBadge') && C.spine_03) {
    const bc = document.createElement('canvas');
    bc.width = 160;
    bc.height = 120;
    const bx = bc.getContext('2d')!;
    bx.fillStyle = '#f5c542';
    bx.fillRect(0, 0, 160, 120);
    bx.strokeStyle = '#17101a';
    bx.lineWidth = 8;
    bx.strokeRect(4, 4, 152, 112);
    bx.fillStyle = '#17101a';
    bx.font = '900 64px sans-serif';
    bx.textAlign = 'center';
    bx.fillText('HR', 80, 84);
    const btex = new THREE.CanvasTexture(bc);
    btex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    g.add(texPart(new THREE.PlaneGeometry(0.1, 0.075), btex));
    const clip = part(new THREE.BoxGeometry(0.026, 0.018, 0.012), 0xb9bec9);
    clip.position.y = 0.04;
    g.add(clip);
    const cp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.045)).add(right.clone().multiplyScalar(-0.115)).add(new THREE.Vector3(0, 0.08, 0));
    attach(bones.spine_02, g, cp, basisQ);
  }
  if (has('pockets') && C.spine_03) {
    const pHex = new THREE.Color(skin.palette.torso).multiplyScalar(0.88).getHex();
    for (const sgn of [-1, 1]) {
      const pk = part(new THREE.BoxGeometry(0.095, 0.105, 0.014), pHex);
      const pp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.015)).add(right.clone().multiplyScalar(sgn * 0.105)).add(new THREE.Vector3(0, -0.1, 0));
      attach(bones.spine_02, pk, pp, basisQ);
    }
  }
  if (has('epaulettes')) {
    const eHex = new THREE.Color(skin.palette.torso).multiplyScalar(0.82).getHex();
    for (const bn of ['clavicle_l', 'clavicle_r']) {
      if (!C[bn] || !bones[bn]) continue;
      const ep = part(new THREE.BoxGeometry(0.12, 0.02, 0.08), eHex);
      attach(bones[bn], ep, C[bn].c.clone().add(new THREE.Vector3(0, 0.045, 0)), basisQ);
    }
  }
  if (has('pouches') && C.pelvis) {
    const belt = new THREE.Group();
    belt.add(part(new THREE.CylinderGeometry(0.205, 0.215, 0.045, 12, 1, true), 0x14141a));
    belt.scale.z = 0.78;
    attach(bones.pelvis, belt, C.pelvis.c.clone().add(new THREE.Vector3(0, 0.09, 0)), basisQ);
    for (const sgn of [-1, 1]) {
      const po = part(new THREE.BoxGeometry(0.07, 0.11, 0.05), 0x232c3d);
      const pp = C.pelvis.c.clone().add(right.clone().multiplyScalar(sgn * 0.2)).add(fwd.clone().multiplyScalar(0.03)).add(new THREE.Vector3(0, 0.02, 0));
      attach(bones.pelvis, po, pp, basisQ);
    }
  }
  if (has('lapels') && C.spine_03) {
    const lHex = new THREE.Color(skin.palette.torso).multiplyScalar(0.9).getHex();
    for (const sgn of [-1, 1]) {
      const lap = new THREE.Group();
      lap.add(part(new THREE.BoxGeometry(0.055, 0.24, 0.012), lHex));
      lap.rotation.z = sgn * 0.42;
      const lp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.02)).add(right.clone().multiplyScalar(sgn * 0.085)).add(new THREE.Vector3(0, 0.11, 0));
      attach(bones.spine_02, lap, lp, basisQ);
    }
  }
  if (has('shirtV') && C.spine_03) {
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.085, 0.11, 0, 0.085, 0.11, 0, 0, -0.13, 0], 3));
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
    tri.setIndex([0, 2, 1]); // CCW from +z so the shirt front faces the camera
    const v = part(tri, 0xfff8e6);
    const vp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.02)).add(new THREE.Vector3(0, 0.13, 0));
    attach(bones.spine_02, v, vp, basisQ);
  }
  if (has('cardiganInner') && C.spine_02) {
    const innerHex = new THREE.Color(skin.palette.inner ?? '#c9b18a').getHex();
    const panel = part(new THREE.BoxGeometry(0.15, 0.36, 0.016), innerHex);
    const pp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.012)).add(new THREE.Vector3(0, 0.03, 0));
    attach(bones.spine_02, panel, pp, basisQ);
    for (let i = 0; i < 2; i++) {
      const btn = part(new THREE.SphereGeometry(0.015, 8, 6), 0x3a2a2e);
      const bp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.03)).add(right.clone().multiplyScalar(-0.085)).add(new THREE.Vector3(0, -0.02 - i * 0.1, 0));
      attach(bones.spine_02, btn, bp, basisQ);
    }
  }
  if (has('blazerTop') && C.spine_02) {
    const innerHex = new THREE.Color(skin.palette.inner ?? '#ef6a5e').getHex();
    const panel = part(new THREE.BoxGeometry(0.14, 0.34, 0.016), innerHex);
    const pp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.012)).add(new THREE.Vector3(0, 0.03, 0));
    attach(bones.spine_02, panel, pp, basisQ);
  }
  if (has('sleevePatch')) {
    for (const bn of ['upperarm_l', 'upperarm_r']) {
      if (!C[bn] || !bones[bn]) continue;
      const sgn = bn.endsWith('_l') ? 1 : -1;
      const patch = part(new THREE.BoxGeometry(0.055, 0.065, 0.012), new THREE.Color(sleevesHex).multiplyScalar(0.78).getHex());
      const pp = C[bn].c.clone().add(right.clone().multiplyScalar(sgn * boneR(bn, 0.055) * 1.18)).add(new THREE.Vector3(0, 0.01, 0));
      attach(bones[bn], patch, pp, basisQ);
    }
  }
  if (has('witchTrim') && C.spine_03 && C.pelvis) {
    const collarT = new THREE.Group();
    collarT.add(part(new THREE.TorusGeometry(0.088, 0.013, 8, 16), trimHex));
    collarT.rotation.x = Math.PI / 2 - 0.25;
    attach(bones.spine_03, collarT, C.neck_01 ? C.neck_01.c.clone().add(new THREE.Vector3(0, -0.01, 0)) : C.spine_03.c.clone().add(new THREE.Vector3(0, 0.12, 0)), basisQ);
    for (let i = 0; i < 4; i++) {
      const btn = part(new THREE.SphereGeometry(0.018, 8, 6), trimHex);
      const bp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.03)).add(new THREE.Vector3(0, 0.14 - i * 0.085, 0));
      attach(bones.spine_02, btn, bp, basisQ);
    }
    const belt = new THREE.Group();
    belt.add(part(new THREE.CylinderGeometry(0.2, 0.21, 0.04, 14, 1, true), trimHex));
    belt.scale.z = 0.8;
    attach(bones.pelvis, belt, C.pelvis.c.clone().add(new THREE.Vector3(0, 0.1, 0)), basisQ);
    for (const bn of ['lowerarm_l', 'lowerarm_r']) {
      if (!C[bn] || !bones[bn]) continue;
      const hn = bn === 'lowerarm_l' ? 'hand_l' : 'hand_r';
      if (!C[hn]) continue;
      const axis = C[hn].c.clone().sub(C[bn].c).normalize();
      const cuff = new THREE.Group();
      cuff.add(part(new THREE.TorusGeometry(boneR(bn, 0.048) * 1.22, 0.013, 8, 14), trimHex));
      const cq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
      attach(bones[bn], cuff, C[hn].c.clone().add(axis.multiplyScalar(-0.035)), cq);
    }
  }
  if (has('apron') && C.spine_02 && C.spine_03) {
    const apronHex = 0x9aa04e;
    const g = new THREE.Group();
    g.add(part(new THREE.BoxGeometry(0.39, 0.66, 0.02), apronHex));
    const pocket = part(new THREE.BoxGeometry(0.14, 0.12, 0.016), new THREE.Color(apronHex).multiplyScalar(0.88).getHex());
    pocket.position.set(-0.03, 0.2, 0.016);
    g.add(pocket);
    for (let i = 0; i < 2; i++) {
      const pen = part(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 6), 0x5a6a7a);
      pen.position.set(0.015 + i * 0.03, 0.29, 0.02);
      g.add(pen);
    }
    // Purple ink splatters (deterministic scatter).
    let seed = 13;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 9; i++) {
      const r = 0.012 + rnd() * 0.022;
      const splat = part(new THREE.SphereGeometry(r, 7, 5), 0x5b3a8a);
      splat.scale.z = 0.25;
      splat.position.set(-0.16 + rnd() * 0.32, -0.3 + rnd() * 0.55, 0.013);
      g.add(splat);
    }
    const ap = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(chestZ + 0.01)).add(new THREE.Vector3(0, -0.2, 0));
    attach(bones.spine_02, g, ap, basisQ);
    // Ink spots on the shirt sleeves.
    for (const bn of ['upperarm_l', 'upperarm_r']) {
      if (!C[bn] || !bones[bn]) continue;
      for (let i = 0; i < 3; i++) {
        const spot = part(new THREE.SphereGeometry(0.011 + rnd() * 0.008, 6, 5), 0x5b3a8a);
        spot.scale.z = 0.3;
        const sp = C[bn].c.clone().add(fwd.clone().multiplyScalar(boneR(bn, 0.055) * 1.05)).add(new THREE.Vector3((rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.08, 0));
        attach(bones[bn], spot, sp, basisQ);
      }
    }
  }
  if (has('doorShield') && C.spine_02) {
    const dc = document.createElement('canvas');
    dc.width = 256;
    dc.height = 416;
    const dx = dc.getContext('2d')!;
    dx.fillStyle = '#83868a';
    dx.fillRect(0, 0, 256, 416);
    dx.strokeStyle = '#17101a';
    dx.lineWidth = 7;
    dx.strokeRect(4, 4, 248, 408);
    // 4-pane window.
    dx.fillStyle = '#a8adb2';
    dx.fillRect(38, 30, 180, 110);
    dx.strokeRect(38, 30, 180, 110);
    dx.beginPath();
    dx.moveTo(128, 30); dx.lineTo(128, 140);
    dx.moveTo(38, 85); dx.lineTo(218, 85);
    dx.stroke();
    dx.strokeStyle = 'rgba(23,16,26,.45)';
    dx.lineWidth = 4;
    for (const [x0, y0] of [[52, 120], [150, 66], [70, 60], [160, 126]] as const) {
      dx.beginPath(); dx.moveTo(x0, y0); dx.lineTo(x0 + 26, y0 - 20); dx.stroke();
    }
    dx.strokeStyle = '#17101a';
    dx.lineWidth = 6;
    // Recessed panels 2x2.
    for (const [px, py] of [[34, 168], [138, 168], [34, 292], [138, 292]] as const) {
      dx.fillStyle = '#787c80';
      dx.fillRect(px, py, 84, 96);
      dx.strokeRect(px, py, 84, 96);
    }
    // Gold knob + plate (right side, canonical).
    dx.fillStyle = '#d9a83e';
    dx.fillRect(196, 240, 34, 58);
    dx.strokeRect(196, 240, 34, 58);
    dx.beginPath();
    dx.arc(213, 262, 13, 0, Math.PI * 2);
    dx.fill();
    dx.stroke();
    dx.beginPath();
    dx.arc(213, 286, 5, 0, Math.PI * 2);
    dx.fillStyle = '#17101a';
    dx.fill();
    const dtex = new THREE.CanvasTexture(dc);
    dtex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    g.add(part(new THREE.BoxGeometry(0.72, 1.02, 0.05), 0x6e7175));
    const front = texPart(new THREE.PlaneGeometry(0.72, 1.02), dtex);
    front.position.z = 0.027;
    g.add(front);
    const dp = C.spine_02.c.clone().add(fwd.clone().multiplyScalar(0.3)).add(new THREE.Vector3(0, -0.31, 0));
    attach(bones.spine_02, g, dp, basisQ);
  }
  if (has('bell') && C.hand_r) {
    const g = new THREE.Group();
    const handle = part(new THREE.CylinderGeometry(0.013, 0.016, 0.08, 8), 0x7a4a2e);
    handle.position.y = 0.055;
    g.add(handle);
    const knob = part(new THREE.SphereGeometry(0.02, 8, 6), 0x8a5a34);
    knob.position.y = 0.1;
    g.add(knob);
    const bodyB = part(new THREE.CylinderGeometry(0.024, 0.058, 0.075, 12, 1, true), 0xe8b03e);
    bodyB.position.y = -0.02;
    g.add(bodyB);
    const rim = part(new THREE.TorusGeometry(0.056, 0.009, 6, 14), 0xd9a83e);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.056;
    g.add(rim);
    const clap = part(new THREE.SphereGeometry(0.016, 8, 6), 0xc98f2e);
    clap.position.y = -0.062;
    g.add(clap);
    g.scale.setScalar(1.3);
    attach(bones.hand_r, g, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.06)).add(new THREE.Vector3(0, 0.03, 0)), basisQ);
    g.quaternion.multiply(HAND_R_UP);
  }
  if (has('pompom') && C.hand_r) {
    const geo = new THREE.SphereGeometry(0.125, 10, 8);
    const p = geo.attributes.position;
    let seed = 29;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(0.72 + rnd() * 0.55);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    const flat = geo.toNonIndexed();
    flat.computeVertexNormals();
    const g = new THREE.Group();
    g.add(part(flat, 0x5cb84d));
    const grip = part(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 6), 0x3f7a44);
    grip.position.y = -0.1;
    g.add(grip);
    attach(bones.hand_r, g, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.05)).add(new THREE.Vector3(0, 0.09, 0)), basisQ);
  }
  if (has('stampApproved') && C.hand_r) {
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 96;
    const sx = sc.getContext('2d')!;
    sx.fillStyle = '#d94f43';
    sx.fillRect(0, 0, 256, 96);
    sx.strokeStyle = '#17101a';
    sx.lineWidth = 7;
    sx.strokeRect(4, 4, 248, 88);
    sx.fillStyle = '#17101a';
    sx.font = '900 44px sans-serif';
    sx.textAlign = 'center';
    sx.fillText('APPROVED', 128, 64);
    const stex = new THREE.CanvasTexture(sc);
    stex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    const knob = part(new THREE.SphereGeometry(0.05, 12, 9), 0xd9a06a);
    knob.scale.y = 1.25;
    knob.position.y = 0.14;
    g.add(knob);
    const neck = part(new THREE.CylinderGeometry(0.022, 0.034, 0.06, 8), 0xbf7f56);
    neck.position.y = 0.06;
    g.add(neck);
    g.add(part(new THREE.BoxGeometry(0.24, 0.1, 0.12), 0x8a5a34));
    const band = texPart(new THREE.PlaneGeometry(0.24, 0.09), stex);
    band.position.z = 0.062;
    g.add(band);
    const inkBase = part(new THREE.BoxGeometry(0.24, 0.018, 0.12), 0x5b3a8a);
    inkBase.position.y = -0.058;
    g.add(inkBase);
    for (let i = 0; i < 4; i++) {
      const drip = part(new THREE.ConeGeometry(0.011, 0.05 + (i % 2) * 0.03, 6), 0x6b3fa0);
      drip.rotation.x = Math.PI;
      drip.position.set(-0.09 + i * 0.06, -0.09 - (i % 2) * 0.012, 0.03);
      g.add(drip);
    }
    g.scale.setScalar(1.55);
    attach(bones.hand_r, g, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.07)).add(new THREE.Vector3(0, 0.06, 0)), basisQ);
    g.quaternion.multiply(HAND_R_UP);
  }
  if (has('briefcase') && C.hand_r) {
    const g = new THREE.Group();
    g.add(part(new THREE.BoxGeometry(0.31, 0.23, 0.09), 0x2e2e33));
    const flap = part(new THREE.BoxGeometry(0.315, 0.1, 0.095), 0x3a3a40);
    flap.position.y = 0.065;
    g.add(flap);
    const clasp = part(new THREE.BoxGeometry(0.055, 0.045, 0.014), 0xe8b03e);
    clasp.position.set(0, 0.01, 0.05);
    g.add(clasp);
    const handle = part(new THREE.TorusGeometry(0.05, 0.011, 6, 12, Math.PI), 0x1c1c20);
    handle.position.y = 0.115;
    g.add(handle);
    g.scale.setScalar(1.15);
    attach(bones.hand_r, g, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.16)).add(right.clone().multiplyScalar(-0.07)).add(new THREE.Vector3(0, -0.14, 0)), basisQ);
    g.quaternion.multiply(HAND_R_UP);
  }
  if (has('ledgerBook') && C.hand_l) {
    const g = new THREE.Group();
    g.add(part(new THREE.BoxGeometry(0.27, 0.35, 0.075), 0x1c1c20));
    const pages = part(new THREE.BoxGeometry(0.25, 0.33, 0.055), 0xf3e5bb);
    pages.position.set(0.012, 0.005, 0);
    g.add(pages);
    const cover = part(new THREE.BoxGeometry(0.27, 0.35, 0.012), 0x232328);
    cover.position.z = 0.038;
    g.add(cover);
    for (const [cx, cy] of [[-0.115, 0.155], [0.115, 0.155], [-0.115, -0.155], [0.115, -0.155]] as const) {
      const corner = part(new THREE.BoxGeometry(0.045, 0.045, 0.016), 0xd9a83e);
      corner.position.set(cx, cy, 0.04);
      g.add(corner);
    }
    for (let i = 0; i < 2; i++) {
      const bandB = part(new THREE.BoxGeometry(0.02, 0.05, 0.085), 0x8a6a2e);
      bandB.position.set(-0.14, -0.08 + i * 0.16, 0);
      g.add(bandB);
    }
    g.scale.setScalar(1.3);
    attach(bones.hand_l, g, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.12)).add(new THREE.Vector3(0, 0.02, 0)), basisQ);
    g.quaternion.multiply(HAND_L_BOOK);
  }
  if (has('coin') && C.hand_r) {
    const g = new THREE.Group();
    const coin = part(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 14), 0xe8b03e);
    coin.quaternion.multiply(HAND_R_COIN);
    g.add(coin);
    attach(bones.hand_r, g, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.06)).add(new THREE.Vector3(0, 0.05, 0)), basisQ);
  }

  // ---- bake: all garment/prop parts -> 2 skinned meshes ----
  // Colored parts merge into one vertex-colored mesh; canvas-textured
  // parts merge into one atlas mesh. Both rigid-skinned per bone, so
  // they deform exactly like the bone-attached originals.
  const bakeParts = (): void => {
    root.updateMatrixWorld(true);
    const invBind = new THREE.Matrix4().copy(body.bindMatrix).invert();
    const boneIndex = new Map<THREE.Bone, number>();
    body.skeleton.bones.forEach((b, i) => boneIndex.set(b, i));
    interface Collected { mesh: THREE.Mesh; bone: THREE.Bone }
    const colored: Collected[] = [];
    const textured: Collected[] = [];
    for (const bn in bones) {
      const bone = bones[bn];
      const stack: THREE.Object3D[] = [bone];
      while (stack.length) {
        const o = stack.pop()!;
        for (const child of o.children) {
          if ((child as THREE.Bone).isBone) continue;
          const m = child as THREE.Mesh;
          if (m.isMesh && m !== face && m.name !== 'starsSpin') {
            const mat = m.material as THREE.MeshBasicMaterial;
            if (mat.map && mat.map !== faceMat.map) textured.push({ mesh: m, bone });
            else colored.push({ mesh: m, bone });
          }
          stack.push(child);
        }
      }
    }
    const bakeGeo = (m: THREE.Mesh, bone: THREE.Bone): THREE.BufferGeometry => {
      let g = m.geometry.clone();
      if (g.index) g = g.toNonIndexed();
      m.updateWorldMatrix(true, false);
      const mtx = new THREE.Matrix4().multiplyMatrices(invBind, m.matrixWorld);
      g.applyMatrix4(mtx);
      const n = g.attributes.position.count;
      const si = new Uint16Array(n * 4);
      const sw = new Float32Array(n * 4);
      const bi = boneIndex.get(bone) ?? 0;
      for (let i = 0; i < n; i++) {
        si[i * 4] = bi;
        sw[i * 4] = 1;
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      return g;
    };
    const strip = (g: THREE.BufferGeometry, keep: string[]): THREE.BufferGeometry => {
      for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
      return g;
    };
    // Colored merge.
    if (colored.length) {
      const geos = colored.map(({ mesh, bone }) => {
        const g = bakeGeo(mesh, bone);
        const col = (mesh.material as THREE.MeshToonMaterial).color ?? new THREE.Color(0xffffff);
        const n = g.attributes.position.count;
        const carr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          carr[i * 3] = col.r;
          carr[i * 3 + 1] = col.g;
          carr[i * 3 + 2] = col.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(carr, 3));
        return strip(g, ['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight']);
      });
      const merged = mergeGeometries(geos, false);
      if (merged) {
        const clothes = new THREE.SkinnedMesh(merged, toonMat({ vertexColors: true }));
        clothes.frustumCulled = false;
        clothes.bind(body.skeleton, body.bindMatrix);
        scene.add(clothes);
        addOutline(clothes, 0.0075);
      }
    }
    // Atlas merge for textured parts.
    if (textured.length) {
      const texList: THREE.Texture[] = [];
      for (const { mesh } of textured) {
        const t = (mesh.material as THREE.MeshBasicMaterial).map!;
        if (!texList.includes(t)) texList.push(t);
      }
      const cols = 2;
      const rows = Math.ceil(texList.length / cols);
      const slotW = 512;
      const slotH = 512;
      const ac = document.createElement('canvas');
      ac.width = cols * slotW;
      ac.height = rows * slotH;
      const ax = ac.getContext('2d')!;
      texList.forEach((t, i) => {
        const img = t.image as HTMLCanvasElement;
        ax.drawImage(img, (i % cols) * slotW, Math.floor(i / cols) * slotH, slotW, slotH);
      });
      const atlas = new THREE.CanvasTexture(ac);
      atlas.colorSpace = THREE.SRGBColorSpace;
      atlas.flipY = false;
      const geos = textured.map(({ mesh, bone }) => {
        const g = bakeGeo(mesh, bone);
        const ti = texList.indexOf((mesh.material as THREE.MeshBasicMaterial).map!);
        const col = ti % cols;
        const row = Math.floor(ti / cols);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i);
          const v = uv.getY(i);
          uv.setXY(i, (col + u) / cols, (row + (1 - v)) / rows);
        }
        return strip(g, ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']);
      });
      const merged = mergeGeometries(geos, false);
      if (merged) {
        const texMesh = new THREE.SkinnedMesh(merged, new THREE.MeshBasicMaterial({ map: atlas }));
        texMesh.frustumCulled = false;
        texMesh.bind(body.skeleton, body.bindMatrix);
        scene.add(texMesh);
      }
    }
    for (const { mesh } of [...colored, ...textured]) mesh.parent?.remove(mesh);
  };
  bakeParts();

  for (const m of meshes) addOutline(m, (m.geometry.boundingSphere?.radius ?? 1) * 0.014);

  // Canonical proportions (head/torso/leg/arm scale from the
  // character's 2D art). UAL clips carry scale tracks, so the mixer
  // overwrites bone scale every frame — applyProportions() must run
  // AFTER each mixer.update(). Face/props are bone children (or
  // rigid-skinned to bones) and grow with it.
  const applyProportions = () => {
    if (bones.Head) bones.Head.scale.set(skin.headScale * (skin.headWidth ?? 1.3), skin.headScale, skin.headScale * 1.08);
    for (const bn of ['upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r']) {
      if (bones[bn]) bones[bn].scale.setScalar(skin.armScale);
    }
    const ts = skin.torsoScale ?? 1;
    for (const bn of ['pelvis', 'spine_01', 'spine_02', 'spine_03']) {
      if (bones[bn]) bones[bn].scale.set(ts, 1, ts);
    }
    const ls = skin.legScale ?? 1;
    const lw = skin.legWidth ?? 1;
    for (const bn of ['thigh_l', 'calf_l', 'thigh_r', 'calf_r']) {
      if (bones[bn]) bones[bn].scale.set(lw, ls, lw);
    }
  };
  applyProportions();

  // Blob contact shadow (cheap, chuẩn-flat).
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  root.add(shadow);

  const char: Character3D = {
    root,
    bones,
    faceMat,
    faceKind: skin.face,
    stars,
    shadow,
    applyProportions,
    setExpression(expr: Expression) {
      faceMat.map = faceTexture(skin.face, expr);
      faceMat.needsUpdate = true;
    },
  };
  return char;
}
