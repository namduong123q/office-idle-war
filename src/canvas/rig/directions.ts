// 360-degree direction sets: heading -> rig set selection with smooth
// turn interpolation.
//
// Four cardinal sets exist today (right=E, front=S toward viewer,
// left=W, back=N away). When the pose library delivers diagonal art,
// add entries to DIRECTION_SETS and the same code picks them up: the
// bucket half-width shrinks from 45deg to 22.5deg automatically.
//
// Turn interpolation: inside a bucket the active set squashes
// horizontally as the heading moves away from the set's native angle
// (the body reads as turning through edge-on), and across the outer
// 15deg of the bucket the neighbouring set crossfades in. The motion
// state (walkPhase, clip phase) is identical for both sets, so steps
// and attacks keep their rhythm through a turn instead of restarting.

import { drawRiggedCharacter, isRigReady } from './renderer';
import { RigDrawState, RigFacing } from './types';
import { clamp01, wrapAngle } from './poseUtil';

export interface DirectionSet {
  facing: RigFacing;
  /** Native heading in atan2 screen space: 0=E, PI/2=S, PI=W, -PI/2=N. */
  angle: number;
}

export const DIRECTION_SETS: DirectionSet[] = [
  { facing: 'right', angle: 0 },
  { facing: 'front-right', angle: Math.PI / 4 },
  { facing: 'front', angle: Math.PI / 2 },
  { facing: 'front-left', angle: (3 * Math.PI) / 4 },
  { facing: 'left', angle: Math.PI },
  { facing: 'back-left', angle: (-3 * Math.PI) / 4 },
  { facing: 'back', angle: -Math.PI / 2 },
  { facing: 'back-right', angle: -Math.PI / 4 },
];

const BUCKET_HALF = Math.PI / DIRECTION_SETS.length; // 22.5deg for 8 sets
// Narrow fade band: at steering turn rates the crossfade lasts ~1 frame,
// which hides set-to-set ghosting better than a long blend.
const FADE_START = BUCKET_HALF - (6 * Math.PI) / 180;
const MIN_SQUASH = 0.78;

function squashFor(delta: number): number {
  const t = clamp01(Math.abs(delta) / BUCKET_HALF);
  return 1 - (1 - MIN_SQUASH) * Math.sin(t * (Math.PI / 2));
}

export interface DirectionPick {
  primary: DirectionSet;
  secondary?: DirectionSet;
  /** 0..1 crossfade weight of the secondary set. */
  blend: number;
  primarySquash: number;
  secondarySquash: number;
}

export function pickDirection(heading: number): DirectionPick {
  const ranked = DIRECTION_SETS
    .map((set) => ({ set, delta: wrapAngle(heading - set.angle) }))
    .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta));
  const primary = ranked[0];
  const secondary = ranked[1];
  const absDelta = Math.abs(primary.delta);
  let blend = 0;
  if (absDelta > FADE_START) {
    const t = clamp01((absDelta - FADE_START) / (BUCKET_HALF - FADE_START));
    blend = t * t * (3 - 2 * t);
  }
  return {
    primary: primary.set,
    secondary: blend > 0 ? secondary.set : undefined,
    blend,
    primarySquash: squashFor(primary.delta),
    secondarySquash: squashFor(secondary.delta),
  };
}

/** Nearest set only (no blend), for logic that needs a single facing. */
export function nearestFacing(heading: number): RigFacing {
  return pickDirection(heading).primary.facing;
}

export interface DirectionalDrawOptions {
  /** Draw draft sets (synthesized back view) too. Default true: the
   *  back set is required for northward headings until real back art
   *  lands; folders without a back set simply skip that heading. */
  forceDraft?: boolean;
}

/**
 * Draw a character facing `heading` (radians, atan2 screen space).
 * Returns false when no set for this folder is loaded/enabled so the
 * caller can fall back to static sprites.
 */
export function drawDirectionalCharacter(
  ctx: CanvasRenderingContext2D,
  folder: string,
  heading: number,
  x: number,
  baselineY: number,
  targetHeightPx: number,
  state: RigDrawState,
  opts: DirectionalDrawOptions = {}
): boolean {
  // Characters without diagonal sets fall back to their nearest loaded
  // cardinal set instead of dropping to static sprites.
  const readySets = DIRECTION_SETS.filter((s) => isRigReady(folder, s.facing));
  if (readySets.length === 0) return false;
  const ranked = readySets
    .map((set) => ({ set, delta: wrapAngle(heading - set.angle) }))
    .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta));
  const primary = ranked[0];
  const secondary = ranked[1];
  const bucketHalf = Math.PI / Math.max(4, readySets.length);
  const fadeStart = bucketHalf - (6 * Math.PI) / 180;
  const squash = (delta: number) => {
    const t = clamp01(Math.abs(delta) / bucketHalf);
    return 1 - (1 - MIN_SQUASH) * Math.sin(t * (Math.PI / 2));
  };
  let blend = 0;
  if (secondary && Math.abs(primary.delta) > fadeStart) {
    const t = clamp01((Math.abs(primary.delta) - fadeStart) / (bucketHalf - fadeStart));
    blend = t * t * (3 - 2 * t);
  }
  const force = opts.forceDraft ?? true;
  const drawState: RigDrawState = { ...state, heading };
  const baseAlpha = state.alpha ?? 1;
  let drew = false;
  if (secondary && blend > 0) {
    drew = drawRiggedCharacter(
      ctx, folder, primary.set.facing, x, baselineY, targetHeightPx,
      { ...drawState, alpha: baseAlpha * (1 - blend) },
      { force, scaleX: squash(primary.delta) }
    ) || drew;
    drew = drawRiggedCharacter(
      ctx, folder, secondary.set.facing, x, baselineY, targetHeightPx,
      { ...drawState, alpha: baseAlpha * blend },
      { force, scaleX: squash(secondary.delta) }
    ) || drew;
    return drew;
  }
  return drawRiggedCharacter(
    ctx, folder, primary.set.facing, x, baselineY, targetHeightPx,
    drawState, { force, scaleX: squash(primary.delta) }
  );
}
