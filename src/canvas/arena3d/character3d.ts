// 3D character builder for the Arena (Phần 1B 3D).
//
// Base: Quaternius UAL mannequin (CC0, public/models/UAL1.glb) with
// the Chu-approved prototype treatment
// (research-animation/3d-characters/prototype):
// - clothing VOLUME over every joint (Chu 4/12 graphics principle):
//   sleeve/trouser tubes span elbow/knee, torso shell + collar +
//   hem cover neck/hip joints, shoulder caps + shoe boxes — real
//   lit geometry, never flat paint on the smooth mannequin,
// - dominant-bone vertex coloring from the skin palette (skin only
//   where skin shows: head, neck, hands),
// - MeshToonMaterial 3-band gradient + inverted-hull ink outline
//   (viền đen đậm sạch mượt — no wobble, no spikes),
// - hand-drawn face on an elliptical cylinder hugging the head,
//   expressions swapped by battle state,
// - bone-attached props (cap, flashlight, clipboard, ...),
// - Proportions per Chu's 4/12 hard rule: head/arm scale measured
//   from EACH character's canonical 2D art (gemini-pack full-body),
//   never a uniform chibi factor — identity, outfit, props and
//   ratios must match the canonical character 100%.
// Skin configs come from skins.json (scripts/skin-pipeline.mjs).

import * as THREE from 'three';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Expression, FaceKind, faceTexture, starTexture } from './faces';
import skinsData from './skins.json';

export interface SkinConfig {
  palette: { skin: string; torso: string; sleeves: string; legs: string; shoes: string; hair: string; cap?: string };
  face: FaceKind;
  props: string[];
  attackClip: string;
  headScale: number;
  armScale: number;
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

function prop(geo: THREE.BufferGeometry, color: number): THREE.Mesh {
  return new THREE.Mesh(geo, toonMat({ color }));
}
function outlinedProp(geo: THREE.BufferGeometry, color: number, w = 0.006): THREE.Group {
  const g = new THREE.Group();
  g.add(prop(geo, color));
  const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));
  o.scale.setScalar(1 + w * 8);
  g.add(o);
  return g;
}

