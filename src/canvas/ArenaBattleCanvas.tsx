import React, { useEffect, useRef } from 'react';
import { Language, RelicId } from '../types/game';
import { HERO_BY_ID } from '../data/heroes';
import { BoardSize, HexCoord } from '../data/arena';
import { ArenaEvent, ArenaSideSetup, ArenaSim, ArenaUnit } from '../utils/arenaSim';
import { drawSprite, hasHeroFrameSet, heroFramePath, heroSpritePath, selectPose, HERO_SPRITE_FOLDER } from './artManifest';
import { drawPuppet } from './puppet';
import { drawHeroStandingAt } from './pixelSprites';
import { getHeroLocalized } from '../utils/i18n';

// Hex-board Arena renderer (specs/arena-tft.md §4): oblique top-down floor,
// pointy-top hexes squashed 0.55, own half tinted blue / enemy half tinted
// red, no boundary line. Units draw back-to-front (front occludes back),
// same scale for everyone except per-character default size.

export interface ArenaBattleHandle {
  sim: ArenaSim | null;
}

interface Props {
  lang: Language;
  board: BoardSize;
  player: ArenaSideSetup;
  enemy: ArenaSideSetup;
  relics?: Record<RelicId, number>;
  speedMult: 1 | 2;
  handleRef: React.MutableRefObject<ArenaBattleHandle>;
  onEvent: (ev: ArenaEvent) => void;
  onFinish: (winner: 'player' | 'enemy', sim: ArenaSim) => void;
}

const SQUASH = 0.55;

export function hexCenter(board: BoardSize, cell: HexCoord, layout: { ox: number; oy: number; w: number; h: number }) {
  return {
    x: layout.ox + cell.col * layout.w + (cell.row % 2) * (layout.w / 2) + layout.w / 2,
    y: layout.oy + cell.row * layout.h * 0.75 + layout.h / 2,
  };
}

export function computeLayout(board: BoardSize, cw: number, ch: number) {
  const marginX = 10;
  const marginTop = 26;
  const marginBottom = 14;
  const availW = cw - marginX * 2;
  const availH = ch - marginTop - marginBottom;
  // width needed: cols*w + w/2 (offset) ; height needed: h + (rows-1)*0.75h, h = w*1.1547*SQUASH
  const wByW = availW / (board.cols + 0.5);
  const hFactor = 1.1547 * SQUASH;
  const wByH = availH / (hFactor * (1 + (board.rows - 1) * 0.75));
  const w = Math.min(wByW, wByH);
  const h = w * hFactor;
  const boardW = board.cols * w + w / 2;
  const boardH = h * (1 + (board.rows - 1) * 0.75);
  return { ox: (cw - boardW) / 2, oy: marginTop + (availH - boardH) / 2, w, h };
}

function hexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  const hw = w / 2;
  const hh = h / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy - hh / 2);
  ctx.lineTo(cx + hw, cy + hh / 2);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy + hh / 2);
  ctx.lineTo(cx - hw, cy - hh / 2);
  ctx.closePath();
}

