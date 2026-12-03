// Free 2D floor movement for rigged characters (Arena board + Campaign).
//
// Actors live in floor coordinates (fx, fy); the screen projection
// squashes fy by FLOOR_Y_SCALE so north/south travel reads slower than
// east/west, matching the high-angle floor staging. Heading is a
// continuous angle: steering turns it at a capped rate, the direction
// layer picks/blends rig sets, and walkPhase advances strictly by
// distance travelled, so feet keep their rhythm through turns, strafes
// and backsteps instead of restarting or sliding.
//
// Combat moves are impulses layered over steering: attacks snap-turn
// during windup and lunge through the hit window, backstep retreats
// facing the enemy with a backward gait, dodge sidesteps with lean and
// i-frames, hits knock back along the blow, and death falls away from
// the killing hit direction.

import { CLIP_DURATION } from './animations';
import { drawDirectionalCharacter } from './directions';
import { RigClipName, RigDrawState } from './types';
import { clamp01, wrapAngle } from './poseUtil';

export const FLOOR_Y_SCALE = 0.62;

export interface FloorActor {
  folder: string;
  fx: number;
  fy: number;
  heading: number;
  speed: number;
  maxSpeed: number;
  walkPhase: number;
  heightPx: number;
  seed: number;
  // impulses (floor px/s), decayed by friction
  impX: number;
  impY: number;
  action?: {
    clip: RigClipName;
    t: number;
    dur: number;
    targetAngle: number;
    lungePx: number;
    lunged: boolean;
  };
  hitT: number; // seconds since hit started; >0.35 = inactive
  backstepT: number;
  dodgeT: number;
  dodgeDir: number;
  iframesUntil: number;
  dead: boolean;
  deathT: number;
  hitDir?: number;
  hpRatio: number;
  turnRateNow: number;
  flashUntil: number;
}

export function createFloorActor(
  folder: string, fx: number, fy: number,
  opts: { heading?: number; maxSpeed?: number; heightPx?: number; seed?: number } = {}
): FloorActor {
  return {
    folder, fx, fy,
    heading: opts.heading ?? 0,
    speed: 0,
    maxSpeed: opts.maxSpeed ?? 92,
    walkPhase: 0,
    heightPx: opts.heightPx ?? 118,
    seed: opts.seed ?? Math.random() * 10,
    impX: 0, impY: 0,
    hitT: 99, backstepT: 99, dodgeT: 99, dodgeDir: 0,
    iframesUntil: 0,
    dead: false, deathT: 0, hpRatio: 1,
    turnRateNow: 0, flashUntil: 0,
  };
}

export function screenPos(actor: FloorActor): { x: number; y: number } {
  return { x: actor.fx, y: actor.fy * FLOOR_Y_SCALE };
}

export interface ActorIntent {
  /** Floor-space destination; actor steers and stops inside arriveRadius. */
  moveTo?: { fx: number; fy: number };
  arriveRadius?: number;
  /** Face this angle when not moving (turn in place). */
  faceAngle?: number;
  speedScale?: number;
}

const TURN_RATE = 9.5; // rad/s steering
const ATTACK_TURN_RATE = 26; // rad/s snap-turn during windup
const ACCEL = 460;
const FRICTION = 7.5; // impulse decay /s

function turnToward(actor: FloorActor, target: number, rate: number, dt: number): number {
  const delta = wrapAngle(target - actor.heading);
  const step = Math.max(-rate * dt, Math.min(rate * dt, delta));
  actor.heading = wrapAngle(actor.heading + step);
  actor.turnRateNow = dt > 0 ? step / dt : 0;
  return delta;
}

export function startAttack(
  actor: FloorActor, clip: RigClipName, targetAngle: number,
  opts: { lungePx?: number; dur?: number } = {}
): void {
  if (actor.dead) return;
  actor.action = {
    clip, t: 0,
    dur: opts.dur ?? CLIP_DURATION[clip] ?? 0.4,
    targetAngle,
    lungePx: opts.lungePx ?? (clip === 'skill' ? 26 : 14),
    lunged: false,
  };
  actor.speed = 0;
}

