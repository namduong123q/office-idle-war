// Front/back-view clips for the 360 direction sets.
//
// The front and back rigs share one bone layout (shoulderR/L, elbowR/L,
// wristR/L, hipR/L, kneeR/L, ankleR/L). Screen-plane rotations mirror
// between the two views via viewSign (+1 front, -1 back): raising the
// character's right arm is counterclockwise from the front and clockwise
// from behind. Attacks read "toward the viewer" through a scale pulse
// plus a torso dip, since a 2D front rig cannot extend limbs out of the
// screen plane. Death falls along the blow: pushed toward the viewer
// crumples forward, pushed away shrinks back, pushed sideways tips over.

import { PoseMap, RigDef, RigDrawState, zeroPose } from './types';
import {
  ClipKeys, D, Key, addPoseInto, applyKeys, blendPoseInto, clamp01, easeOut, lerp, wrapAngle,
} from './poseUtil';
import { idleFace } from './expressions';

const K = (t: number, rot: number, ease?: Key['ease']): Key => ({ t, rot, ease });

// Attack arm is the character's right in all current front sets (baton,
// phone, clipboard live there; the wizard's laptop sits in the left hand,
// so his right hand casts). Rotations below are authored for the FRONT
// view; applyFront mirrors the arm/torso-roll signs for the back view.
const ATTACK_MELEE: ClipKeys = {
  root: [
    { t: 0 }, { t: 0.34, ty: 4, sy: 0.97, ease: 'inout' },
    { t: 0.55, ty: 1, sx: 1.07, sy: 1.05, ease: 'out' },
    { t: 0.72, sx: 1.03, sy: 1.02, ease: 'inout' }, { t: 1 },
  ],
  torso: [K(0, 0), K(0.34, -5, 'inout'), K(0.55, 6, 'out'), K(1, 0)],
  head: [K(0, 0), K(0.34, -3), K(0.55, 4, 'out'), K(1, 0)],
  shoulderR: [K(0, 0), K(0.34, -118, 'inout'), K(0.55, 34, 'out'), K(0.72, 22, 'inout'), K(1, 0)],
  elbowR: [K(0, 0), K(0.34, -34, 'inout'), K(0.55, 12, 'out'), K(1, 0)],
  shoulderL: [K(0, 0), K(0.34, 6), K(0.55, -7, 'out'), K(1, 0)],
  elbowL: [K(0, 0), K(0.55, 5, 'out'), K(1, 0)],
  hipR: [K(0, 0), K(0.55, -4, 'out'), K(1, 0)],
  hipL: [K(0, 0), K(0.55, 4, 'out'), K(1, 0)],
};

const ATTACK_RANGED: ClipKeys = {
  root: [
    { t: 0 }, { t: 0.36, ty: 3, sy: 0.98, ease: 'inout' },
    { t: 0.52, sx: 1.09, sy: 1.06, ease: 'out' }, { t: 1 },
  ],
  torso: [K(0, 0), K(0.36, -4), K(0.52, 5, 'out'), K(1, 0)],
  head: [K(0, 0), K(0.36, -2), K(0.52, 3, 'out'), K(1, 0)],
  shoulderR: [K(0, 0), K(0.36, -96, 'inout'), K(0.52, 26, 'out'), K(0.7, 14), K(1, 0)],
  elbowR: [K(0, 0), K(0.36, -58, 'inout'), K(0.52, 10, 'out'), K(1, 0)],
  shoulderL: [K(0, 0), K(0.36, -70, 'inout'), K(0.52, 18, 'out'), K(1, 0)],
  elbowL: [K(0, 0), K(0.36, -40, 'inout'), K(0.52, 8, 'out'), K(1, 0)],
};

const ATTACK_MAGIC: ClipKeys = {
  root: [
    { t: 0 }, { t: 0.4, ty: 3, sy: 0.98, ease: 'inout' },
    { t: 0.58, ty: -2, sx: 1.08, sy: 1.06, ease: 'out' }, { t: 1 },
  ],
  torso: [K(0, 0), K(0.4, -2), K(0.58, 2, 'out'), K(1, 0)],
  head: [K(0, 0), K(0.4, -4), K(0.58, 3, 'out'), K(1, 0)],
  shoulderR: [K(0, 0), K(0.4, -128, 'inout'), K(0.58, -96, 'out'), K(0.78, -70), K(1, 0)],
  elbowR: [K(0, 0), K(0.4, -24), K(0.58, -8, 'out'), K(1, 0)],
  shoulderL: [K(0, 0), K(0.4, 116, 'inout'), K(0.58, 88, 'out'), K(1, 0)],
  elbowL: [K(0, 0), K(0.4, 22), K(0.58, 8, 'out'), K(1, 0)],
};

