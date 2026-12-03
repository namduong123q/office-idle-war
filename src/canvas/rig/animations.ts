// Animation clips for the skeletal rig runtime.
//
// Clips are pose-delta keyframes over the shared humanoid bone set, sampled
// with easing and composed in layers:
//   base      idle <-> walk (walk uses a two-bone IK gait so feet plant and
//             step leg-by-leg instead of sliding)
//   action    attack / skill / stun / death replace the base
//   additive  hit reaction decays on top of anything alive
//
// Rotation convention: canvas angles, positive = clockwise. `fwd` is the
// rig's forwardSign (-1 artwork faces left, +1 faces right). Clip keyframes
// author "positive = toward the facing direction": for bones resting
// pointing UP (root/pelvis/torso/head) that is +fwd*deg, but for bones
// resting pointing DOWN (arms/legs) rotating toward facing is -fwd*deg
// (a down vector rotated by -90deg points toward +x). sampleKeys applies
// the per-bone sign so authored values stay intuitive. Legs use IK foot
// targets so the same gait works for both facings.

import { PoseMap, RigClipName, RigDef, RigDrawState, zeroPose } from './types';
import {
  ClipKeys, D, Key, applyKeys, clamp01, lerp, wrapAngle,
} from './poseUtil';
import { sampleFrontPose } from './frontAnimations';
import { idleFace } from './expressions';

function sampleClip(keys: ClipKeys, phase: number, fwd: number): PoseMap {
  const map: PoseMap = new Map();
  applyKeys(map, keys, phase, fwd);
  return map;
}



const R = (t: number, rot: number, ease?: Key['ease']): Key => ({ t, rot, fwdRot: true, ease });

// --- One-shot clips -------------------------------------------------------
// Attack timing follows the studio rhythm: anticipation (slow) -> contact
// (fast, ease-out) -> recovery. `hitFrame` is where damage should land.

export const CLIP_HIT_FRAME: Partial<Record<RigClipName, number>> = {
  attackMelee: 0.55,
  attackRanged: 0.52,
  attackMagic: 0.58,
  skill: 0.62,
};

const ATTACK_MELEE: ClipKeys = {
  pelvis: [
    { t: 0 }, { t: 0.34, tx: -7, fwdTx: true, ty: 3, ease: 'inout' },
    { t: 0.55, tx: 11, fwdTx: true, ty: 1, ease: 'out' },
    { t: 0.72, tx: 9, fwdTx: true, ease: 'inout' }, { t: 1 },
  ],
  torso: [R(0, 0), R(0.34, -13, 'inout'), R(0.55, 17, 'out'), R(0.72, 12, 'inout'), R(1, 0)],
  head: [R(0, 0), R(0.34, -6), R(0.55, 8, 'out'), R(1, 0)],
  upperArmNear: [R(0, 0), R(0.34, -118, 'inout'), R(0.55, 48, 'out'), R(0.72, 34, 'inout'), R(1, 0)],
  forearmNear: [R(0, 0), R(0.34, -38, 'inout'), R(0.55, 20, 'out'), R(0.72, 10), R(1, 0)],
  upperArmFar: [R(0, 0), R(0.34, 6), R(0.55, -8, 'out'), R(1, 0)],
  forearmFar: [R(0, 0), R(0.34, 4), R(0.55, -4, 'out'), R(1, 0)],
  thighNear: [R(0, 0), R(0.34, -8), R(0.55, 16, 'out'), R(1, 0)],
  shinNear: [R(0, 0), R(0.34, 10), R(0.55, -6, 'out'), R(1, 0)],
  thighFar: [R(0, 0), R(0.34, 10), R(0.55, -14, 'out'), R(1, 0)],
  shinFar: [R(0, 0), R(0.34, -8), R(0.55, 12, 'out'), R(1, 0)],
};

