// Expression + 8-direction verification stage (915x412).
// Top row: one character (telesales) stepped through states on a loop:
// idle (blink/yawn cycles) -> attack (determined) -> skill (strained ->
// determined) -> hit (pain) -> stun (spiral) -> low HP (exhausted) ->
// celebrate (happy) -> death (fallen). Bottom row: gate keeper walking
// at 8 headings (turntable). Freeze with ?t=<seconds>.
import { preloadRigs, drawDirectionalCharacter, RIG_ENABLED_FOLDERS } from './index';
import { RigDrawState } from './types';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const W = 915;
const H = 412;
preloadRigs(RIG_ENABLED_FOLDERS);

const LOOP = 16;

function stateAt(t: number): { label: string; state: RigDrawState } {
  const seg = Math.floor(t / 2) % 8;
  const lt = t % 2;
  const base: RigDrawState = { clip: 'idle', phase: 0, time: t, speed: 0, seed: 3.1, hpRatio: 1 };
  switch (seg) {
    case 0:
      return { label: 'idle: blink / yawn / look', state: base };
    case 1:
      return {
        label: 'attack: determined',
        state: { ...base, clip: 'attackRanged', phase: Math.min(1, lt / 0.36), speed: 0 },
      };
    case 2:
      return {
        label: 'skill: strained -> determined',
        state: { ...base, clip: 'skill', phase: Math.min(1, lt / 0.68) },
      };
    case 3:
      return {
        label: 'hit: pain on impact',
        state: { ...base, clip: 'hit', phase: Math.min(1, lt / 0.35), hitPhase: Math.min(1, lt / 0.35), flash: lt < 0.09 },
      };
    case 4:
      return { label: 'stun: spiral eyes', state: { ...base, clip: 'stun', phase: (lt % 1) } };
    case 5:
      return { label: 'low HP: exhausted', state: { ...base, hpRatio: 0.18 } };
    case 6:
      return { label: 'win: happy', state: { ...base, clip: 'celebrate', phase: Math.min(1, lt / 0.9) } };
    default:
      return {
        label: 'death: pain -> fallen',
        state: { ...base, clip: 'death', phase: Math.min(1, lt / 0.6), hitDir: Math.PI * 0.25, heading: 0 },
      };
  }
}

function draw(t: number): number {
  ctx.fillStyle = '#241a38';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#32244e';
  ctx.fillRect(0, 150, W, H - 150);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let x = 0; x < W; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 150); ctx.lineTo(x, H); ctx.stroke();
  }
  let drawn = 0;
  // Top: telesales state machine (big).
  const { label, state } = stateAt(t);
  if (drawDirectionalCharacter(ctx, 'telesales', Math.PI * 0.06, 200, 300, 210, state)) drawn += 1;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(label, 40, 40);
  // Top-right: gate keeper same state at 4 diagonal headings.
  const headings = [Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, -Math.PI / 4];
  headings.forEach((h, i) => {
    if (drawDirectionalCharacter(ctx, 'gate-keeper', h, 430 + i * 120, 300, 150, state)) drawn += 1;
  });
  ctx.fillStyle = '#cfc4ee';
  ctx.font = '13px sans-serif';
  ctx.fillText('same state, diagonal headings SE / SW / NW / NE', 430, 40);
  // Bottom: turntable — 8 headings walking.
  const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  for (let i = 0; i < 8; i++) {
    const h = (i * Math.PI) / 4;
    const st: RigDrawState = {
      clip: 'walk', phase: 0, time: t, speed: 46, seed: 1.2,
      walkPhase: t * 9.5 + i * 0.7, hpRatio: 1,
    };
    if (drawDirectionalCharacter(ctx, 'tax-officer', h, 70 + i * 112, 408, 86, st)) drawn += 1;
    ctx.fillStyle = '#cfc4ee';
    ctx.fillText(names[i], 62 + i * 112, 330);
  }
  ctx.fillText('8-direction walk turntable (tax officer)', 40, 318);
  return drawn;
}

const params = new URLSearchParams(location.search);
const freeze = params.get('t');
if (freeze !== null) {
  const t = parseFloat(freeze);
  let tries = 0;
  const attempt = () => {
    const drawn = draw(t);
    (window as unknown as { __exprReady: number }).__exprReady = drawn;
    tries += 1;
    if (drawn < 13 && tries < 120) requestAnimationFrame(attempt);
  };
  attempt();
} else {
  const t0 = performance.now();
  const loop = () => {
    draw(((performance.now() - t0) / 1000) % LOOP);
    requestAnimationFrame(loop);
  };
  loop();
}