const SKILL: ClipKeys = {
  root: [
    { t: 0 }, { t: 0.3, ty: 5, sy: 0.95, ease: 'inout' },
    { t: 0.5, ty: -8, sx: 1.1, sy: 1.08, ease: 'out' },
    { t: 0.62, ty: 3, sx: 1.14, sy: 0.92, ease: 'in' },
    { t: 0.8, ty: 0, ease: 'out' }, { t: 1 },
  ],
  torso: [K(0, 0), K(0.3, -4), K(0.5, -3), K(0.62, 5, 'out'), K(1, 0)],
  head: [K(0, 0), K(0.3, -5), K(0.62, 6, 'out'), K(1, 0)],
  shoulderR: [K(0, 0), K(0.3, -148, 'inout'), K(0.5, -158), K(0.62, 30, 'out'), K(0.8, 12), K(1, 0)],
  elbowR: [K(0, 0), K(0.3, -38), K(0.62, 16, 'out'), K(1, 0)],
  shoulderL: [K(0, 0), K(0.3, 138, 'inout'), K(0.5, 148), K(0.62, -26, 'out'), K(1, 0)],
  elbowL: [K(0, 0), K(0.3, 32), K(0.62, -12, 'out'), K(1, 0)],
  hipR: [K(0, 0), K(0.62, -6, 'out'), K(1, 0)],
  hipL: [K(0, 0), K(0.62, 6, 'out'), K(1, 0)],
};

const CELEBRATE: ClipKeys = {
  root: [
    { t: 0 }, { t: 0.3, ty: -13, ease: 'out' }, { t: 0.55, ty: 2, sy: 0.93, ease: 'in' },
    { t: 0.75, ty: -9, ease: 'out' }, { t: 1 },
  ],
  head: [K(0, 0), K(0.3, -4), K(1, 0)],
  shoulderR: [K(0, 0), K(0.3, -152, 'out'), K(0.55, -124), K(0.75, -148, 'out'), K(1, 0)],
  shoulderL: [K(0, 0), K(0.3, 152, 'out'), K(0.55, 124), K(0.75, 148, 'out'), K(1, 0)],
  elbowR: [K(0, 0), K(0.3, -14), K(1, 0)],
  elbowL: [K(0, 0), K(0.3, 14), K(1, 0)],
};

function legLength(rig: RigDef): number {
  const hip = rig.bones.find((b) => b.name === 'hipR');
  const ankle = rig.bones.find((b) => b.name === 'ankleR');
  if (!hip || !ankle) return rig.characterHeight * 0.42;
  return Math.hypot(ankle.x - hip.x, ankle.y - hip.y);
}

/**
 * Front/back gait: legs alternate with a lift (hip/knee rise + knee fold)
 * while the planted leg stays down; pelvis rolls toward the stance leg
 * and bobs twice per cycle. Phase is distance-driven by the caller, so
 * steps stay planted when the heading changes mid-stride.
 */