function paletteFor(skin: SkinConfig): (bone: string) => number {
  const P = skin.palette;
  const skinC = new THREE.Color(P.skin).getHex();
  const torso = new THREE.Color(P.torso).getHex();
  const sleeves = new THREE.Color(P.sleeves).getHex();
  const legs = new THREE.Color(P.legs).getHex();
  const shoes = new THREE.Color(P.shoes).getHex();
  const hair = new THREE.Color(P.hair).getHex();
  return (b: string) => {
    if (b === 'Head') return skinC;
    if (b === 'neck_01') return skinC;
    if (b.startsWith('spine') || b.startsWith('clavicle') || b.startsWith('upperarm')) return torso;
    if (b.startsWith('lowerarm')) return sleeves;
    if (
      b.startsWith('hand') ||
      b.includes('thumb') ||
      b.includes('index') ||
      b.includes('middle') ||
      b.includes('pinky') ||
      b.includes('ring')
    )
      return skinC;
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

  // Face: elliptical cylinder hugging the head front (MeshBasic so
  // the ink stays black under any light).
  const segLen = 2.2;
  const faceGeo = new THREE.CylinderGeometry(halfW * 1.14, halfW * 1.14, headH * 1.0, 24, 1, true, -segLen / 2, segLen);
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTexture(skin.face, 'normal'), transparent: true, side: THREE.FrontSide });
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.scale.z = (halfD * 1.14) / (halfW * 1.14);
  attach(bones.Head, face, headC.clone().add(fwd.clone().multiplyScalar(0.012)).add(new THREE.Vector3(0, 0.005, 0)), basisQ);
  face.scale.z = (halfD * 1.14) / (halfW * 1.14);

  // Stunned stars orbiting the head.
  const stars = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), transparent: true }));
    s.scale.setScalar(0.16);
    stars.add(s);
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
  const tubeBetween = (boneName: string, from: THREE.Vector3, to: THREE.Vector3, radius: number, color: number, ext = 0.3): THREE.Group | null => {
    const bone = bones[boneName];
    if (!bone) return null;
    const dir = to.clone().sub(from);
    const len = dir.length();
    if (len < 0.01) return null;
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const m = outlinedProp(new THREE.CylinderGeometry(radius, radius * 0.92, len * (1 + ext * 2), 14, 1), color, 0.008);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    attach(bone, m, mid, q);
    return m;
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
      C.spine_03.c.clone().add(new THREE.Vector3(0, 0.07, 0)),
      torsoR('spine_02', 0.17) * 1.1,
      torsoHex,
      0.06
    );
    if (shell) shell.scale.set(1, 1, 0.8);
  }
  if (C.neck_01 && bones.spine_03) {
    const collar = outlinedProp(new THREE.TorusGeometry(0.076, 0.02, 10, 18), new THREE.Color(torsoHex).multiplyScalar(0.94).getHex(), 0.01);
    collar.rotation.x = Math.PI / 2;
    attach(bones.spine_03, collar, C.neck_01.c.clone().add(new THREE.Vector3(0, -0.015, 0)), basisQ);
  }
  if (C.pelvis && bones.pelvis) {
    const hem = outlinedProp(new THREE.CylinderGeometry(torsoR('pelvis', 0.19) * 1.12, torsoR('pelvis', 0.19) * 1.18, 0.18, 16, 1), torsoHex, 0.008);
    hem.scale.set(1, 1, 0.8);
    attach(bones.pelvis, hem, C.pelvis.c.clone().add(new THREE.Vector3(0, 0.01, 0)), basisQ);
  }
  for (const side of ['l', 'r'] as const) {
    const ua = `upperarm_${side}`;
    const la = `lowerarm_${side}`;
    const ha = `hand_${side}`;
    const th = `thigh_${side}`;
    const ca = `calf_${side}`;
    const ft = `foot_${side}`;
    // Shoulder cap over the shoulder ball.
    if (C[ua] && bones[ua]) {
      const capS = outlinedProp(new THREE.SphereGeometry(boneR(ua, 0.06) * 1.3, 14, 10), torsoHex, 0.01);
      capS.scale.set(1, 0.85, 1);
      attach(bones[ua], capS, C[ua].c.clone().add(new THREE.Vector3(0, 0.03, 0)), basisQ);
    }
    // Sleeves spanning the elbow + cuff at the wrist.
    if (C[ua] && C[la]) tubeBetween(ua, C[ua].c, C[la].c, boneR(ua, 0.055) * 1.16, sleevesHex, 0.38);
    if (C[la] && C[ha]) {
      tubeBetween(la, C[la].c, C[ha].c, boneR(la, 0.048) * 1.14, sleevesHex, 0.3);
      const cuff = outlinedProp(new THREE.TorusGeometry(boneR(la, 0.048) * 1.18, 0.016, 8, 16), new THREE.Color(sleevesHex).multiplyScalar(0.85).getHex(), 0.012);
      const axis = C[ha].c.clone().sub(C[la].c).normalize();
      const cq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
      attach(bones[la], cuff, C[ha].c.clone().add(axis.multiplyScalar(-0.03)), cq);
    }
    // Trousers spanning the knee + shoe box over the foot.
    if (C[th] && C[ca]) tubeBetween(th, C[th].c, C[ca].c, boneR(th, 0.085) * 1.13, legsHex, 0.32);
    if (C[ca] && C[ft]) tubeBetween(ca, C[ca].c, C[ft].c, boneR(ca, 0.065) * 1.12, legsHex, 0.26);
    if (C[ft] && bones[ft]) {
      const shoe = outlinedProp(new THREE.BoxGeometry(Math.max(0.085, C[ft].w * 1.05), 0.06, Math.max(0.2, C[ft].d * 1.12)), shoesHex, 0.01);
      attach(bones[ft], shoe, C[ft].c.clone().add(fwd.clone().multiplyScalar(0.025)).add(new THREE.Vector3(0, -0.012, 0)), basisQ);
    }
  }

  // ---- props (bone-attached) ----
  const has = (p: string) => skin.props.includes(p);
  if (has('hair')) {
    const hair = outlinedProp(new THREE.SphereGeometry(headR * 1.16, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.Color(skin.palette.hair).getHex(), 0.01);
    hair.scale.y = 0.85;
    attach(bones.Head, hair, new THREE.Vector3(headC.x, hMaxY - headR * 0.36, headC.z), basisQ);
  }
  if (has('cap')) {
    const cap = new THREE.Group();
    const capHex = new THREE.Color(skin.palette.cap ?? '#1f3f74').getHex();
    const dome = outlinedProp(new THREE.SphereGeometry(headR * 1.24, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), capHex, 0.01);
    dome.scale.y = 0.6;
    cap.add(dome);
    const brimHex = new THREE.Color(capHex).multiplyScalar(0.72).getHex();
    const brim = outlinedProp(new THREE.CylinderGeometry(headR * 1.24, headR * 1.24, 0.016, 20, 1, false, -0.5, 1.0), brimHex, 0.01);
    brim.position.set(0, -0.012, 0);
    brim.rotation.x = 0.08;
    cap.add(brim);
    // Gold badge plate on the cap front (canonical guard/tax caps).
    const plate = outlinedProp(new THREE.BoxGeometry(0.06, 0.05, 0.014), 0xe8b03e, 0.016);
    plate.position.copy(fwd.clone().multiplyScalar(headR * 1.2)).add(new THREE.Vector3(0, 0.045, 0));
    plate.quaternion.copy(basisQ);
    cap.add(plate);
    attach(bones.Head, cap, new THREE.Vector3(headC.x, hMaxY - headR * 0.24, headC.z), basisQ);
  }
  if (has('badge') && C.spine_03) {
    const chestBadge = new THREE.Mesh(new THREE.CircleGeometry(0.04, 6), new THREE.MeshBasicMaterial({ color: 0xe8b03e }));
    const sp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(0.165)).add(right.clone().multiplyScalar(-0.09)).add(new THREE.Vector3(0, 0.06, 0));
    attach(bones.spine_03, chestBadge, sp, basisQ);
  }
  if (has('tie') && C.spine_03) {
    const tie = outlinedProp(new THREE.BoxGeometry(0.075, 0.38, 0.015), 0xb7423f, 0.01);
    const tp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(0.26)).add(new THREE.Vector3(0, -0.04, 0)).add(new THREE.Vector3(0, -0.06, 0));
    attach(bones.spine_03, tie, tp, basisQ);
  }
  if (has('flashlight') && C.hand_r) {
    const fl = new THREE.Group();
    const body = outlinedProp(new THREE.CylinderGeometry(0.032, 0.036, 0.24, 12), 0x2b2e36, 0.012);
    body.rotation.x = Math.PI / 2;
    fl.add(body);
    const headFl = outlinedProp(new THREE.CylinderGeometry(0.05, 0.038, 0.07, 12), 0x3d414d, 0.012);
    headFl.rotation.x = Math.PI / 2;
    headFl.position.z = 0.15;
    fl.add(headFl);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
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
    keys.add(new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 16), toonMat({ color: 0xc9a13b })));
    for (let i = 0; i < 2; i++) {
      const k = prop(new THREE.BoxGeometry(0.016, 0.07, 0.005), 0xd8b34a);
      k.position.set(-0.02 + i * 0.035, -0.07, 0);
      k.rotation.z = -0.2 + i * 0.35;
      keys.add(k);
    }
    const kp = C.pelvis.c.clone().add(right.clone().multiplyScalar(0.17)).add(fwd.clone().multiplyScalar(0.1)).add(new THREE.Vector3(0, 0.02, 0));
    attach(bones.pelvis, keys, kp, basisQ);
  }
  if (has('clipboard') && C.hand_r) {
    const cb = new THREE.Group();
    cb.add(outlinedProp(new THREE.BoxGeometry(0.25, 0.34, 0.02), 0x6b4226, 0.01));
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }));
    paper.position.set(0.008, -0.02, -0.012);
    cb.add(paper);
    const clip = prop(new THREE.BoxGeometry(0.09, 0.03, 0.03), 0xb9bec9);
    clip.position.set(0, 0.17, 0.01);
    cb.add(clip);
    attach(bones.hand_r, cb, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.06)), basisQ);
  }
  if (has('cup') && C.hand_r) {
    const cup = new THREE.Group();
    cup.add(outlinedProp(new THREE.CylinderGeometry(0.045, 0.035, 0.09, 12), 0xf8fafc, 0.012));
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), new THREE.MeshBasicMaterial({ color: 0x7c4a24 }));
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.046;
    cup.add(tea);
    attach(bones.hand_r, cup, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.07)).add(new THREE.Vector3(0, 0.02, 0)), basisQ);
  }
  if (has('pen') && C.hand_l) {
    const pen = outlinedProp(new THREE.CylinderGeometry(0.011, 0.015, 0.22, 8), 0x26262b, 0.02);
    pen.rotation.x = Math.PI / 2.4;
    attach(bones.hand_l, pen, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.06)), basisQ);
  }
  if (has('shield') && C.hand_l) {
    const sh = outlinedProp(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 6), 0xd6a94a, 0.01);
    sh.rotation.x = Math.PI / 2;
    attach(bones.hand_l, sh, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.12)), basisQ);
  }
  if (has('gauntlet') && C.hand_r) {
    const ga = outlinedProp(new THREE.BoxGeometry(0.11, 0.13, 0.11), 0xe8b03e, 0.012);
    attach(bones.hand_r, ga, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.03)), basisQ);
  }
  if (has('blade') && C.hand_r) {
    const bl = new THREE.Group();
    const grip = outlinedProp(new THREE.BoxGeometry(0.03, 0.1, 0.02), 0x3a2a17, 0.015);
    bl.add(grip);
    const edge = outlinedProp(new THREE.BoxGeometry(0.015, 0.24, 0.05), 0xc9d4e3, 0.012);
    edge.position.y = 0.16;
    bl.add(edge);
    bl.rotation.x = -0.5;
    attach(bones.hand_r, bl, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.05)), basisQ);
  }
  if (has('phone') && C.hand_r) {
    const ph = outlinedProp(new THREE.BoxGeometry(0.07, 0.13, 0.015), 0x17181c, 0.015);
    attach(bones.hand_r, ph, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.05)), basisQ);
  }
  if (has('stamp') && C.hand_r) {
    const st = new THREE.Group();
    st.add(outlinedProp(new THREE.CylinderGeometry(0.03, 0.04, 0.09, 10), 0x7a2432, 0.012));
    const base = outlinedProp(new THREE.BoxGeometry(0.09, 0.03, 0.09), 0x3a2a17, 0.012);
    base.position.y = -0.06;
    st.add(base);
    attach(bones.hand_r, st, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.05)), basisQ);
  }
  if (has('abacus') && C.hand_l) {
    const ab = new THREE.Group();
    ab.add(outlinedProp(new THREE.BoxGeometry(0.2, 0.13, 0.02), 0x6b4429, 0.01));
    for (let i = 0; i < 4; i++) {
      const bead = prop(new THREE.SphereGeometry(0.016, 8, 6), 0xe8b03e);
      bead.position.set(-0.06 + i * 0.04, 0.02, 0.015);
      ab.add(bead);
    }
    attach(bones.hand_l, ab, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.07)), basisQ);
  }
  if (has('plant') && C.hand_l) {
    const pl = new THREE.Group();
    pl.add(outlinedProp(new THREE.CylinderGeometry(0.05, 0.04, 0.07, 10), 0x9a4a2e, 0.012));
    const leaf = prop(new THREE.ConeGeometry(0.045, 0.16, 6), 0x3f7a44);
    leaf.position.y = 0.1;
    pl.add(leaf);
    attach(bones.hand_l, pl, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.06)), basisQ);
  }
  if (has('crown')) {
    const crown = new THREE.Group();
    const band = outlinedProp(new THREE.CylinderGeometry(headR * 1.05, headR * 1.05, 0.07, 12, 1, true), 0xe8b03e, 0.012);
    crown.add(band);
    for (let i = 0; i < 5; i++) {
      const spike = prop(new THREE.ConeGeometry(0.025, 0.07, 4), 0xe8b03e);
      const a = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * headR * 1.02, 0.06, Math.sin(a) * headR * 1.02);
      crown.add(spike);
    }
    attach(bones.Head, crown, new THREE.Vector3(headC.x, hMaxY - headR * 0.18, headC.z), basisQ);
  }


  // ---- canonical identity props (Chu 4/12: match the 2D art) ----
  if (has('ears')) {
    for (const sgn of [-1, 1]) {
      const ear = outlinedProp(new THREE.SphereGeometry(headR * 0.34, 12, 10), new THREE.Color(skin.palette.skin).getHex(), 0.012);
      ear.scale.set(0.4, 0.62, 0.55);
      const ep = headC.clone().add(right.clone().multiplyScalar(sgn * halfW * 1.04)).add(new THREE.Vector3(0, -headH * 0.02, 0));
      attach(bones.Head, ear, ep, basisQ);
    }
  }
  if (has('sideHair')) {
    for (const sgn of [-1, 1]) {
      const tuft = outlinedProp(new THREE.SphereGeometry(headR * 0.36, 12, 10), new THREE.Color(skin.palette.hair).getHex(), 0.012);
      tuft.scale.set(0.3, 0.62, 0.72);
      const tp = headC.clone().add(right.clone().multiplyScalar(sgn * halfW * 1.0)).add(fwd.clone().multiplyScalar(-0.02)).add(new THREE.Vector3(0, headH * 0.3, 0));
      attach(bones.Head, tuft, tp, basisQ);
    }
  }
  if (has('baton') && C.hand_r) {
    const bat = new THREE.Group();
    const shaft = outlinedProp(new THREE.CylinderGeometry(0.02, 0.024, 0.44, 10), 0x17181c, 0.014);
    shaft.rotation.z = Math.PI / 2;
    shaft.rotation.y = 0.25;
    bat.add(shaft);
    const knob = prop(new THREE.SphereGeometry(0.032, 10, 8), 0x26262b);
    knob.position.x = -0.23;
    bat.rotation.set(-0.5, 0.4, 0.35);
    bat.add(knob);
    attach(bones.hand_r, bat, C.hand_r.c.clone().add(fwd.clone().multiplyScalar(0.08)), basisQ);
  }
  if (has('cupL') && C.hand_l) {
    const cup = new THREE.Group();
    cup.add(outlinedProp(new THREE.CylinderGeometry(0.05, 0.038, 0.095, 12), 0xf8fafc, 0.012));
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.044, 12), new THREE.MeshBasicMaterial({ color: 0x2b1a10 }));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.048;
    cup.add(coffee);
    const handle = prop(new THREE.TorusGeometry(0.026, 0.008, 8, 14, Math.PI), 0xf8fafc);
    handle.position.set(0.055, 0, 0);
    handle.rotation.z = -Math.PI / 2;
    cup.add(handle);
    attach(bones.hand_l, cup, C.hand_l.c.clone().add(fwd.clone().multiplyScalar(0.09)).add(new THREE.Vector3(0, 0.07, 0)), basisQ);
  }
  if (has('nameCard') && C.spine_03) {
    const card = new THREE.Group();
    card.add(outlinedProp(new THREE.BoxGeometry(0.095, 0.065, 0.01), 0xdfaf5b, 0.012));
    const faceC = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.05), new THREE.MeshBasicMaterial({ color: 0xfff8e6 }));
    faceC.position.z = 0.006;
    card.add(faceC);
    const cp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(0.175)).add(right.clone().multiplyScalar(-0.1)).add(new THREE.Vector3(0, 0.07, 0));
    attach(bones.spine_03, card, cp, basisQ);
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
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.008), new THREE.MeshBasicMaterial({ map: btex }));
    const cp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(0.175)).add(right.clone().multiplyScalar(-0.11)).add(new THREE.Vector3(0, 0.05, 0));
    attach(bones.spine_03, card, cp, basisQ);
  }
  if (has('pockets') && C.spine_03) {
    const pHex = new THREE.Color(skin.palette.torso).multiplyScalar(0.88).getHex();
    for (const sgn of [-1, 1]) {
      const pk = outlinedProp(new THREE.BoxGeometry(0.095, 0.105, 0.014), pHex, 0.012);
      const pp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(0.17)).add(right.clone().multiplyScalar(sgn * 0.105)).add(new THREE.Vector3(0, -0.03, 0));
      attach(bones.spine_03, pk, pp, basisQ);
    }
  }
  if (has('epaulettes')) {
    const eHex = new THREE.Color(skin.palette.torso).multiplyScalar(0.82).getHex();
    for (const bn of ['clavicle_l', 'clavicle_r']) {
      if (!C[bn] || !bones[bn]) continue;
      const ep = outlinedProp(new THREE.BoxGeometry(0.12, 0.02, 0.08), eHex, 0.012);
      attach(bones[bn], ep, C[bn].c.clone().add(new THREE.Vector3(0, 0.045, 0)), basisQ);
    }
  }
  if (has('pouches') && C.pelvis) {
    const belt = outlinedProp(new THREE.CylinderGeometry(0.205, 0.215, 0.045, 14, 1, true), 0x14141a, 0.01);
    belt.scale.z = 0.78;
    attach(bones.pelvis, belt, C.pelvis.c.clone().add(new THREE.Vector3(0, 0.09, 0)), basisQ);
    for (const sgn of [-1, 1]) {
      const po = outlinedProp(new THREE.BoxGeometry(0.07, 0.11, 0.05), 0x232c3d, 0.012);
      const pp = C.pelvis.c.clone().add(right.clone().multiplyScalar(sgn * 0.2)).add(fwd.clone().multiplyScalar(0.03)).add(new THREE.Vector3(0, 0.02, 0));
      attach(bones.pelvis, po, pp, basisQ);
    }
  }
  if (has('lapels') && C.spine_03) {
    const lHex = new THREE.Color(skin.palette.torso).multiplyScalar(0.9).getHex();
    for (const sgn of [-1, 1]) {
      const lap = outlinedProp(new THREE.BoxGeometry(0.055, 0.24, 0.012), lHex, 0.012);
      lap.rotation.z = sgn * 0.42;
      const lp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(0.185)).add(right.clone().multiplyScalar(sgn * 0.085)).add(new THREE.Vector3(0, 0.02, 0));
      attach(bones.spine_03, lap, lp, basisQ);
    }
  }
  if (has('shirtV') && C.spine_03) {
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.085, 0.11, 0, 0.085, 0.11, 0, 0, -0.13, 0], 3));
    tri.setIndex([0, 1, 2]);
    tri.computeVertexNormals();
    const v = new THREE.Mesh(tri, new THREE.MeshBasicMaterial({ color: 0xfff8e6, side: THREE.DoubleSide }));
    const vp = C.spine_03.c.clone().add(fwd.clone().multiplyScalar(0.18)).add(new THREE.Vector3(0, 0.09, 0));
    attach(bones.spine_03, v, vp, basisQ);
  }

  for (const m of meshes) addOutline(m, (m.geometry.boundingSphere?.radius ?? 1) * 0.014);

  // Canonical proportions (head/arm scale from the character's 2D
  // art). UAL clips carry scale tracks, so the mixer overwrites bone
  // scale every frame — applyProportions() must run AFTER each
  // mixer.update(). Face/props are bone children and grow with it.
  const applyProportions = () => {
    // Wider than tall: canonical heads are broad (width ~0.85 of
    // shoulder width) — uniform scale reads narrow on the UAL rig.
    if (bones.Head) bones.Head.scale.set(skin.headScale * 1.3, skin.headScale, skin.headScale * 1.08);
    for (const bn of ['upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r']) {
      if (bones[bn]) bones[bn].scale.setScalar(skin.armScale);
    }
  };
  // Merge every garment/prop mesh sharing a bone into one vertex-
  // colored mesh + one ink hull (draw-call cut per character).
  // Textured meshes (face, ID badge), sprites and lights stay as-is.
  // Runs at bind scale (before applyProportions) so the merged
  // geometry inherits bone scaling exactly like the original parts.
  const mergeBoneMeshes = () => {
    root.updateMatrixWorld(true);
    for (const bn in bones) {
      const bone = bones[bn];
      const fills: THREE.Mesh[] = [];
      const outlines: THREE.Mesh[] = [];
      // Collect only meshes whose nearest bone ancestor is THIS bone
      // (descendant bones merge their own parts separately).
      const stack: THREE.Object3D[] = [bone];
      while (stack.length) {
        const o = stack.pop()!;
        for (const child of o.children) {
          if ((child as THREE.Bone).isBone) continue;
          const m = child as THREE.Mesh;
          if (m.isMesh) {
            const mat = m.material as THREE.MeshToonMaterial;
            if (mat.isMeshToonMaterial && !mat.map) fills.push(m);
            else if ((mat as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial && mat.side === THREE.BackSide) outlines.push(m);
          }
          stack.push(child);
        }
      }
      if (fills.length < 2) continue;
      const geos: THREE.BufferGeometry[] = [];
      for (const m of fills) {
        const g = m.geometry.clone();
        m.updateWorldMatrix(true, false);
        g.applyMatrix4(m.matrixWorld);
        const col = (m.material as THREE.MeshToonMaterial).color;
        const n = g.attributes.position.count;
        const carr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          carr[i * 3] = col.r;
          carr[i * 3 + 1] = col.g;
          carr[i * 3 + 2] = col.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(carr, 3));
        geos.push(g.index ? g.toNonIndexed() : g);
      }
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const fillMesh = new THREE.Mesh(merged, toonMat({ vertexColors: true }));
      fillMesh.frustumCulled = false;
      attach(bone, fillMesh, new THREE.Vector3(0, 0, 0), new THREE.Quaternion());
      addOutline(fillMesh, 0.0075);
      for (const m of [...fills, ...outlines]) m.parent?.remove(m);
    }
  };
  mergeBoneMeshes();
  applyProportions();

  // Blob contact shadow (cheap, chuẩn-flat).
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 24),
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