const ATTACK_RANGED: ClipKeys = {
  pelvis: [
    { t: 0 }, { t: 0.36, tx: -5, fwdTx: true, ty: 2, ease: 'inout' },
    { t: 0.52, tx: 8, fwdTx: true, ease: 'out' }, { t: 1 },
  ],
  torso: [R(0, 0), R(0.36, -11), R(0.52, 13, 'out'), R(1, 0)],
  head: [R(0, 0), R(0.36, -4), R(0.52, 6, 'out'), R(1, 0)],
  upperArmNear: [R(0, 0), R(0.36, -96, 'inout'), R(0.52, 78, 'out'), R(0.7, 58), R(1, 0)],
  forearmNear: [R(0, 0), R(0.36, -64, 'inout'), R(0.52, 22, 'out'), R(0.7, 8), R(1, 0)],
  upperArmFar: [R(0, 0), R(0.36, -88, 'inout'), R(0.52, 72, 'out'), R(0.7, 50), R(1, 0)],
  forearmFar: [R(0, 0), R(0.36, -58, 'inout'), R(0.52, 20, 'out'), R(0.7, 6), R(1, 0)],
  thighNear: [R(0, 0), R(0.52, 10, 'out'), R(1, 0)],
  thighFar: [R(0, 0), R(0.52, -10, 'out'), R(1, 0)],
};

const ATTACK_MAGIC: ClipKeys = {
  pelvis: [
    { t: 0 }, { t: 0.4, ty: 4, ease: 'inout' }, { t: 0.58, tx: 6, fwdTx: true, ty: 0, ease: 'out' },
    { t: 1 },
  ],
  torso: [R(0, 0), R(0.4, -8), R(0.58, 10, 'out'), R(1, 0)],
  head: [R(0, 0), R(0.4, -7), R(0.58, 5, 'out'), R(1, 0)],
  upperArmNear: [R(0, 0), R(0.4, 128, 'inout'), R(0.58, 82, 'out'), R(0.78, 60), R(1, 0)],
  forearmNear: [R(0, 0), R(0.4, -30), R(0.58, 10, 'out'), R(1, 0)],
  upperArmFar: [R(0, 0), R(0.4, 112, 'inout'), R(0.58, 72, 'out'), R(1, 0)],
  forearmFar: [R(0, 0), R(0.4, -24), R(0.58, 8, 'out'), R(1, 0)],
  thighNear: [R(0, 0), R(0.4, -6), R(0.58, 8, 'out'), R(1, 0)],
  shinNear: [R(0, 0), R(0.4, 9), R(0.58, -4, 'out'), R(1, 0)],
};

const SKILL: ClipKeys = {
  root: [
    { t: 0 }, { t: 0.3, ty: 5, ease: 'inout' }, { t: 0.5, ty: -7, ease: 'out' },
    { t: 0.62, ty: 2, ease: 'in' }, { t: 0.8, ty: 0 }, { t: 1 },
  ],
  pelvis: [
    { t: 0 }, { t: 0.3, tx: -8, fwdTx: true, ty: 6, ease: 'inout' },
    { t: 0.62, tx: 14, fwdTx: true, ty: 2, ease: 'out' }, { t: 1 },
  ],
  torso: [R(0, 0), R(0.3, -16, 'inout'), R(0.5, -20), R(0.62, 22, 'out'), R(0.8, 10), R(1, 0)],
  head: [R(0, 0), R(0.3, -9), R(0.62, 10, 'out'), R(1, 0)],
  upperArmNear: [R(0, 0), R(0.3, -138, 'inout'), R(0.5, -152), R(0.62, 74, 'out'), R(0.8, 40), R(1, 0)],
  forearmNear: [R(0, 0), R(0.3, -46), R(0.62, 38, 'out'), R(1, 0)],
  upperArmFar: [R(0, 0), R(0.3, 126, 'inout'), R(0.62, 88, 'out'), R(1, 0)],
  forearmFar: [R(0, 0), R(0.3, -28), R(0.62, 24, 'out'), R(1, 0)],
  thighNear: [R(0, 0), R(0.3, -12), R(0.62, 20, 'out'), R(1, 0)],
  shinNear: [R(0, 0), R(0.3, 16), R(0.62, -8, 'out'), R(1, 0)],
  thighFar: [R(0, 0), R(0.3, 12), R(0.62, -18, 'out'), R(1, 0)],
  shinFar: [R(0, 0), R(0.3, -12), R(0.62, 14, 'out'), R(1, 0)],
};