export function startBackstep(actor: FloorActor): void {
  if (actor.dead || actor.backstepT < 0.22) return;
  actor.backstepT = 0;
  const s = 270;
  actor.impX += -Math.cos(actor.heading) * s;
  actor.impY += -Math.sin(actor.heading) * s;
}

export function startDodge(actor: FloorActor, dirAngle: number, time: number): void {
  if (actor.dead || actor.dodgeT < 0.3) return;
  actor.dodgeT = 0;
  actor.dodgeDir = dirAngle;
  const s = 350;
  actor.impX += Math.cos(dirAngle) * s;
  actor.impY += Math.sin(dirAngle) * s;
  actor.iframesUntil = time + 0.34;
}

export function applyHit(actor: FloorActor, hitDir: number, knockPx: number, time: number): void {
  if (actor.dead) return;
  actor.hitT = 0;
  actor.hitDir = hitDir;
  actor.flashUntil = time + 0.09;
  actor.impX += Math.cos(hitDir) * knockPx * 9;
  actor.impY += Math.sin(hitDir) * knockPx * 9;
}

export function killActor(actor: FloorActor, hitDir: number): void {
  actor.dead = true;
  actor.deathT = 0;
  actor.hitDir = hitDir;
  actor.action = undefined;
  actor.impX += Math.cos(hitDir) * 60;
  actor.impY += Math.sin(hitDir) * 60;
}

export function updateActor(actor: FloorActor, dt: number, intent: ActorIntent = {}): void {
  if (dt <= 0) return;
  actor.hitT += dt;
  actor.backstepT += dt;
  actor.dodgeT += dt;
  const prevFx = actor.fx;
  const prevFy = actor.fy;

  if (actor.dead) {
    actor.deathT += dt;
    actor.speed = 0;
  } else if (actor.action) {
    const a = actor.action;
    a.t += dt;
    const phase = a.t / a.dur;
    // Snap-turn toward the target through windup, hold through contact.
    if (phase < 0.5) turnToward(actor, a.targetAngle, ATTACK_TURN_RATE, dt);
    else actor.turnRateNow = 0;
    // Lunge: forward impulse across the hit window.
    if (!a.lunged && phase >= 0.42) {
      a.lunged = true;
      const window = Math.max(0.06, a.dur * 0.24);
      const s = a.lungePx / window;
      actor.impX += Math.cos(actor.heading) * s * 0.55;
      actor.impY += Math.sin(actor.heading) * s * 0.55;
    }
    if (phase >= 1) actor.action = undefined;
  } else if (intent.moveTo) {
    const dx = intent.moveTo.fx - actor.fx;
    const dy = intent.moveTo.fy - actor.fy;
    const dist = Math.hypot(dx, dy);
    const arrive = intent.arriveRadius ?? 4;
    if (dist > arrive) {
      const dir = Math.atan2(dy, dx);
      turnToward(actor, dir, TURN_RATE, dt);
      const targetSpeed = actor.maxSpeed * (intent.speedScale ?? 1)
        * Math.min(1, dist / 40 + 0.25);
      actor.speed = Math.min(targetSpeed, actor.speed + ACCEL * dt);
      // Move along heading (not raw dir) so turns arc naturally; the
      // heading chases the dir fast enough to stay on course.
      actor.fx += Math.cos(actor.heading) * actor.speed * dt;
      actor.fy += Math.sin(actor.heading) * actor.speed * dt;
    } else {
      actor.speed = Math.max(0, actor.speed - ACCEL * dt);
      if (intent.faceAngle !== undefined) turnToward(actor, intent.faceAngle, TURN_RATE, dt);
      else actor.turnRateNow = 0;
    }
  } else {
    actor.speed = Math.max(0, actor.speed - ACCEL * dt);
    if (intent.faceAngle !== undefined) turnToward(actor, intent.faceAngle, TURN_RATE, dt);
    else actor.turnRateNow = 0;
  }

  // Impulses (lunge / knockback / backstep / dodge) with friction.
  actor.fx += actor.impX * dt;
  actor.fy += actor.impY * dt;
  const decay = Math.exp(-FRICTION * dt);
  actor.impX *= decay;
  actor.impY *= decay;

  // Gait phase strictly from distance travelled; sign flips when the
  // body moves against its heading (backstep / knocked backward).
  const mx = actor.fx - prevFx;
  const my = actor.fy - prevFy;
  const dist = Math.hypot(mx, my);
  if (dist > 0.001) {
    const forward = mx * Math.cos(actor.heading) + my * Math.sin(actor.heading);
    const cyclePx = actor.heightPx * 0.42;
    actor.walkPhase += (forward >= 0 ? dist : -dist) * (Math.PI * 2 / cyclePx);
    if (!actor.action && !actor.dead) {
      actor.speed = Math.max(actor.speed, dist / dt);
    }
  }
  // Turn-in-place foot shuffle: small steps while rotating on the spot.
  if (dist < 0.4 && Math.abs(actor.turnRateNow) > 0.5 && !actor.dead) {
    actor.walkPhase += Math.abs(actor.turnRateNow) * dt * 1.35;
  }
}

