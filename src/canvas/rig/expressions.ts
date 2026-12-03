// Facial-expression timing: which face a character wears, synced to the
// action rhythm. Pain lands exactly on the hit frame, determination
// covers the strike, strain covers the charge, and idle life (blinks,
// yawns, looking around) runs on per-character seeded cycles so a room
// of staff never blinks in unison.

import { ExpressionName, RigDrawState } from './types';
import { CLIP_HIT_FRAME } from './animations';
import { clamp01 } from './poseUtil';

export interface IdleFace {
  expression: ExpressionName;
  /** -1..1 gaze direction (look left/right), smoothed. */
  gaze: number;
  /** 0..1 yawn amount for head tilt. */
  yawnK: number;
}

function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Blink / yawn / look-around cycles for idle and walk. */
export function idleFace(time: number, seed: number): IdleFace {
  // Blink: period 2.4..4.4s per character, 0.13s closed.
  const blinkPeriod = 2.4 + hash01(seed * 3.7) * 2.0;
  const blinkPhase = (time + seed * 7.3) % blinkPeriod;
  const blinking = blinkPhase < 0.13;
  // Yawn: roughly every 11s, 0.9s long, only sometimes (hash gate).
  const yawnPeriod = 10.5 + hash01(seed * 9.1) * 4;
  const yawnPhase = (time + seed * 13.7) % yawnPeriod;
  const yawnK = yawnPhase < 0.9 ? Math.sin((yawnPhase / 0.9) * Math.PI) : 0;
  // Look around: new gaze target every ~2.8s, eased transition.
  const seg = 2.8;
  const segIdx = Math.floor((time + seed * 3.1) / seg);
  const segT = ((time + seed * 3.1) % seg) / seg;
  const targets = [-1, 0, 1, 0, -0.6, 0.6];
  const cur = targets[Math.floor(hash01(segIdx * 1.37 + seed) * targets.length)];
  const prev = targets[Math.floor(hash01((segIdx - 1) * 1.37 + seed) * targets.length)];
  const blend = clamp01(segT / 0.16);
  const gaze = prev + (cur - prev) * (blend * blend * (3 - 2 * blend));
  return {
    expression: yawnK > 0.25 ? 'yawn' : blinking ? 'blink' : 'neutral',
    gaze,
    yawnK,
  };
}

/** Expression for a draw state; explicit state.expression wins. */
export function expressionForState(state: RigDrawState): ExpressionName {
  if (state.expression) return state.expression;
  const phase = clamp01(state.phase ?? 0);
  const time = state.time ?? 0;
  const seed = state.seed ?? 0;
  // Pain exactly on the hit frame: hitPhase starts at impact.
  if (state.hitPhase !== undefined && state.clip !== 'death' && state.hitPhase < 0.55) {
    return 'pain';
  }
  switch (state.clip) {
    case 'death':
      return phase < 0.35 ? 'pain' : 'fallen';
    case 'stun':
      return 'stunned';
    case 'hit':
      return phase < 0.6 ? 'pain' : 'neutral';
    case 'celebrate':
      return 'happy';
    case 'skill':
      // Strain while charging, determination through the release.
      return phase < 0.5 ? 'strained' : phase < 0.8 ? 'determined' : 'neutral';
    case 'attackMelee':
    case 'attackRanged':
    case 'attackMagic': {
      const hit = CLIP_HIT_FRAME[state.clip] ?? 0.55;
      // Determination from late windup through just past contact.
      return phase >= 0.2 && phase <= hit + 0.18 ? 'determined' : 'neutral';
    }
    case 'walk':
    case 'idle':
    default: {
      if (state.hpRatio !== undefined && state.hpRatio < 0.3) return 'exhausted';
      return idleFace(time, seed).expression;
    }
  }
}