const DEATH: ClipKeys = {
  root: [
    { t: 0 }, { t: 0.22, rot: -14, fwdRot: true, ease: 'inout' },
    { t: 0.62, rot: -82, fwdRot: true, ease: 'in' },
    { t: 0.78, rot: -86, fwdRot: true, sy: 0.94, ease: 'out' },
    { t: 1, rot: -84, fwdRot: true, sy: 0.97 },
  ],
  pelvis: [{ t: 0 }, { t: 0.22, tx: -6, fwdTx: true }, { t: 0.62, tx: -10, fwdTx: true }, { t: 1, tx: -10, fwdTx: true }],
  torso: [R(0, 0), R(0.22, -18, 'inout'), R(0.62, -10, 'in'), R(1, -8)],
  head: [R(0, 0), R(0.22, -22), R(0.62, 14, 'in'), R(1, 18)],
  upperArmNear: [R(0, 0), R(0.22, -70, 'inout'), R(0.62, -96, 'in'), R(1, -88)],
  forearmNear: [R(0, 0), R(0.22, -30), R(0.62, 18, 'in'), R(1, 22)],
  upperArmFar: [R(0, 0), R(0.22, 54), R(0.62, 88, 'in'), R(1, 80)],
  forearmFar: [R(0, 0), R(0.22, 20), R(0.62, -16, 'in'), R(1, -12)],
  thighNear: [R(0, 0), R(0.22, 6), R(0.62, 10, 'in'), R(1, 8)],
  shinNear: [R(0, 0), R(0.22, -8), R(0.62, -14, 'in'), R(1, -12)],
  thighFar: [R(0, 0), R(0.22, -5), R(0.62, -8, 'in'), R(1, -6)],
  shinFar: [R(0, 0), R(0.22, 7), R(0.62, 10, 'in'), R(1, 8)],
};

const CELEBRATE: ClipKeys = {
  root: [
    { t: 0 }, { t: 0.3, ty: -12, ease: 'out' }, { t: 0.55, ty: 2, sy: 0.94, ease: 'in' },
    { t: 0.75, ty: -8, ease: 'out' }, { t: 1 },
  ],
  torso: [R(0, 0), R(0.3, -5), R(0.55, 4), R(1, 0)],
  head: [R(0, 0), R(0.3, -8), R(1, 0)],
  upperArmNear: [R(0, 0), R(0.3, 150, 'out'), R(0.55, 120), R(0.75, 146, 'out'), R(1, 0)],
  upperArmFar: [R(0, 0), R(0.3, 138, 'out'), R(0.55, 108), R(0.75, 134, 'out'), R(1, 0)],
  forearmNear: [R(0, 0), R(0.3, -18), R(1, 0)],
  forearmFar: [R(0, 0), R(0.3, -14), R(1, 0)],
};

// --- Two-bone IK gait ------------------------------------------------------

interface Vec { x: number; y: number }
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Vec) => Math.hypot(v.x, v.y);
const ang = (v: Vec) => Math.atan2(v.y, v.x);

/** Solve thigh/shin rotation deltas so the foot reaches `target`. */
export function solveLegIK(
  hip: Vec, knee: Vec, ankle: Vec, target: Vec, bendSign: number
): { thighRot: number; shinRot: number } {
  const l1 = len(sub(knee, hip));
  const l2 = len(sub(ankle, knee));
  const toT = sub(target, hip);
  const dist = Math.min(len(toT), (l1 + l2) * 0.999);
  const cosKnee = (l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2);
  const kneeInterior = Math.acos(Math.max(-1, Math.min(1, cosKnee)));
  const cosHip = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const hipOffset = Math.acos(Math.max(-1, Math.min(1, cosHip)));
  const targetAng = ang(toT);
  const thighAng = targetAng - bendSign * hipOffset;
  const kneePos: Vec = { x: hip.x + Math.cos(thighAng) * l1, y: hip.y + Math.sin(thighAng) * l1 };
  const shinAng = ang(sub(target, kneePos));
  const restThigh = ang(sub(knee, hip));
  const restShin = ang(sub(ankle, knee));
  return {
    thighRot: thighAng - restThigh,
    shinRot: shinAng - restShin - (thighAng - restThigh),
  };
}

function bonePos(rig: RigDef, name: string): Vec {
  const b = rig.bones.find((x) => x.name === name);
  return b ? { x: b.x, y: b.y } : { x: 0, y: 0 };
}

