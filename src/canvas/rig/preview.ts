// Standalone rig QA stage: cycles the four prototype characters through
// walk / attack / skill / stun / death so motion can be screenshot-verified
// at phone-landscape size without booting the whole game.

import { CLIP_DURATION } from './animations';
import { drawRiggedCharacter, preloadRigs } from './renderer';
import { RigClipName, RigDrawState } from './types';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const W = canvas.width;
const H = canvas.height;
const BASE_Y = H - 56;

interface Actor {
  folder: string;
  label: string;
  attack: RigClipName;
  x: number;
  facing: 'left' | 'right';
}

const ACTORS: Actor[] = [
  { folder: 'gate-keeper', label: 'Gate Keeper · melee', attack: 'attackMelee', x: 130, facing: 'right' },
  { folder: 'telesales', label: 'Telesales · ranged', attack: 'attackRanged', x: 330, facing: 'right' },
  { folder: 'code-wizard', label: 'Code Wizard · magic', attack: 'attackMagic', x: 540, facing: 'right' },
  { folder: 'tax-officer', label: 'Tax Officer · enemy', attack: 'attackMelee', x: 760, facing: 'left' },
];

preloadRigs(ACTORS.map((a) => a.folder));

const SEQUENCE: Array<{ clip: RigClipName | 'attack'; dur: number }> = [
  { clip: 'walk', dur: 2.4 },
  { clip: 'idle', dur: 1.4 },
  { clip: 'attack', dur: 1.2 },
  { clip: 'skill', dur: 1.6 },
  { clip: 'stun', dur: 1.4 },
  { clip: 'death', dur: 1.6 },
  { clip: 'celebrate', dur: 1.2 },
];
const TOTAL = SEQUENCE.reduce((s, x) => s + x.dur, 0);

function clipAt(t: number): { clip: RigClipName | 'attack'; phase: number; local: number } {
  let acc = 0;
  const tt = t % TOTAL;
  for (const seg of SEQUENCE) {
    if (tt < acc + seg.dur) {
      const local = tt - acc;
      return { clip: seg.clip, phase: local / seg.dur, local };
    }
    acc += seg.dur;
  }
  return { clip: 'idle', phase: 0, local: 0 };
}

const start = performance.now();
let frames = 0;
const params = new URLSearchParams(location.search);
const freeze = params.get('freeze'); // e.g. walk:0.25 or attack:0.55

function frame() {
  const t = (performance.now() - start) / 1000;
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, BASE_Y);
  ctx.lineTo(W, BASE_Y);
  ctx.stroke();
  let { clip, phase, local } = clipAt(t);
  if (freeze) {
    const [c, p] = freeze.split(':');
    clip = c as RigClipName | 'attack';
    phase = parseFloat(p ?? '0');
    local = phase * (clip === 'attack' ? 0.36 : CLIP_DURATION[clip as RigClipName] ?? 1);
  }
  ctx.fillStyle = '#FFD23F';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`clip: ${clip}`, 16, 30);
  let readyCount = 0;
  ACTORS.forEach((actor, i) => {
    const resolved: RigClipName = clip === 'attack' ? actor.attack : clip;
    const dur = CLIP_DURATION[resolved];
    const oneShot = resolved.startsWith('attack') || resolved === 'skill' || resolved === 'death' || resolved === 'celebrate';
    const walkX = actor.x + (resolved === 'walk' ? Math.sin(t * 0.9 + i) * 26 : 0);
    const state: RigDrawState = {
      clip: resolved,
      phase: freeze ? phase : oneShot ? Math.min(1, local / dur) : phase,
      walkPhase: freeze && resolved === 'walk' ? phase * Math.PI * 2 : (walkX * Math.PI) / 36,
      speed: resolved === 'walk' ? 52 : 0,
      time: t,
      seed: i * 1.37,
      hitPhase: resolved === 'stun' ? undefined : undefined,
    };
    const ok = drawRiggedCharacter(ctx, actor.folder, actor.facing, walkX, BASE_Y, 190, state, { force: true });
    if (ok) readyCount += 1;
    ctx.fillStyle = '#fff';
    ctx.font = '14px sans-serif';
    ctx.fillText(ok ? actor.label : `${actor.label} (loading)`, walkX - 70, BASE_Y + 24);
  });
  frames += 1;
  (window as unknown as { __rigFrames: number }).__rigFrames = frames;
  (window as unknown as { __rigTime: number }).__rigTime = t;
  (window as unknown as { __rigReady: number }).__rigReady = readyCount;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