function frontGaitPose(rig: RigDef, phase: number, weight: number): PoseMap {
  const viewSign = rig.view === 'back' ? -1 : 1;
  const legLen = legLength(rig) * (rig.legSwing ?? 1);
  const map: PoseMap = new Map();
  const legPose = (off: number, sideSign: number) => {
    const p = ((phase + off) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const swing = p < Math.PI;
    const lift = swing ? Math.sin(p) : 0;
    const sweep = Math.cos(p); // +1 leg forward at swing start
    const hip = zeroPose();
    hip.ty = -lift * legLen * 0.09 * weight;
    hip.tx = sideSign * sweep * legLen * 0.012 * weight;
    hip.rot = sideSign * sweep * 3.2 * D * weight * viewSign;
    const knee = zeroPose();
    knee.ty = -lift * legLen * 0.045 * weight;
    knee.rot = -sideSign * lift * 13 * D * weight * viewSign;
    return { hip, knee };
  };
  const r = legPose(0, -1);
  const l = legPose(Math.PI, 1);
  map.set('hipR', r.hip); map.set('kneeR', r.knee);
  map.set('hipL', l.hip); map.set('kneeL', l.knee);
  const bob = Math.abs(Math.sin(phase));
  const pelvis = zeroPose();
  pelvis.ty = -bob * legLen * 0.035 * weight;
  pelvis.rot = Math.sin(phase) * 2.4 * D * weight * viewSign;
  pelvis.tx = Math.sin(phase) * legLen * 0.012 * weight;
  map.set('pelvis', pelvis);
  const torso = zeroPose();
  torso.rot = -Math.sin(phase) * 1.6 * D * weight * viewSign;
  torso.ty = -bob * legLen * 0.02 * weight;
  map.set('torso', torso);
  const head = zeroPose();
  head.rot = Math.sin(phase) * 1.1 * D * weight * viewSign;
  head.ty = -bob * legLen * 0.015 * weight;
  map.set('head', head);
  const swingArm = Math.sin(phase) * 8 * D * weight * viewSign;
  const shR = zeroPose(); shR.rot = -swingArm;
  const shL = zeroPose(); shL.rot = swingArm;
  const elR = zeroPose(); elR.rot = (-4 - Math.max(0, -Math.sin(phase)) * 7) * D * weight * viewSign;
  const elL = zeroPose(); elL.rot = (4 + Math.max(0, Math.sin(phase)) * 7) * D * weight * viewSign;
  map.set('shoulderR', shR); map.set('shoulderL', shL);
  map.set('elbowR', elR); map.set('elbowL', elL);
  return map;
}

function frontIdlePose(rig: RigDef, time: number, seed: number): PoseMap {
  const viewSign = rig.view === 'back' ? -1 : 1;
  const map: PoseMap = new Map();
  const breath = Math.sin(time * (Math.PI * 2 / 2.6) + seed);
  const shift = Math.sin(time * 0.45 + seed * 1.3);
  const face = idleFace(time, seed);
  const torso = zeroPose();
  torso.sy = 1 + breath * 0.013;
  torso.rot = shift * 0.9 * D * viewSign;
  map.set('torso', torso);
  const head = zeroPose();
  head.rot = (Math.sin(time * 0.5 + seed * 1.7) * 2.6 + face.gaze * 6) * D * viewSign;
  head.ty = breath * -0.8 - face.yawnK * 1.6;
  head.tx = face.gaze * 2.2;
  map.set('head', head);
  const pelvis = zeroPose();
  pelvis.tx = shift * 2.2;
  pelvis.ty = breath * 0.6;
  map.set('pelvis', pelvis);
  const sway = Math.sin(time * (Math.PI * 2 / 2.6) + seed + 0.6) * 2.2 * D * viewSign;
  const shR = zeroPose(); shR.rot = sway;
  const shL = zeroPose(); shL.rot = -sway;
  map.set('shoulderR', shR); map.set('shoulderL', shL);
  return map;
}

function frontStunPose(rig: RigDef, time: number, seed: number): PoseMap {
  const viewSign = rig.view === 'back' ? -1 : 1;
  const map: PoseMap = new Map();
  const wobble = Math.sin(time * 5.2 + seed) * 3 * D * viewSign;
  const torso = zeroPose(); torso.rot = 3.5 * D * viewSign + wobble * 0.4; torso.ty = 3;
  const head = zeroPose(); head.rot = 7 * D * viewSign + wobble; head.ty = 4;
  const pelvis = zeroPose(); pelvis.ty = 6;
  const shR = zeroPose(); shR.rot = 7 * D * viewSign + wobble * 0.5;
  const shL = zeroPose(); shL.rot = -7 * D * viewSign - wobble * 0.5;
  const knR = zeroPose(); knR.ty = -3;
  const knL = zeroPose(); knL.ty = -3;
  map.set('torso', torso); map.set('head', head); map.set('pelvis', pelvis);
  map.set('shoulderR', shR); map.set('shoulderL', shL);
  map.set('kneeR', knR); map.set('kneeL', knL);
  return map;
}

function frontHitPose(rig: RigDef, state: RigDrawState): PoseMap {
  const viewSign = rig.view === 'back' ? -1 : 1;
  const map: PoseMap = new Map();
  const p = clamp01(state.hitPhase ?? state.phase ?? 0);
  const k = Math.sin(p * Math.PI); // 0 -> 1 -> 0
  const pushX = state.hitDir !== undefined ? Math.cos(state.hitDir) : 0;
  const root = zeroPose();
  root.tx = pushX * 5 * k;
  root.ty = -2.5 * k;
  root.sy = 1 - 0.05 * k;
  root.sx = 1 + 0.03 * k;
  map.set('root', root);
  const torso = zeroPose(); torso.rot = pushX * 5 * D * k * viewSign;
  const head = zeroPose(); head.rot = pushX * 7 * D * k * viewSign; head.ty = -1.5 * k;
  const shR = zeroPose(); shR.rot = -11 * D * k * viewSign;
  const shL = zeroPose(); shL.rot = 11 * D * k * viewSign;
  map.set('torso', torso); map.set('head', head);
  map.set('shoulderR', shR); map.set('shoulderL', shL);
  return map;
}

/**
 * Death along the blow. Screen-space push components decide the fall:
 * toward the viewer -> forward crumple (grow + squash down), away ->
 * shrink back, sideways -> tip over around the root.
 */
function frontDeathPose(rig: RigDef, state: RigDrawState): PoseMap {
  const viewSign = rig.view === 'back' ? -1 : 1;
  const map: PoseMap = new Map();
  const p = clamp01(state.phase ?? 0);
  const e = easeOut(clamp01(p * 1.25));
  const settle = Math.sin(clamp01((p - 0.62) / 0.38) * Math.PI) * 0.03;
  const push = state.hitDir ?? ((state.heading ?? Math.PI / 2) + Math.PI);
  const pushX = Math.cos(push);
  const pushY = Math.sin(push); // +y = toward viewer on screen
  const toward = rig.view === 'back' ? -pushY : pushY;
  const fwdAmt = Math.max(0, toward);
  const backAmt = Math.max(0, -toward);
  const sideAmt = Math.abs(pushX);
  const H = rig.characterHeight;
  const root = zeroPose();
  root.rot = pushX * 66 * D * e;
  root.sy = 1 - fwdAmt * 0.52 * e - sideAmt * 0.1 * e + settle;
  root.sx = 1 + fwdAmt * 0.12 * e - backAmt * 0.2 * e + sideAmt * 0.04 * e;
  root.ty = (fwdAmt * 0.1 + backAmt * 0.045 + sideAmt * 0.05) * H * e;
  root.tx = pushX * H * 0.03 * e;
  map.set('root', root);
  const torso = zeroPose();
  torso.rot = pushX * 6 * D * e * viewSign;
  torso.ty = 3 * e;
  map.set('torso', torso);
  const head = zeroPose();
  head.rot = (pushX * 10 + 6) * D * e * viewSign;
  head.ty = 3 * e;
  map.set('head', head);
  const shR = zeroPose(); shR.rot = -64 * D * e * viewSign;
  const shL = zeroPose(); shL.rot = 58 * D * e * viewSign;
  const elR = zeroPose(); elR.rot = -18 * D * e * viewSign;
  const elL = zeroPose(); elL.rot = 14 * D * e * viewSign;
  map.set('shoulderR', shR); map.set('shoulderL', shL);
  map.set('elbowR', elR); map.set('elbowL', elL);
  const knR = zeroPose(); knR.ty = -5 * e;
  const knL = zeroPose(); knL.ty = -5 * e;
  map.set('kneeR', knR); map.set('kneeL', knL);
  return map;
}

function applyFrontClip(rig: RigDef, clip: ClipKeys, phase: number): PoseMap {
  const map: PoseMap = new Map();
  applyKeys(map, clip, phase, 1);
  if (rig.view === 'back') {
    // Mirror screen-plane rotations so the same authored motion reads
    // correctly from behind (right arm rises clockwise, roll flips).
    for (const bone of ['torso', 'head', 'shoulderR', 'shoulderL', 'elbowR', 'elbowL', 'hipR', 'hipL']) {
      const p = map.get(bone);
      if (p) p.rot = -p.rot;
    }
  }
  return map;
}

export function sampleFrontPose(rig: RigDef, state: RigDrawState): PoseMap {
  const time = state.time ?? 0;
  const seed = state.seed ?? 0;
  const phase = clamp01(state.phase ?? 0);
  let pose: PoseMap;
  switch (state.clip) {
    case 'attackMelee':
      pose = applyFrontClip(rig, ATTACK_MELEE, phase);
      break;
    case 'attackRanged':
      pose = applyFrontClip(rig, ATTACK_RANGED, phase);
      break;
    case 'attackMagic':
      pose = applyFrontClip(rig, ATTACK_MAGIC, phase);
      break;
    case 'skill':
      pose = applyFrontClip(rig, SKILL, phase);
      break;
    case 'celebrate':
      pose = applyFrontClip(rig, CELEBRATE, phase);
      break;
    case 'death':
      pose = frontDeathPose(rig, state);
      break;
    case 'stun':
      pose = frontStunPose(rig, time, seed);
      break;
    case 'hit': {
      pose = frontIdlePose(rig, time, seed);
      addPoseInto(pose, frontHitPose(rig, state), 1);
      break;
    }
    case 'walk': {
      const weight = clamp01((state.speed ?? 40) / 46);
      pose = frontIdlePose(rig, time, seed);
      blendPoseInto(pose, frontGaitPose(rig, state.walkPhase ?? 0, 1), weight);
      break;
    }
    case 'idle':
    default: {
      const weight = clamp01((state.speed ?? 0) / 46);
      pose = frontIdlePose(rig, time, seed);
      if (weight > 0.02) blendPoseInto(pose, frontGaitPose(rig, state.walkPhase ?? 0, 1), weight);
      break;
    }
  }
  if (state.hitPhase !== undefined && state.clip !== 'death' && state.clip !== 'hit') {
    addPoseInto(pose, frontHitPose(rig, state), 1);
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

export { wrapAngle, lerp };