function gaitPose(rig: RigDef, phase: number, weight: number): PoseMap {
  const map: PoseMap = new Map();
  if (weight <= 0.001) return map;
  const fwd = rig.forwardSign;
  const swing = rig.legSwing ?? 1;
  const legs: Array<{ hip: string; knee: string; ankle: string; thigh: string; shin: string; ph: number }> = [
    { hip: 'thighNear', knee: 'shinNear', ankle: 'footNear', thigh: 'thighNear', shin: 'shinNear', ph: phase },
    { hip: 'thighFar', knee: 'shinFar', ankle: 'footFar', thigh: 'thighFar', shin: 'shinFar', ph: phase + Math.PI },
  ];
  for (const leg of legs) {
    const hip = bonePos(rig, leg.hip);
    const knee = bonePos(rig, leg.knee);
    const ankle = bonePos(rig, leg.ankle);
    const legLen = len(sub(ankle, hip));
    const stride = legLen * 0.34 * swing;
    const lift = legLen * 0.16 * swing;
    // Foot path: stance foot sweeps backward on the ground, swing foot lifts.
    const fx = Math.cos(leg.ph) * stride;
    const fy = -Math.max(0, Math.sin(leg.ph)) * lift;
    const target: Vec = { x: ankle.x + fwd * fx, y: ankle.y + fy };
    const bend = fwd > 0 ? 1 : -1; // knees bend backward relative to facing
    const ik = solveLegIK(hip, knee, ankle, target, bend);
    const tp = zeroPose(); tp.rot = ik.thighRot * weight;
    const sp = zeroPose(); sp.rot = ik.shinRot * weight;
    map.set(leg.thigh, tp);
    map.set(leg.shin, sp);
  }
  const bob = Math.abs(Math.sin(phase)) * -2.2 * weight;
  const pelvis = zeroPose();
  pelvis.ty = bob + 1.2 * weight;
  pelvis.rot = Math.sin(phase) * 2.4 * D * fwd * weight;
  map.set('pelvis', pelvis);
  const torso = zeroPose();
  torso.rot = (Math.sin(phase) * -2.0 + 3.2) * D * fwd * weight;
  map.set('torso', torso);
  const head = zeroPose();
  head.rot = Math.sin(phase * 2) * 1.6 * D * fwd * weight;
  head.ty = bob * 0.4;
  map.set('head', head);
  // Arms counter-swing against the same-side leg: the near foot is forward
  // when cos(phase) > 0, so the near arm rotates backward (+fwd for a
  // down-pointing arm) and its elbow flexes a little more.
  const armSwing = 16 * D * weight;
  const uaN = zeroPose(); uaN.rot = Math.cos(phase) * armSwing * fwd;
  const faN = zeroPose(); faN.rot = (-6 - Math.max(0, Math.cos(phase)) * 10) * D * fwd * weight;
  const uaF = zeroPose(); uaF.rot = -Math.cos(phase) * armSwing * fwd;
  const faF = zeroPose(); faF.rot = (-6 - Math.max(0, -Math.cos(phase)) * 10) * D * fwd * weight;
  map.set('upperArmNear', uaN);
  map.set('forearmNear', faN);
  map.set('upperArmFar', uaF);
  map.set('forearmFar', faF);
  return map;
}

function idlePose(rig: RigDef, time: number, seed: number): PoseMap {
  const fwd = rig.forwardSign;
  const map: PoseMap = new Map();
  const breath = Math.sin(time * (Math.PI * 2 / 2.6) + seed);
  const face = idleFace(time, seed);
  const torso = zeroPose();
  torso.sy = 1 + breath * 0.014;
  torso.rot = breath * 0.8 * D * fwd;
  map.set('torso', torso);
  const head = zeroPose();
  // Look around: gaze shifts turn the head; yawns tip it back.
  head.rot = (Math.sin(time * 0.55 + seed * 1.7) * 3.2 + breath * 0.7 + face.gaze * 5 - face.yawnK * 5) * D * fwd;
  head.ty = breath * -0.8 - face.yawnK * 1.5;
  head.tx = face.gaze * 1.6 * fwd;
  map.set('head', head);
  const sway = Math.sin(time * (Math.PI * 2 / 2.6) + seed + 0.6) * 2.6 * D * fwd;
  const uaN = zeroPose(); uaN.rot = sway;
  const uaF = zeroPose(); uaF.rot = -sway * 0.8;
  const faN = zeroPose(); faN.rot = sway * 0.5;
  map.set('upperArmNear', uaN);
  map.set('upperArmFar', uaF);
  map.set('forearmNear', faN);
  const pelvis = zeroPose();
  pelvis.ty = breath * 0.7;
  map.set('pelvis', pelvis);
  return map;
}

