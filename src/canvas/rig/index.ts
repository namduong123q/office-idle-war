// Public API for the skeletal rig system + adapters from game sim state.

import { drawRiggedCharacter, isRigReady, preloadRigs, rigSocketWorld } from './renderer';
import { RigClipName, RigDrawState, RigFacing } from './types';

export { drawRiggedCharacter, isRigReady, preloadRigs, rigSocketWorld };
export { CLIP_DURATION } from './animations';
export { CLIP_HIT_FRAME } from './types';
export { drawDirectionalCharacter, nearestFacing, pickDirection, DIRECTION_SETS } from './directions';
export { expressionForState, idleFace } from './expressions';
export type { ExpressionName } from './types';
export {
  createFloorActor, updateActor, startAttack, startBackstep, startDodge, applyHit,
  killActor, actorDrawState, drawFloorActors, screenPos, FLOOR_Y_SCALE,
} from './movement';
export type { FloorActor, ActorIntent } from './movement';
export type { RigClipName, RigDrawState, RigFacing } from './types';

/** Folders with QA-approved rigs (mirrors qa.enabled in rig.json). */
export const RIG_ENABLED_FOLDERS = ['gate-keeper', 'telesales', 'code-wizard', 'tax-officer'];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Gait phase from distance travelled so feet plant without sliding.
 *  `dir` is +1 when the unit advances toward +x, -1 toward -x; phase must
 *  grow with distance travelled, not with raw x. */
export function walkPhaseFromX(x: number, dir: 1 | -1 = 1, stridePx = 9): number {
  return (dir * x * Math.PI) / (2 * stridePx);
}

export interface BattleRigInput {
  role?: string;
  enemyType?: string;
  side: 'player' | 'enemy';
  /** Sim facing (1 = faces right, -1 = faces left); overrides side default. */
  faceDir?: 1 | -1;
  x: number;
  time: number;
  knockedOut: boolean;
  dyingUntil: number;
  stunned: boolean;
  casting: boolean;
  castUntil: number;
  attacking: boolean;
  attackAnimUntil: number;
  hitFlashUntil: number;
  moving: boolean;
  speedPx?: number;
  seed?: number;
  squash?: number;
  alpha?: number;
  hpRatio?: number;
  /** Sim windows (seconds) the until-timestamps were set with. */
  castWindow?: number;
  attackWindow?: number;
  deathWindow?: number;
}

function attackClipFor(role?: string, enemyType?: string): RigClipName {
  if (role === 'marksman') return 'attackRanged';
  if (role === 'mage' || role === 'support') return 'attackMagic';
  if (enemyType === 'audit_drone') return 'attackRanged';
  if (enemyType === 'audit_robot') return 'attackMagic';
  return 'attackMelee';
}

export function battleRigState(u: BattleRigInput): { facing: RigFacing; heading: number; state: RigDrawState } {
  const facing: RigFacing = u.faceDir !== undefined ? (u.faceDir > 0 ? 'right' : 'left') : u.side === 'player' ? 'right' : 'left';
  const heading = facing === 'right' ? 0 : Math.PI;
  const hitPhase =
    u.time < u.hitFlashUntil ? clamp01(1 - (u.hitFlashUntil - u.time) / 0.2) : undefined;
  const base: RigDrawState = {
    clip: 'idle',
    time: u.time,
    seed: u.seed ?? 0,
    walkPhase: walkPhaseFromX(u.x, facing === 'right' ? 1 : -1),
    speed: u.moving ? (u.speedPx ?? 46) : 0,
    hitPhase,
    flash: u.time < u.hitFlashUntil,
    squash: u.squash ?? 0,
    alpha: u.alpha ?? 1,
    hpRatio: u.hpRatio,
    heading,
    // Lane combat: blows arrive from the front, so death falls backward.
    hitDir: heading + Math.PI,
  };
  if (u.knockedOut) {
    base.clip = 'death';
    base.phase = u.dyingUntil > 0 ? clamp01(1 - (u.dyingUntil - u.time) / (u.deathWindow ?? 0.55)) : 1;
    base.hitPhase = undefined;
    base.flash = false;
  } else if (u.stunned) {
    base.clip = 'stun';
  } else if (u.casting) {
    base.clip = 'skill';
    base.phase = clamp01(1 - (u.castUntil - u.time) / (u.castWindow ?? 0.45));
  } else if (u.attacking) {
    base.clip = attackClipFor(u.role, u.enemyType);
    base.phase = clamp01(1 - (u.attackAnimUntil - u.time) / (u.attackWindow ?? 0.25));
  } else if (u.moving) {
    base.clip = 'walk';
  }
  return { facing, heading, state: base };
}

export interface RoomRigInput {
  role?: string;
  enemyType?: string;
  isStaff: boolean;
  /** Staff facing direction (1 = turned right); enemies always advance right. */
  dir?: 1 | -1;
  x: number;
  time: number;
  vx: number;
  knockedOut?: boolean;
  dyingUntil?: number;
  stunned: boolean;
  casting: boolean;
  castUntil: number;
  attacking: boolean;
  attackAnimUntil: number;
  hitFlashUntil: number;
  seed?: number;
  hpRatio?: number;
  castWindow?: number;
  attackWindow?: number;
  deathWindow?: number;
}

export function roomRigState(u: RoomRigInput): { facing: RigFacing; heading: number; state: RigDrawState } {
  const facing: RigFacing = u.isStaff ? (u.dir === 1 ? 'right' : 'left') : 'right';
  const heading = facing === 'right' ? 0 : Math.PI;
  const hitPhase =
    u.time < u.hitFlashUntil ? clamp01(1 - (u.hitFlashUntil - u.time) / 0.2) : undefined;
  const moving = Math.abs(u.vx) > 2;
  const base: RigDrawState = {
    clip: moving ? 'walk' : 'idle',
    time: u.time,
    seed: u.seed ?? 0,
    walkPhase: walkPhaseFromX(u.x, u.isStaff ? (u.dir === 1 ? 1 : -1) : 1),
    speed: Math.abs(u.vx),
    hitPhase,
    flash: u.time < u.hitFlashUntil,
    hpRatio: u.hpRatio,
    heading,
    hitDir: heading + Math.PI,
  };
  if (u.knockedOut || (u.dyingUntil ?? 0) > u.time) {
    base.clip = 'death';
    base.phase = u.dyingUntil
      ? clamp01(1 - (u.dyingUntil - u.time) / (u.deathWindow ?? 0.55))
      : 1;
    base.hitPhase = undefined;
    base.flash = false;
  } else if (u.stunned) {
    base.clip = 'stun';
  } else if (u.casting) {
    base.clip = 'skill';
    base.phase = clamp01(1 - (u.castUntil - u.time) / (u.castWindow ?? 0.45));
  } else if (u.attacking) {
    base.clip = attackClipFor(u.role, u.enemyType);
    base.phase = clamp01(1 - (u.attackAnimUntil - u.time) / (u.attackWindow ?? 0.18));
  }
  return { facing, heading, state: base };
}