export const ArenaBattleCanvas: React.FC<Props> = ({ lang, board, player, enemy, relics, speedMult, handleRef, onEvent, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<ArenaSim | null>(null);
  const finishSentRef = useRef(false);
  const propsRef = useRef({ speedMult, onEvent, onFinish, lang });
  propsRef.current = { speedMult, onEvent, onFinish, lang };

  useEffect(() => {
    const sim = new ArenaSim(board, player, enemy, relics);
    simRef.current = sim;
    handleRef.current.sim = sim;
    finishSentRef.current = false;
    // Seed render positions.
    const canvas = canvasRef.current;
    if (canvas) {
      const layout = computeLayout(board, canvas.clientWidth || 900, canvas.clientHeight || 300);
      for (const u of sim.units) {
        const c = hexCenter(board, u.cell, layout);
        u.px = c.x;
        u.py = c.y;
      }
    }
    let raf = 0;
    let last = performance.now();
    let simAcc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const frameDt = (now - last) / 1000;
      last = now;
      // Fixed-timestep sim so battle time tracks real time at low fps.
      const STEP = 1 / 30;
      simAcc += Math.min(0.5, frameDt) * propsRef.current.speedMult;
      let steps = 0;
      while (simAcc >= STEP && steps < 12) {
        sim.tick(STEP);
        simAcc -= STEP;
        steps++;
      }
      if (steps === 12) simAcc = 0;
      const dt = steps * STEP;
      const cvs = canvasRef.current;
      if (!cvs) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = cvs.clientWidth;
      const ch = cvs.clientHeight;
      if (cw === 0 || ch === 0) return;
      if (cvs.width !== Math.round(cw * dpr) || cvs.height !== Math.round(ch * dpr)) {
        cvs.width = Math.round(cw * dpr);
        cvs.height = Math.round(ch * dpr);
      }
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      for (const ev of sim.events.splice(0)) propsRef.current.onEvent(ev);
      if (sim.ended && sim.winner && !finishSentRef.current) {
        finishSentRef.current = true;
        propsRef.current.onFinish(sim.winner, sim);
      }

      const layout = computeLayout(board, cw, ch);
      // Update render positions (lerp toward cell / next path cell).
      for (const u of sim.units) {
        const cur = hexCenter(board, u.cell, layout);
        let tx = cur.x;
        let ty = cur.y;
        if (u.path.length > 0) {
          const nxt = hexCenter(board, u.path[0], layout);
          tx = cur.x + (nxt.x - cur.x) * Math.min(1, u.moveProgress);
          ty = cur.y + (nxt.y - cur.y) * Math.min(1, u.moveProgress);
        }
        if (u.px === 0 && u.py === 0) {
          u.px = tx;
          u.py = ty;
        } else {
          const k = Math.min(1, dt * 14);
          u.px += (tx - u.px) * k;
          u.py += (ty - u.py) * k;
        }
      }

      draw(ctx, cw, ch, layout, sim, propsRef.current.lang);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, player, enemy]);

  return <canvas ref={canvasRef} className="w-full h-full block" style={{ touchAction: 'none' }} />;
};

function draw(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  layout: { ox: number; oy: number; w: number; h: number },
  sim: ArenaSim,
  lang: Language
) {
  const board = sim.board;
  // Backdrop: office floor.
  const grad = ctx.createLinearGradient(0, 0, 0, ch);
  grad.addColorStop(0, '#2A1B3D');
  grad.addColorStop(0.35, '#3B2654');
  grad.addColorStop(1, '#241533');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cw, ch);

  const half = board.rows / 2;
  // Hexes.
  for (let row = 0; row < board.rows; row++) {
    for (let col = 0; col < board.cols; col++) {
      const c = hexCenter(board, { col, row }, layout);
      hexPath(ctx, c.x, c.y, layout.w * 0.96, layout.h * 0.96);
      const mine = row >= half;
      ctx.fillStyle = mine ? 'rgba(56,130,246,0.20)' : 'rgba(239,68,68,0.16)';
      ctx.fill();
      ctx.strokeStyle = mine ? 'rgba(147,197,253,0.45)' : 'rgba(252,165,165,0.40)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Units back-to-front: smaller row = farther = drawn first.
  const sorted = [...sim.units].sort((a, b) => a.cell.row - b.cell.row || a.py - b.py);
  const unitH = layout.h * 2.1;
  for (const u of sorted) drawUnit(ctx, u, sim, unitH, lang);

  // Projectiles.
  for (const p of sim.projectiles) {
    const from = sim.units.find((x) => x.uid === p.fromUid);
    const to = sim.units.find((x) => x.uid === p.toUid);
    if (!from || !to) continue;
    const t = Math.min(1, (sim.time - p.bornAt) / p.travelSec);
    const x = from.px + (to.px - from.px) * t;
    const y = from.py - unitH * 0.55 + (to.py - unitH * 0.55 - (from.py - unitH * 0.55)) * t - Math.sin(t * Math.PI) * 10;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floats.
  ctx.textAlign = 'center';
  for (const f of sim.floats) {
    const age = sim.time - f.bornAt;
    const alpha = Math.max(0, 1 - age / 1.1);
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${f.big ? 17 : 13}px "SVN-Retron2000", sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(9,4,15,0.85)';
    const y = f.y - unitH * 0.95 - age * 26;
    const stagger = ((Math.round(f.x * 7 + f.y * 13) % 5) - 2) * 7;
    ctx.strokeText(f.text, f.x + stagger, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x + stagger, y);
  }
  ctx.globalAlpha = 1;
}

// Puppet walk bookkeeping per arena unit (presentation only): phase advances
// with distance travelled on the board; blend eases in/out.
const arenaWalk = new Map<number, { px: number; py: number; phase: number; blend: number; lastTime: number; distTotal: number; attackUntilSeen: number; attackStart: number; hitUntilSeen: number; hurtStart: number }>();

function drawUnit(ctx: CanvasRenderingContext2D, u: ArenaUnit, sim: ArenaSim, unitH: number, lang: Language) {
  const hero = HERO_BY_ID[u.heroId];
  if (!hero) return;
  const time = sim.time;
  const feetY = u.py + unitH * 0.16;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(u.px, feetY, unitH * 0.26, unitH * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = u.dead ? 0 : Math.sin(time * 3 + u.uid * 1.7) * 1.6;
  const stunned = time < u.stunUntil || time < u.frozenUntil;
  const attacking = time < u.attackAnimUntil;
  const casting = time < u.castUntil;
  const pose = selectPose({
    arena: u.side === 'player',
    attacking,
    attackPhase: attacking ? 1 - (u.attackAnimUntil - time) / 0.32 : 0,
    casting,
    castPhase: casting ? 1 - (u.castUntil - time) / 0.55 : 0,
    stunned,
    knockedOut: u.dead && time - u.deathAt < 0.7,
    dying: u.dead && time - u.deathAt >= 0.7,
  });
  // Player art (arena-turned-180) faces right; enemy art (office-facing-left)
  // faces left. Flip only when the unit faces the other way.
  const flip = u.side === 'player' ? u.facing < 0 : u.facing > 0;
  const alpha = u.dead ? Math.max(0.25, 1 - (time - u.deathAt) * 0.5) : time < u.invulnUntil ? 0.75 + Math.sin(time * 18) * 0.2 : 1;
  // Cutout puppet: real turned-180 rig for the facing direction (handedness
  // preserved, no mirror flip). Falls back to pose sprites when not ready.
  let wk = arenaWalk.get(u.uid);
  if (!wk || time < wk.lastTime) {
    wk = { px: u.px, py: u.py, phase: 0, blend: 0, lastTime: time, distTotal: 0, attackUntilSeen: 0, attackStart: -9, hitUntilSeen: 0, hurtStart: -9 };
    arenaWalk.set(u.uid, wk);
  }
  const dist = Math.hypot(u.px - wk.px, u.py - wk.py);
  wk.phase += dist * 0.055;
  wk.distTotal += dist;
  if (u.attackAnimUntil > wk.attackUntilSeen) { wk.attackUntilSeen = u.attackAnimUntil; wk.attackStart = time; }
  if (u.hitFlashUntil > wk.hitUntilSeen) { wk.hitUntilSeen = u.hitFlashUntil; wk.hurtStart = time; }
  const walkTarget = !u.dead && dist > 0.4 && !attacking && !casting && !stunned ? 1 : 0;
  wk.blend += (walkTarget - wk.blend) * 0.18;
  wk.px = u.px; wk.py = u.py; wk.lastTime = time;
  const slug = HERO_SPRITE_FOLDER[u.heroId];
  // Frame-set heroes (hero #1): hand-drawn frames, walk driven by
  // distance travelled, direction-specific art, never mirrored.
  let frameDrew = false;
  if (hasHeroFrameSet(u.heroId) && !u.dead) {
    let fp: string | null = null;
    if (stunned) fp = heroFramePath(u.heroId, 'stun', Math.floor(time / 0.16) % 4 + 1);
    else if (time - wk.attackStart < 0.9) fp = heroFramePath(u.heroId, u.facing < 0 ? 'attack-l' : 'attack', Math.min(10, Math.floor((time - wk.attackStart) / 0.09) + 1));
    else if (time - wk.hurtStart < 0.48) fp = heroFramePath(u.heroId, 'hurt', Math.min(4, Math.floor((time - wk.hurtStart) / 0.12) + 1));
    else if (walkTarget > 0) fp = heroFramePath(u.heroId, u.facing > 0 ? 'walk-r' : 'walk-l', Math.floor(wk.distTotal / 14) % 8 + 1);
    else fp = heroFramePath(u.heroId, 'idle', (time % 3) > 2.8 ? 2 : 1);
    if (fp) frameDrew = drawSprite(ctx, fp, u.px, feetY, unitH, false, alpha);
  }
  const puppetDrew = frameDrew || (slug
    ? drawPuppet(ctx, slug, u.facing > 0 ? 'right' : 'left', u.px, feetY, unitH, {
        time,
        seed: u.uid * 1.37,
        moving: walkTarget > 0,
        walkPhase: wk.phase,
        walkBlend: wk.blend,
        attacking,
        attackPhase: attacking ? 1 - (u.attackAnimUntil - time) / 0.32 : 0,
        casting,
        castPhase: casting ? 1 - (u.castUntil - time) / 0.55 : 0,
        hit: time < u.hitFlashUntil ? Math.min(1, (u.hitFlashUntil - time) / 0.15) : 0,
        stunned,
        death: u.dead ? Math.min(1, (time - u.deathAt) / 0.5) : 0,
        flash: time < u.hitFlashUntil,
        alpha,
      })
    : false);
  let drew = puppetDrew;
  if (!drew) {
    drew = drawSprite(ctx, heroSpritePath(u.heroId, pose), u.px, feetY + bob, unitH, flip, alpha);
  }
  if (!drew) {
    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    drawHeroStandingAt(ctx, u.px, feetY + bob, unitH / 64, hero.appearance, time, {
      hpRatio: u.hp / u.maxHp,
      manaRatio: u.mana / 100,
      stacks: u.stacks,
      isAttacking: attacking,
      hitFlash: time < u.hitFlashUntil,
      dir: u.facing,
    } as any);
    ctx.restore();
  }
  if (time < u.hitFlashUntil && drew && !puppetDrew) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(u.px, feetY - unitH * 0.45, unitH * 0.3, unitH * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (u.dead) return;

  // HP + mana bars.
  const bw = unitH * 0.72;
  const bx = u.px - bw / 2;
  const by = feetY - unitH - 8;
  ctx.fillStyle = 'rgba(9,4,15,0.8)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
  ctx.fillStyle = u.side === 'player' ? '#34D399' : '#F87171';
  ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 5);
  if (u.shield > 0 && time < u.shieldUntil) {
    ctx.fillStyle = 'rgba(229,231,235,0.9)';
    ctx.fillRect(bx, by, bw * Math.min(1, u.shield / u.maxHp), 2);
  }
  ctx.fillStyle = 'rgba(9,4,15,0.8)';
  ctx.fillRect(bx - 1, by + 7, bw + 2, 4);
  ctx.fillStyle = '#60A5FA';
  ctx.fillRect(bx, by + 8, bw * (u.mana / 100), 2.5);
  if (u.mana >= 100) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 1, by + 7, bw + 2, 4);
  }
  // Stacks pips.
  if (u.stacks > 0 || u.empowered) {
    ctx.fillStyle = u.empowered ? '#FB923C' : '#FACC15';
    for (let i = 0; i < u.stacks; i++) {
      ctx.beginPath();
      ctx.arc(u.px - 10 + i * 5, by - 5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Skill name above caster.
  if (casting) {
    const name = getHeroLocalized(lang, hero).skillName;
    ctx.font = '800 12px "SVN-Retron2000", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(9,4,15,0.9)';
    ctx.strokeText(name, u.px, by - 12);
    ctx.fillStyle = '#FACC15';
    ctx.fillText(name, u.px, by - 12);
  }
  if (time < u.frozenUntil) {
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('❄', u.px, by - 10);
  } else if (stunned) {
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('💫', u.px, by - 10);
  }
}
