// Shared pose-sampling helpers for side-view and front/back clip sets.

import { BonePose, PoseMap, zeroPose } from './types';

export const D = Math.PI / 180;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t: number) => t * t * t;
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface Key {
  t: number;
  rot?: number; // degrees
  fwdRot?: boolean;
  tx?: number;
  fwdTx?: boolean;
  ty?: number;
  sx?: number;
  sy?: number;
  ease?: 'in' | 'out' | 'inout' | 'linear';
}

export type ClipKeys = Record<string, Key[]>;

/** Bones resting pointing down in side rigs: toward-facing rot is -fwd*deg. */
export const DOWN_BONES = new Set([
  'upperArmNear', 'forearmNear', 'handNear',
  'upperArmFar', 'forearmFar', 'handFar',
  'thighNear', 'shinNear', 'footNear',
  'thighFar', 'shinFar', 'footFar',
]);

export function sampleKeys(keys: Key[] | undefined, phase: number, fwd: number, bone = ''): BonePose {
  const pose = zeroPose();
  if (!keys || keys.length === 0) return pose;
  const p = clamp01(phase);
  let a = keys[0];
  let b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (p >= keys[i].t && p <= keys[i + 1].t) {
      a = keys[i];
      b = keys[i + 1];
      break;
    }
  }
  if (p <= keys[0].t) {
    a = b = keys[0];
  } else if (p >= keys[keys.length - 1].t) {
    a = b = keys[keys.length - 1];
  }
  const span = Math.max(1e-6, b.t - a.t);
  let t = clamp01((p - a.t) / span);
  const ease = b.ease ?? 'inout';
  t = ease === 'out' ? easeOut(t) : ease === 'in' ? easeIn(t) : ease === 'linear' ? t : easeInOut(t);
  const rot = lerp(a.rot ?? 0, b.rot ?? 0, t);
  const downSign = DOWN_BONES.has(bone) ? -1 : 1;
  pose.rot = rot * D * ((b.fwdRot ?? a.fwdRot) ? fwd * downSign : 1);
  const tx = lerp(a.tx ?? 0, b.tx ?? 0, t);
  pose.tx = tx * ((b.fwdTx ?? a.fwdTx) ? fwd : 1);
  pose.ty = lerp(a.ty ?? 0, b.ty ?? 0, t);
  pose.sx = lerp(a.sx ?? 1, b.sx ?? 1, t);
  pose.sy = lerp(a.sy ?? 1, b.sy ?? 1, t);
  return pose;
}

export function applyKeys(out: PoseMap, clip: ClipKeys, phase: number, fwd: number): void {
  for (const bone of Object.keys(clip)) {
    out.set(bone, sampleKeys(clip[bone], phase, fwd, bone));
  }
}

export function blendPoseInto(out: PoseMap, other: PoseMap, t: number): void {
  for (const [bone, p] of other) {
    const cur = out.get(bone) ?? zeroPose();
    out.set(bone, {
      rot: lerp(cur.rot, p.rot, t),
      tx: lerp(cur.tx, p.tx, t),
      ty: lerp(cur.ty, p.ty, t),
      sx: lerp(cur.sx, p.sx, t),
      sy: lerp(cur.sy, p.sy, t),
    });
  }
}

export function addPoseInto(out: PoseMap, other: PoseMap, t = 1): void {
  for (const [bone, p] of other) {
    const cur = out.get(bone) ?? zeroPose();
    out.set(bone, {
      rot: cur.rot + p.rot * t,
      tx: cur.tx + p.tx * t,
      ty: cur.ty + p.ty * t,
      sx: cur.sx * (1 + (p.sx - 1) * t),
      sy: cur.sy * (1 + (p.sy - 1) * t),
    });
  }
}

export function setPose(out: PoseMap, bone: string, patch: Partial<BonePose>): void {
  const cur = out.get(bone) ?? zeroPose();
  out.set(bone, { ...cur, ...patch });
}

export function addToPose(out: PoseMap, bone: string, patch: Partial<BonePose>): void {
  const cur = out.get(bone) ?? zeroPose();
  out.set(bone, {
    rot: cur.rot + (patch.rot ?? 0),
    tx: cur.tx + (patch.tx ?? 0),
    ty: cur.ty + (patch.ty ?? 0),
    sx: cur.sx * (patch.sx ?? 1),
    sy: cur.sy * (patch.sy ?? 1),
  });
}