function stunPose(rig: RigDef, time: number, seed: number): PoseMap {
  const fwd = rig.forwardSign;
  const map: PoseMap = new Map();
  const wobble = Math.sin(time * 5.2 + seed) * 3.4 * D * fwd;
  const torso = zeroPose(); torso.rot = 11 * D * fwd + wobble * 0.4; torso.ty = 3;
  const head = zeroPose(); head.rot = 17 * D * fwd + wobble; head.ty = 3;
  const pelvis = zeroPose(); pelvis.ty = 7;
  const uaN = zeroPose(); uaN.rot = -14 * D * fwd + wobble * 0.6;
  const uaF = zeroPose(); uaF.rot = 10 * D * fwd - wobble * 0.5;
  const thN = zeroPose(); thN.rot = -7 * D * fwd;
  const shN = zeroPose(); shN.rot = 11 * D * fwd;
  const thF = zeroPose(); thF.rot = 6 * D * fwd;
  const shF = zeroPose(); shF.rot = -9 * D * fwd;
  map.set('torso', torso); map.set('head', head); map.set('pelvis', pelvis);
  map.set('upperArmNear', uaN); map.set('upperArmFar', uaF);
  map.set('thighNear', thN); map.set('shinNear', shN);
  map.set('thighFar', thF); map.set('shinFar', shF);
  return map;
}

function hitPose(rig: RigDef, phase: number): PoseMap {
  const fwd = rig.forwardSign;
  const map: PoseMap = new Map();
  const s = Math.sin(clamp01(phase) * Math.PI);
  const torso = zeroPose(); torso.rot = -13 * D * fwd * s;
  const head = zeroPose(); head.rot = -19 * D * fwd * s; head.tx = -5 * fwd * s;
  const pelvis = zeroPose(); pelvis.tx = -7 * fwd * s; pelvis.ty = 2 * s;
  const uaN = zeroPose(); uaN.rot = 24 * D * fwd * s; // arms fling backward
  const uaF = zeroPose(); uaF.rot = 18 * D * fwd * s;
  const faN = zeroPose(); faN.rot = -12 * D * fwd * s;
  map.set('torso', torso); map.set('head', head); map.set('pelvis', pelvis);
  map.set('upperArmNear', uaN); map.set('upperArmFar', uaF); map.set('forearmNear', faN);
  return map;
}

function mergePose(base: PoseMap, add: PoseMap, weight = 1): PoseMap {
  const out: PoseMap = new Map();
  for (const [k, v] of base) out.set(k, { ...v });
  for (const [k, v] of add) {
    const cur = out.get(k) ?? zeroPose();
    cur.rot += v.rot * weight;
    cur.tx += v.tx * weight;
    cur.ty += v.ty * weight;
    cur.sx *= lerp(1, v.sx, weight);
    cur.sy *= lerp(1, v.sy, weight);
    out.set(k, cur);
  }
  return out;
}

function blendPose(a: PoseMap, b: PoseMap, t: number): PoseMap {
  const out: PoseMap = new Map();
  const keys = new Set([...a.keys(), ...b.keys()]);
  for (const k of keys) {
    const pa = a.get(k) ?? zeroPose();
    const pb = b.get(k) ?? zeroPose();
    out.set(k, {
      rot: lerp(pa.rot, pb.rot, t),
      tx: lerp(pa.tx, pb.tx, t),
      ty: lerp(pa.ty, pb.ty, t),
      sx: lerp(pa.sx, pb.sx, t),
      sy: lerp(pa.sy, pb.sy, t),
    });
  }
  return out;
}

/** Swap near/far arm poses so a prop-holding near hand stays low: the far
 *  arm takes the full cast motion, the near arm only lifts slightly. */
