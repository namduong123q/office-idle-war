// QA stage for the 360 direction + floor-movement system.
// Four scripted actors on an empty floor:
//   gate-keeper  walks a continuous circle (heading sweeps all sets)
//   telesales    attacks east/south/west/north in sequence (snap-turns)
//   code-wizard  turns in place, casts skills at rotating bearings
//   tax-officer  backsteps, dodges, takes hits, dies along the blow
// `?t=<seconds>` renders one deterministic frame (fixed-step sim).

import {
  FloorActor, applyHit, createFloorActor, drawFloorActors, killActor,
  preloadRigs, screenPos, startAttack, startBackstep, startDodge, updateActor,
} from './index';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const W = canvas.width;
const H = canvas.height;
const FLOOR_TOP = 120;

preloadRigs(['gate-keeper', 'telesales', 'code-wizard', 'tax-officer']);

interface Script {
  actor: FloorActor;
  label: string;
  fired: Set<string>;
}

function makeScripts(): Script[] {
  return [
    { actor: createFloorActor('gate-keeper', 300, 330, { maxSpeed: 96, seed: 1.2 }), label: 'walk circle', fired: new Set() },
    { actor: createFloorActor('telesales', 560, 300, { maxSpeed: 90, seed: 2.4 }), label: 'attack 4 dirs', fired: new Set() },
    { actor: createFloorActor('code-wizard', 740, 250, { maxSpeed: 88, seed: 3.1 }), label: 'turn + cast', fired: new Set() },
    { actor: createFloorActor('tax-officer', 150, 470, { maxSpeed: 92, seed: 4.6 }), label: 'backstep/dodge/death', fired: new Set() },
  ];
}

const LOOP = 14;

function step(scripts: Script[], t: number, dt: number): void {
  const lt = t % LOOP;
  const once = (s: Script, key: string, at: number, fn: () => void) => {
    const id = `${Math.floor(t / LOOP)}:${key}`;
    if (lt >= at && !s.fired.has(id)) {
      s.fired.add(id);
      fn();
    }
  };
  // A: circle walk
  const a = scripts[0].actor;
  const ang = t * 0.55;
  updateActor(a, dt, {
    moveTo: { fx: 300 + Math.cos(ang) * 120, fy: 360 + Math.sin(ang) * 150 },
    arriveRadius: 6,
  });
  // B: attack compass points
  const b = scripts[1].actor;
  const dirs: Array<[number, string]> = [[0, 'E'], [Math.PI / 2, 'S'], [Math.PI, 'W'], [-Math.PI / 2, 'N']];
  dirs.forEach(([angle, name], i) => {
    once(scripts[1], `atk${name}`, 0.8 + i * 1.5, () => startAttack(b, i % 2 ? 'attackRanged' : 'attackMelee', angle, { lungePx: 20 }));
  });
  once(scripts[1], 'skill', 7.2, () => startAttack(b, 'skill', Math.PI * 0.75, { lungePx: 30 }));
  updateActor(b, dt, { faceAngle: dirs[Math.min(3, Math.floor(Math.max(0, lt - 0.8) / 1.5))]?.[0] ?? 0 });
  // C: turn in place + casts
  const c = scripts[2].actor;
  const bearings = [0.4, 1.8, 3.4, 5.2];
  bearings.forEach((angle, i) => {
    once(scripts[2], `cast${i}`, 1.2 + i * 1.9, () => startAttack(c, i % 2 ? 'skill' : 'attackMagic', angle, { lungePx: 8 }));
  });
  updateActor(c, dt, { faceAngle: t * 0.45 });
  // D: backstep, dodge, hits, death, respawn
  const d = scripts[3].actor;
  once(scripts[3], 'reset', 0.05, () => {
    d.dead = false; d.deathT = 0; d.fx = 150; d.fy = 470; d.heading = 0; d.impX = 0; d.impY = 0;
  });
  once(scripts[3], 'back', 1.0, () => startBackstep(d));
  once(scripts[3], 'dodge', 2.2, () => startDodge(d, -Math.PI / 2, t));
  once(scripts[3], 'hit1', 3.4, () => applyHit(d, Math.PI * 0.9, 3, t));
  once(scripts[3], 'atk', 4.4, () => startAttack(d, 'attackMelee', 0.3, { lungePx: 22 }));
  once(scripts[3], 'hit2', 6.0, () => applyHit(d, 0.4, 3, t));
  once(scripts[3], 'die', 7.6, () => killActor(d, Math.PI * 0.25));
  updateActor(d, dt, lt < 7.6 ? { moveTo: { fx: 210, fy: 470 }, arriveRadius: 8, faceAngle: 0 } : {});
}

function drawFloor(): void {
  ctx.fillStyle = '#241a33';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2e2142';
  ctx.fillRect(0, FLOOR_TOP, W, H - FLOOR_TOP);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 10; i++) {
    const y = FLOOR_TOP + (H - FLOOR_TOP) * (i / 10);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let i = 0; i <= 12; i++) {
    const x = (W / 12) * i;
    ctx.beginPath(); ctx.moveTo(x, FLOOR_TOP); ctx.lineTo(x + (x - W / 2) * 0.24, H); ctx.stroke();
  }
  // Compass targets around telesales
  const b = { x: 560, y: 300 * 0.62 };
  ctx.fillStyle = 'rgba(255,210,63,0.85)';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  const marks: Array<[number, number, string]> = [
    [b.x + 92, b.y, 'E'], [b.x, b.y + 52, 'S'], [b.x - 92, b.y, 'W'], [b.x, b.y - 44, 'N'],
  ];
  for (const [x, y, label] of marks) {
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillText(label, x, y - 8);
  }
}

function drawLabels(scripts: Script[]): void {
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  for (const s of scripts) {
    const { x, y } = screenPos(s.actor);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(s.label).width + 10;
    ctx.fillRect(x - w / 2, y + 8, w, 15);
    ctx.fillStyle = '#e8e2ff';
    ctx.fillText(s.label, x, y + 19);
  }
}

const params = new URLSearchParams(location.search);
const freezeT = params.get('t');

if (freezeT !== null) {
  const target = parseFloat(freezeT);
  const dt = 1 / 60;
  let ready = 0;
  const run = () => {
    // Fresh actors per attempt: re-simulating on mutated actors would
    // stack lunges/positions across retries and drift off-stage.
    const scripts = makeScripts();
    let t = 0;
    while (t < target) {
      step(scripts, t, dt);
      t += dt;
    }
    drawFloor();
    ready = drawFloorActors(ctx, scripts.map((s) => s.actor), target);
    drawLabels(scripts);
    (window as unknown as { __scripts: Script[] }).__scripts = scripts;
    (window as unknown as { __rig360Ready: number }).__rig360Ready = ready;
    if (ready < 4) requestAnimationFrame(run);
  };
  run();
} else {
  const scripts = makeScripts();
  let last = performance.now();
  let t = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    step(scripts, t, dt);
    drawFloor();
    const drawn = drawFloorActors(ctx, scripts.map((s) => s.actor), t);
    drawLabels(scripts);
    (window as unknown as { __rig360Ready: number }).__rig360Ready = drawn;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