export function actorDrawState(actor: FloorActor, time: number): RigDrawState {
  const moving = Math.hypot(actor.impX, actor.impY) > 12 || actor.speed > 8;
  let clip: RigClipName = moving ? 'walk' : 'idle';
  let phase: number | undefined;
  if (actor.dead) {
    clip = 'death';
    phase = clamp01(actor.deathT / (CLIP_DURATION.death || 0.6));
  } else if (actor.action) {
    clip = actor.action.clip;
    phase = clamp01(actor.action.t / actor.action.dur);
  }
  let squash = 0;
  let lean = 0;
  if (actor.backstepT < 0.22) squash = -0.3 * (1 - actor.backstepT / 0.22);
  if (actor.dodgeT < 0.3) {
    const k = Math.sin((actor.dodgeT / 0.3) * Math.PI);
    squash = -0.45 * k;
    // Lean into the dodge side (screen-space roll toward travel).
    lean = Math.cos(actor.dodgeDir) * 0.22 * k;
  }
  if (Math.abs(actor.turnRateNow) > 2 && !actor.action) {
    squash += -0.16 * Math.min(1, Math.abs(actor.turnRateNow) / TURN_RATE);
  }
  return {
    clip,
    phase,
    walkPhase: actor.walkPhase,
    speed: moving ? Math.max(actor.speed, Math.hypot(actor.impX, actor.impY)) : 0,
    hitPhase: actor.hitT < 0.35 ? actor.hitT / 0.35 : undefined,
    time,
    seed: actor.seed,
    flash: time < actor.flashUntil,
    squash: squash || undefined,
    lean: lean || undefined,
    hitDir: actor.hitDir,
    heading: actor.heading,
    hpRatio: actor.hpRatio,
    alpha: actor.dead ? Math.max(0.25, 1 - Math.max(0, actor.deathT - 0.5) * 1.2) : 1,
  };
}

/** Draw all actors depth-sorted (nearer = lower on screen = in front). */
export function drawFloorActors(
  ctx: CanvasRenderingContext2D, actors: FloorActor[], time: number
): number {
  const sorted = [...actors].sort((a, b) => a.fy - b.fy);
  let drawn = 0;
  for (const actor of sorted) {
    const { x, y } = screenPos(actor);
    const ok = drawDirectionalCharacter(
      ctx, actor.folder, actor.heading, x, y, actor.heightPx,
      actorDrawState(actor, time)
    );
    if (ok) drawn += 1;
  }
  return drawn;
}