function swapArms(pose: PoseMap, fwd: number): void {
  for (const [a, b] of [['upperArmNear', 'upperArmFar'], ['forearmNear', 'forearmFar']] as const) {
    const pa = pose.get(a);
    const pb = pose.get(b);
    if (pa && pb) {
      pose.set(a, pb);
      pose.set(b, pa);
    }
  }
  const ua = pose.get('upperArmNear');
  if (ua) ua.rot = -fwd * 12 * D;
  const fa = pose.get('forearmNear');
  if (fa) fa.rot = -fwd * 5 * D;
}

/** Sample the full pose for a draw state. */
export function samplePose(rig: RigDef, state: RigDrawState): PoseMap {
  if (rig.view === 'front' || rig.view === 'back') return sampleFrontPose(rig, state);
  const fwd = rig.forwardSign;
  const time = state.time ?? 0;
  const seed = state.seed ?? 0;
  const phase = clamp01(state.phase ?? 0);
  let pose: PoseMap;
  switch (state.clip) {
    case 'attackMelee':
      pose = sampleClip(ATTACK_MELEE, phase, fwd);
      break;
    case 'attackRanged':
      pose = sampleClip(ATTACK_RANGED, phase, fwd);
      break;
    case 'attackMagic':
      pose = sampleClip(ATTACK_MAGIC, phase, fwd);
      if (rig.castArm === 'far') swapArms(pose, fwd);
      break;
    case 'skill':
      pose = sampleClip(SKILL, phase, fwd);
      if (rig.castArm === 'far') swapArms(pose, fwd);
      break;
    case 'death': {
      pose = sampleClip(DEATH, phase, fwd);
      // Fall away from the blow: hitDir is the direction the hit travelled.
      // Pushed backward (hit from the front) keeps the classic back-fall;
      // pushed forward (hit from behind) face-plants; pushed sideways
      // crumples in place instead of rotating through the floor plane.
      if (state.hitDir !== undefined && state.heading !== undefined) {
        const relPush = wrapAngle(state.hitDir - state.heading);
        const backAmt = -Math.cos(relPush); // 1 = pushed backward, -1 = forward
        const sideAmt = Math.abs(Math.sin(relPush));
        const root = pose.get('root') ?? zeroPose();
        root.rot *= backAmt;
        root.sy *= 1 - sideAmt * 0.42 * phase;
        root.sx *= 1 + sideAmt * 0.1 * phase;
        root.ty += sideAmt * rig.characterHeight * 0.05 * phase;
        pose.set('root', root);
        const pelvis = pose.get('pelvis') ?? zeroPose();
        pelvis.tx *= backAmt;
        pose.set('pelvis', pelvis);
      }
      break;
    }
    case 'celebrate':
      pose = sampleClip(CELEBRATE, phase, fwd);
      break;
    case 'stun':
      pose = stunPose(rig, time, seed);
      break;
    case 'hit':
      pose = mergePose(idlePose(rig, time, seed), hitPose(rig, phase));
      break;
    case 'walk': {
      const weight = clamp01((state.speed ?? 40) / 46);
      pose = blendPose(idlePose(rig, time, seed), gaitPose(rig, state.walkPhase ?? 0, 1), weight);
      break;
    }
    case 'idle':
    default: {
      const weight = clamp01((state.speed ?? 0) / 46);
      pose = weight > 0.02
        ? blendPose(idlePose(rig, time, seed), gaitPose(rig, state.walkPhase ?? 0, 1), weight)
        : idlePose(rig, time, seed);
      break;
    }
  }
  if (state.hitPhase !== undefined && state.clip !== 'death' && state.clip !== 'hit') {
    pose = mergePose(pose, hitPose(rig, state.hitPhase));
  }
  if (state.squash) {
    const root = pose.get('root') ?? zeroPose();
    root.sy *= 1 + state.squash * 0.14;
    root.sx *= 1 / (1 + state.squash * 0.14);
    pose.set('root', root);
  }
  if (state.lean) {
    const root = pose.get('root') ?? zeroPose();
    root.rot += state.lean;
    pose.set('root', root);
  }
  return pose;
}

/** Clip durations in seconds, for callers mapping sim windows to phase. */
export const CLIP_DURATION: Record<RigClipName, number> = {
  idle: 2.6,
  walk: 0.66,
  attackMelee: 0.34,
  attackRanged: 0.36,
  attackMagic: 0.42,
  skill: 0.68,
  hit: 0.2,
  stun: 1,
  death: 0.6,
  celebrate: 0.9,
};
