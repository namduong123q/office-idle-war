import {
  CountryId,
  EnemyType,
  HeroAppearance,
  Language,
  OwnedHero,
  PetId,
  RoomDef,
  RoomId,
  RoomState,
} from '../types/game';
import { HERO_BY_ID } from '../data/heroes';
import { ENEMY_BY_ID } from '../data/enemies';
import {
  getRoomName,
  getRoomSignLocalized,
  t,
} from '../utils/i18n';
import { ENEMY_SPRITE_FOLDER, HERO_SPRITE_FOLDER, PET_SPRITE_FOLDER, drawSprite, enemySpritePath, hasHeroFrameSet, heroFramePath, heroSpritePath, petSpritePath, resolveAvailablePose, selectPose } from './artManifest';
import { drawDirectionalCharacter, preloadRigs, RIG_ENABLED_FOLDERS, roomRigState } from './rig';

// Warm the rig cache so QA-enabled characters animate from the first frame.
preloadRigs(RIG_ENABLED_FOLDERS);
import { drawPuppet } from './puppet';
import { drawPetSpriteAt } from './pixelSprites';

// HP/mana/stack bars drawn above a sprite-art actor (procedural actors draw
// their own bars inside drawPixelChar/drawEnemy2D).
function drawActorBars(
  ctx: CanvasRenderingContext2D,
  x: number,
  baselineY: number,
  heightPx: number,
  hpRatio: number,
  manaRatio: number,
  stacks: number,
  isSpecialty: boolean
) {
  const topY = baselineY - heightPx - 8;
  if (isSpecialty) {
    drawOutlinedText(ctx, '★', x, topY - 4, '#FFD23F', '800 12px "SVN-Retron2000", sans-serif', 2.5);
  }
  if (hpRatio >= 1 && manaRatio <= 0.05 && stacks <= 0) return;
  const bw = 44;
  ctx.fillStyle = '#09040F';
  ctx.fillRect(x - bw / 2 - 1, topY, bw + 2, 10);
  ctx.fillStyle = hpRatio > 0.4 ? '#34C759' : '#E53935';
  ctx.fillRect(x - bw / 2, topY + 1, Math.round(bw * Math.max(0, hpRatio)), 5);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(x - bw / 2, topY + 7, Math.round(bw * Math.min(1, manaRatio)), 2);
  for (let i = 0; i < Math.min(5, stacks); i++) {
    ctx.fillStyle = '#FFB703';
    ctx.fillRect(x - bw / 2 + i * 9, topY + 11, 7, 3);
  }
}

// Frame-set hero one-shot cycle starts (attack/hurt), Canvas2D path.
const frameCycleStart = new Map<string, { attackUntilSeen: number; attackStart: number; hitUntilSeen: number; hurtStart: number }>();

export const ROOM_W = 460;
export const ROOM_H = 310;
export const ROOM_GAP = 14;
export const ROOM_STRIDE = ROOM_W + ROOM_GAP;

/* Room stage scale (single source of truth): fit one 460x310 room inside the stage in both dimensions, so a narrow or short stage never clips the room. The camera and the Pixi renderer must share this value, or the room drifts off-centre. */
export function roomStageScale(viewW: number, viewH: number): number {
  const heightScale = Math.max(1, viewH - 6) / ROOM_H;
  const widthScale = Math.max(1, viewW - 16) / ROOM_W;
  return Math.min(1.3, Math.max(0.2, Math.min(heightScale, widthScale)));
}
export const STAGE_BASELINE_Y = 279;
export const STAGE_STAFF_X = ROOM_W - 58;
// Room floor band (high diagonal view): wall above y=166, floor below,
// running unbroken to the bottom frame edge (y=310) — no front apron
// strip under a floor edge (Chu 4/12). depth 0 = back of floor (feet
// y 196), depth 1 = front (feet y 302); usable lanes clamp to
// 202.4 (back) .. 295.6 (front), stretched toward the viewer.
export const ROOM_FLOOR_BACK_Y = 196;
export const ROOM_FLOOR_SPAN = 106;
export function roomFloorY(depth: number): number {
  return ROOM_FLOOR_BACK_Y + Math.max(0.06, Math.min(0.94, depth)) * ROOM_FLOOR_SPAN;
}
export interface StageProjectile { id: string; x: number; y: number; dir: 1 | -1; speed: number; dmg: number; crit: boolean; kind: 'enemy' | 'staff'; targetId: string; roomIndex: number; color: string; }

export interface LiveStaffSim {
  heroId: string;
  roomId: RoomId;
  x: number; // local 36..424
  y: number; // local floor feet y (from depth)
  /** Floor depth 0 (back) .. 1 (front); drives y + draw order. */
  depth: number;
  homeDepth: number;
  homeX: number;
  vx: number;
  dir: 1 | -1;
  hp: number;
  maxHp: number;
  atk: number;
  rangePx: number;
  aspd: number;
  crit: number;
  critDmg: number;
  mana: number;
  stacks: number;
  empowered: boolean;
  lastHitAt: number;
  cooldown: number;
  knockedOut: boolean;
  isSacrifice: boolean;
  hitFlashUntil: number;
  attackAnimUntil: number;
  castUntil: number; // skill-cast pose window (art: skill-start/end)
  stunUntil: number;
  boundUntil: number; // red-tape bind: cannot attack, stacks frozen
  shield: number;
  shieldUntil: number;
  tauntUntil: number;
  buffAspdPct: number;
  buffUntil: number;
  manaGainMult: number;
  dmgTakenMult: number;
  healMult: number;
  skillDmgMult: number;
  patrolHomeX: number; // tank patrol anchor
}

export interface LiveEnemySim {
  uid: string;
  type: EnemyType;
  roomIndex: number;
  worldX: number; // 0 .. ROOMS.length * ROOM_STRIDE
  y: number;
  /** Floor depth 0 (back) .. 1 (front); drives y + draw order. */
  depth: number;
  lane: number;
  hp: number;
  maxHp: number;
  atk: number;
  speedPx: number;
  rangePx: number;
  cooldown: number;
  hitFlashUntil: number;
  attackAnimUntil: number;
  castUntil: number;
  dyingUntil: number; // death pose window before removal
  slowUntil: number;
  slowPct: number;
  stunUntil: number;
  burnUntil: number;
  burnDps: number;
  isBoss: boolean;
  isElite: boolean;
  gold: number; // gold awarded on kill (formula computed at spawn)
  mech: import('../utils/combat').EnemyMechanicState;
  tauntedBy: string | null; // heroId of taunting tank
}

export interface TrapSim {
  cooldown: number;
  triggerFlashUntil: number;
}

export interface RoomFloatText {
  worldX: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

export interface RoomFxRing {
  worldX: number;
  y: number;
  r: number;
  color: string;
  age: number;
}

export interface RoomHitbox {
  kind: 'staff' | 'trap' | 'locked_room';
  roomId: RoomId;
  roomIndex: number;
  heroId?: string;
  screenX: number;
  screenY: number;
  w: number;
  h: number;
}

function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  font = '800 13px "SVN-Retron2000", sans-serif',
  strokeWidth = 3.5,
  maxWidth?: number
) {
  ctx.font = font;
  // Retron2000 is much wider than the old condensed face — shrink to fit
  // fixed boards/plaques instead of spilling past their edges.
  if (maxWidth) {
    const w = ctx.measureText(text).width;
    if (w > maxWidth) {
      const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '13');
      const fitted = Math.max(7, Math.floor((size * maxWidth) / w));
      ctx.font = font.replace(/(\d+(?:\.\d+)?)px/, `${fitted}px`);
    }
  }
  ctx.textAlign = 'center';
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = '#09040F';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function drawPixelChar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  a: HeroAppearance,
  dir: 1 | -1,
  timeSec: number,
  opts: {
    hpRatio: number;
    manaRatio: number;
    stacks: number;
    isAttacking: boolean;
    hitFlash: boolean;
    knockedOut: boolean;
    isMoving: boolean;
    isSpecialty: boolean;
    view?: 'side' | 'front';
    country?: CountryId;
    role?: string;
  }
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(2.2, 2.2);

  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (opts.knockedOut) {
    ctx.rotate(-dir * 1.35);
    ctx.translate(0, -8);
  }

  const breath = opts.knockedOut ? 0 : Math.sin(timeSec * 3.5) * 1.2;
  const walkBob = opts.isMoving ? Math.abs(Math.sin(timeSec * 9)) * 3 : 0;
  const swing = opts.isMoving ? Math.sin(timeSec * 9) * 4 : 0;
  const lagHair = Math.sin((timeSec - 0.05) * (opts.isMoving ? 9 : 3.5)) * (opts.isMoving ? 3 : 1.2);
  const totalBob = Math.round(breath - walkBob);

  if (opts.stacks >= 4 && !opts.knockedOut) {
    ctx.strokeStyle = '#FFB703';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -20 - totalBob, 17, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.scale(opts.view === 'front' ? 1 : dir, 1);

  // Legs
  ctx.fillStyle = a.pants || '#1B142E';
  ctx.strokeStyle = '#09040F';
  ctx.lineWidth = 2;
  ctx.fillRect(-6 + swing * 0.5, -12 - totalBob, 4, 12);
  ctx.strokeRect(-6 + swing * 0.5, -12 - totalBob, 4, 12);
  ctx.fillRect(2 - swing * 0.5, -12 - totalBob, 4, 12);
  ctx.strokeRect(2 - swing * 0.5, -12 - totalBob, 4, 12);

  // Body / Shirt
  const shirtColor = opts.hitFlash ? '#FFFFFF' : a.shirt;
  ctx.fillStyle = shirtColor;
  ctx.beginPath();
  ctx.moveTo(-10, -12 - totalBob);
  ctx.lineTo(-8, -26 - totalBob);
  ctx.lineTo(8, -26 - totalBob);
  ctx.lineTo(10, -12 - totalBob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Distinct Props per Role / DeskItem
  const attackReach = opts.isAttacking ? 6 : 0;
  if (a.deskItem === 'shield' || opts.role === 'tank') {
    // Large steel shield (#38BDF8)
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(6 + attackReach, -28 - totalBob, 8, 18);
    ctx.strokeStyle = '#09040F';
    ctx.lineWidth = 2;
    ctx.strokeRect(6 + attackReach, -28 - totalBob, 8, 18);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(8 + attackReach, -25 - totalBob, 4, 12);
  } else if (a.deskItem === 'tea' || opts.role === 'support') {
    // Reception bell (#FFD23F) & pink hearts (#EC4899)
    ctx.fillStyle = '#FFD23F';
    ctx.fillRect(6 + attackReach, -22 - totalBob, 9, 8);
    ctx.strokeRect(6 + attackReach, -22 - totalBob, 9, 8);
    ctx.fillStyle = '#EC4899';
    const heartPulse = Math.sin(timeSec * 6) * 4;
    ctx.fillRect(10 + attackReach, -32 - totalBob + heartPulse, 5, 5);
  } else if (opts.role === 'assassin' || a.deskItem === 'blade') {
    // Giant Red Stamp (#DC2626)
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(6 + attackReach, -26 - totalBob, 9, 14);
    ctx.strokeRect(6 + attackReach, -26 - totalBob, 9, 14);
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(8 + attackReach, -30 - totalBob, 5, 5);
    ctx.strokeRect(8 + attackReach, -30 - totalBob, 5, 5);
  } else {
    // General weapon / tool
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(7 + attackReach, -24 - totalBob, 7, 6);
    ctx.strokeRect(7 + attackReach, -24 - totalBob, 7, 6);
  }

  // Head
  ctx.fillStyle = opts.hitFlash ? '#FFFFFF' : a.skin;
  ctx.fillRect(-9, -42 - totalBob, 18, 16);
  ctx.strokeRect(-9, -42 - totalBob, 18, 16);

  // Hair
  ctx.fillStyle = a.hair;
  ctx.fillRect(-10, -45 - totalBob, 20, 5);
  ctx.strokeRect(-10, -45 - totalBob, 20, 5);

  if (a.hat === 'crown') {
    ctx.fillStyle = '#FFD23F';
    ctx.fillRect(-7, -50 - totalBob, 14, 6);
    ctx.strokeRect(-7, -50 - totalBob, 14, 6);
  }

  // Eyes (side profile faces RIGHT; front view keeps both eyes)
  if (opts.view === 'front') {
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(-5, -37 - totalBob, 4, 4);
    ctx.fillRect(2, -37 - totalBob, 4, 4);
    ctx.fillStyle = '#09040F';
    ctx.fillRect(-3, -36 - totalBob, 2, 2);
    ctx.fillRect(3, -36 - totalBob, 2, 2);
  } else {
    ctx.fillStyle = a.hair;
    ctx.fillRect(-9, -42 - totalBob, 5, 11);
    ctx.fillStyle = opts.hitFlash ? '#FFFFFF' : a.skin;
    ctx.fillRect(8, -38 - totalBob, 3, 4);
    ctx.fillRect(-4, -38 - totalBob, 3, 4);
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(2, -37 - totalBob, 4, 4);
    ctx.fillStyle = '#09040F';
    ctx.fillRect(3, -36 - totalBob, 2, 2);
    ctx.fillRect(5, -31 - totalBob, 3, 2);
  }

  ctx.restore();

  // Specialty crown indicator + HP/Mana bar (still inside the character
  // transform so they track the character, not the room origin).
  if (opts.isSpecialty && !opts.knockedOut) {
    drawOutlinedText(ctx, '★', 0, -58 - totalBob, '#FFD23F', '800 12px "SVN-Retron2000", sans-serif', 2.5);
  }

  if (opts.hpRatio < 1 || opts.manaRatio > 0.05) {
    const bw = 32;
    ctx.fillStyle = '#09040F';
    ctx.fillRect(-bw / 2 - 1, -57 - totalBob, bw + 2, 8);
    ctx.fillStyle = opts.hpRatio > 0.4 ? '#34C759' : '#E53935';
    ctx.fillRect(-bw / 2, -56 - totalBob, Math.round(bw * Math.max(0, opts.hpRatio)), 4);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-bw / 2, -51 - totalBob, Math.round(bw * Math.min(1, opts.manaRatio)), 2);
    // Stack pips (up to 5)
    if (opts.stacks > 0) {
      for (let i = 0; i < Math.min(5, opts.stacks); i++) {
        ctx.fillStyle = '#FFB703';
        ctx.fillRect(-bw / 2 + i * 7, -48 - totalBob, 5, 2);
      }
    }
  }

  ctx.restore();
}

function drawEnemy2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  e: LiveEnemySim,
  suitColor: string,
  accentColor: string,
  timeSec: number,
  lang: Language,
  flip = false
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Match staff height (~110px): base art is ~52px tall at scale 1.
  const scale = (e.isBoss ? 1.34 : 1) * (e.isElite ? 1.25 : 1) * 2.0;
  ctx.scale(scale, scale);
  if (flip) ctx.scale(-1, 1);
  if (e.isElite) {
    ctx.strokeStyle = '#FFD23F';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -26, 17, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (e.mech?.stealthed) ctx.globalAlpha = 0.35;

  const bob = Math.abs(Math.sin(timeSec * 8 + x * 0.03)) * 3.5;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#09040F';
  ctx.lineWidth = 2;
  ctx.fillRect(-7, -13 - bob, 5, 13);
  ctx.strokeRect(-7, -13 - bob, 5, 13);
  ctx.fillRect(2, -13 - bob, 5, 13);
  ctx.strokeRect(2, -13 - bob, 5, 13);

  // Coat / Chassis
  ctx.fillStyle = timeSec < e.hitFlashUntil ? '#FFFFFF' : suitColor;
  ctx.fillRect(-10, -30 - bob, 20, 17);
  ctx.strokeRect(-10, -30 - bob, 20, 17);

  // Tie
  ctx.fillStyle = accentColor;
  ctx.fillRect(3, -29 - bob, 4, 11);

  // Head
  ctx.fillStyle = e.type === 'audit_robot' ? '#94A3B8' : '#E2E8F0';
  ctx.fillRect(-9, -46 - bob, 18, 16);
  ctx.strokeRect(-9, -46 - bob, 18, 16);

  // Evil red shades
  ctx.fillStyle = '#09040F';
  ctx.fillRect(0, -42 - bob, 9, 5);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(2, -41 - bob, 5, 2);
  ctx.fillStyle = e.type === 'audit_robot' ? '#94A3B8' : '#E2E8F0';
  ctx.fillRect(8, -37 - bob, 3, 4);

  // Tax Briefcase
  ctx.fillStyle = '#78350F';
  ctx.fillRect(9, -22 - bob, 10, 8);
  ctx.strokeRect(9, -22 - bob, 10, 8);

  if (e.stunUntil > timeSec) {
    drawOutlinedText(ctx, t(lang, 'stunFloat'), 0, -56 - bob, '#FFD23F', '800 11px "SVN-Retron2000", sans-serif', 2.5);
  } else if (e.burnUntil > timeSec) {
    drawOutlinedText(ctx, t(lang, 'burnFloat'), 0, -56 - bob, '#FF7A00', '800 11px "SVN-Retron2000", sans-serif', 2.5);
  }

  // HP Bar
  const bw = 34;
  ctx.fillStyle = '#09040F';
  ctx.fillRect(-bw / 2 - 1, -52 - bob, bw + 2, 6);
  ctx.fillStyle = '#E53935';
  ctx.fillRect(-bw / 2, -51 - bob, Math.round(bw * Math.max(0, e.hp / e.maxHp)), 4);

  ctx.restore();
}

function drawRoomBackgroundDecor(
  ctx: CanvasRenderingContext2D,
  def: RoomDef,
  roomState: RoomState,
  rx: number,
  ry: number,
  timeSec: number,
  lang: Language,
  country: CountryId,
  trapState?: TrapSim
): { trapBox: { x: number; y: number; w: number; h: number } } {
  const wallH = 166;
  const floorY = ry + wallH;
  const floorH = ROOM_H - wallH;

  // SCENIC OPEN ROOMS: Background changes dramatically per country!
  if (def.id === 'gate') {
    // GATE: outdoor yard in front of the company
    const sky = ctx.createLinearGradient(rx, ry, rx, floorY);
    sky.addColorStop(0, '#7DD3FC');
    sky.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = sky;
    ctx.fillRect(rx, ry, ROOM_W, wallH);

    // Company facade
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(rx + 18, ry + 34, ROOM_W - 36, wallH - 34);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(rx + 18, ry + 34, ROOM_W - 36, 10);
    // Windows and main door
    ctx.fillStyle = '#38BDF8';
    for (let w = 0; w < 6; w++) {
      ctx.fillRect(rx + 30 + w * (ROOM_W - 60) / 6, ry + 56, 30, 26);
      ctx.fillRect(rx + 30 + w * (ROOM_W - 60) / 6, ry + 94, 30, 26);
      ctx.fillStyle = '#334155';
      ctx.fillRect(rx + ROOM_W / 2 - 20, ry + wallH - 44, 40, 44);

    }
    // Pavement runs deep toward the viewer; the street is a thin ground
    // band flush with the bottom frame edge (no dark strip under the
    // pavement edge).
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(rx, floorY, ROOM_W, floorH - 12);
    ctx.fillStyle = '#475569';
    ctx.fillRect(rx, floorY + floorH - 12, ROOM_W, 12);
    ctx.fillStyle = '#F8FAFC';
    for (let d = 0; d < 7; d++) {
      ctx.fillRect(rx + 12 + d * (ROOM_W - 24) / 7, floorY + floorH - 8, 34, 3);
    }
    // Barrier post: base on the pavement back lane (202) + shadow
    ctx.fillStyle = 'rgba(5,2,10,0.34)';
    ctx.beginPath();
    ctx.ellipse(rx + ROOM_W - 103, ry + 204, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(rx + ROOM_W - 108, floorY + 6, 10, 30);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(rx + ROOM_W - 108, floorY + 6, 10, 5);
    for (let b = 0; b < 4; b++) {
      ctx.fillStyle = b % 2 ? '#F8FAFC' : '#DC2626';
      ctx.fillRect(rx + ROOM_W - 98 + b * 16, floorY + 12, 16, 6);
    }
    // Camera pole: base on the pavement back lane (202) + shadow
    const camX = rx + 26;
    ctx.fillStyle = 'rgba(5,2,10,0.34)';
    ctx.beginPath();
    ctx.ellipse(camX + 2, ry + 204, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(camX, ry + 52, 5, 150);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(camX - 3, ry + 44, 12, 9);
    ctx.fillStyle = Math.sin(timeSec * 4) > 0 ? '#EF4444' : '#7F1D1D';
    ctx.fillRect(camX + 7, ry + 46, 4, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(rx + 90, ry + 18, 10, 0, Math.PI * 2);
    ctx.arc(rx + 104, ry + 20, 8, 0, Math.PI * 2);
    ctx.arc(rx + ROOM_W - 90, ry + 16, 9, 0, Math.PI * 2);
    ctx.fill();

  } else if (country === 'japan') {  // JAPAN: Cherry Blossom Engawa Deck + Pagoda + Mt. Fuji

    const skyGrad = ctx.createLinearGradient(rx, ry, rx, ry + wallH);
    skyGrad.addColorStop(0, '#1E0E2B');
    skyGrad.addColorStop(0.7, '#4A153A');
    skyGrad.addColorStop(1, '#6B214B');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(rx, ry, ROOM_W, wallH);

    // Snowy Mt. Fuji in distance
    ctx.fillStyle = '#311440';
    ctx.beginPath();
    ctx.moveTo(rx + ROOM_W - 140, ry + wallH - 10);
    ctx.lineTo(rx + ROOM_W - 80, ry + 28);
    ctx.lineTo(rx + ROOM_W - 20, ry + wallH - 10);
    ctx.closePath();
    ctx.fill();
    // Fuji snowcap
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.moveTo(rx + ROOM_W - 95, ry + 56);
    ctx.lineTo(rx + ROOM_W - 80, ry + 28);
    ctx.lineTo(rx + ROOM_W - 65, ry + 56);
    ctx.lineTo(rx + ROOM_W - 74, ry + 50);
    ctx.lineTo(rx + ROOM_W - 86, ry + 53);
    ctx.closePath();
    ctx.fill();

    // Pagoda silhouette on left
    ctx.fillStyle = '#1D0C26';
    for (let p = 0; p < 3; p++) {
      const py = ry + 42 + p * 16;
      ctx.fillRect(rx + 28 - p * 3, py, 26 + p * 6, 6);
    }

    // Overhanging blooming cherry blossom branches with falling animated petals
    ctx.fillStyle = '#422415';
    ctx.fillRect(rx + ROOM_W - 130, ry + 8, 120, 8);
    ctx.fillStyle = '#F472B6';
    for (let f = 0; f < 22; f++) {
      const px = rx + ((ROOM_W - 40 + (f * 17) + Math.sin(timeSec * 2 + f) * 16) % ROOM_W);
      const py = ry + 12 + (((f * 14) + (timeSec * 35 * (0.6 + (f % 3) * 0.4))) % (wallH - 20));
      ctx.fillRect(px, py, 4, 3);
    }

    // Japanese Hinoki Wood Engawa Planks
    ctx.fillStyle = '#7C4927';
    ctx.fillRect(rx, floorY, ROOM_W, floorH);
    ctx.strokeStyle = '#4A2A14';
    ctx.lineWidth = 1.5;
    for (let py = floorY; py < ry + ROOM_H; py += 18) {
      ctx.beginPath();
      ctx.moveTo(rx, py);
      ctx.lineTo(rx + ROOM_W, py);
      ctx.stroke();
    }

    // Stone Lantern (Tōrō) on right edge with warm amber light
    const lanternX = rx + ROOM_W - 38;
    ctx.fillStyle = '#475569';
    ctx.fillRect(lanternX - 10, floorY + 12, 20, 24);
    ctx.fillStyle = '#FFD23F';
    ctx.fillRect(lanternX - 6, floorY + 16, 12, 10);
  } else if (country === 'vietnam') {
    // VIETNAM: Bamboo Pavilion over Emerald Rice Terraces & Misty Valley
    const skyGrad = ctx.createLinearGradient(rx, ry, rx, ry + wallH);
    skyGrad.addColorStop(0, '#0F1E24');
    skyGrad.addColorStop(0.6, '#183832');
    skyGrad.addColorStop(1, '#2D5943');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(rx, ry, ROOM_W, wallH);

    // Terraced rice valleys
    ctx.fillStyle = '#22543D';
    for (let t = 0; t < 4; t++) {
      ctx.beginPath();
      ctx.ellipse(rx + 110 + t * 75, ry + 80 + t * 20, 100, 24, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thatched bamboo roof eaves top
    ctx.fillStyle = '#855928';
    ctx.fillRect(rx, ry, ROOM_W, 14);
    // Hanging Silk Lanterns (red & gold)
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(rx + 60, ry + 36, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD23F';
    ctx.beginPath();
    ctx.arc(rx + ROOM_W - 60, ry + 36, 10, 0, Math.PI * 2);
    ctx.fill();

    // Bamboo Slat Floor
    ctx.fillStyle = '#8C6737';
    ctx.fillRect(rx, floorY, ROOM_W, floorH);
    ctx.strokeStyle = '#573D1E';
    ctx.lineWidth = 2;
    for (let bx = rx; bx < rx + ROOM_W; bx += 22) {
      ctx.beginPath();
      ctx.moveTo(bx, floorY);
      ctx.lineTo(bx, ry + ROOM_H);
      ctx.stroke();
    }
  } else if (country === 'usa') {
    // USA: Brick Rooftop Terrace overlooking Night Suspension Bridge & Skyscraper Skyline
    const skyGrad = ctx.createLinearGradient(rx, ry, rx, ry + wallH);
    skyGrad.addColorStop(0, '#0A0F1D');
    skyGrad.addColorStop(1, '#1A243D');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(rx, ry, ROOM_W, wallH);

    // Skyline skyscraper towers with illuminated window grids
    for (let b = 0; b < 6; b++) {
      const bx = rx + 30 + b * 68;
      const bh = 50 + (b % 3) * 35;
      ctx.fillStyle = '#111827';
      ctx.fillRect(bx, ry + wallH - bh, 54, bh);
      // Windows
      ctx.fillStyle = '#FFD23F';
      for (let wy = ry + wallH - bh + 8; wy < ry + wallH - 8; wy += 10) {
        ctx.fillRect(bx + 8, wy, 6, 4);
        ctx.fillRect(bx + 24, wy, 6, 4);
        ctx.fillRect(bx + 40, wy, 6, 4);
      }
    }

    // Warm string bulb festoons overhead
    ctx.strokeStyle = 'rgba(255, 183, 3, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx, ry + 12);
    ctx.quadraticCurveTo(rx + ROOM_W * 0.5, ry + 32, rx + ROOM_W, ry + 12);
    ctx.stroke();
    for (let bulb = 0; bulb < 9; bulb++) {
      const bx = rx + 35 + bulb * 46;
      ctx.fillStyle = '#FFD23F';
      ctx.fillRect(bx - 2, ry + 18 + Math.sin(bulb * 0.8) * 4, 5, 5);
    }

    // Weathered Red Rooftop Paver Tiles
    ctx.fillStyle = '#5A3127';
    ctx.fillRect(rx, floorY, ROOM_W, floorH);
    ctx.strokeStyle = '#381C15';
    ctx.lineWidth = 1.5;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        ctx.strokeRect(rx + c * (ROOM_W / 8), floorY + r * (floorH / 4), ROOM_W / 8, floorH / 4);
      }
    }
  } else if (country === 'korea') {
    // KOREA: Hanok Eaves & Twilight Neon Plaza (`카페`, `편의점`, `치킨`)
    const skyGrad = ctx.createLinearGradient(rx, ry, rx, ry + wallH);
    skyGrad.addColorStop(0, '#100720');
    skyGrad.addColorStop(1, '#251240');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(rx, ry, ROOM_W, wallH);

    // Hanok swooping tile roof on left
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(rx, ry + 20);
    ctx.quadraticCurveTo(rx + 90, ry + 15, rx + 120, ry + 34);
    ctx.lineTo(rx, ry + 42);
    ctx.closePath();
    ctx.fill();

    // Vibrant Korean neon store signs
    ctx.fillStyle = '#09040F';
    ctx.fillRect(rx + ROOM_W - 130, ry + 24, 46, 26);
    ctx.strokeStyle = '#1CCAD8';
    ctx.strokeRect(rx + ROOM_W - 130, ry + 24, 46, 26);
    drawOutlinedText(ctx, '카페', rx + ROOM_W - 107, ry + 42, '#38BDF8', '800 13px "SVN-Retron2000", sans-serif', 2, 42);

    ctx.fillStyle = '#09040F';
    ctx.fillRect(rx + ROOM_W - 74, ry + 24, 56, 26);
    ctx.strokeStyle = '#FB7185';
    ctx.strokeRect(rx + ROOM_W - 74, ry + 24, 56, 26);
    drawOutlinedText(ctx, '치킨', rx + ROOM_W - 46, ry + 42, '#FF8EC4', '800 13px "SVN-Retron2000", sans-serif', 2, 52);

    // Modern Seoul Pavement with yellow street line
    ctx.fillStyle = '#2B3342';
    ctx.fillRect(rx, floorY, ROOM_W, floorH);
    ctx.fillStyle = '#FFD23F';
    ctx.fillRect(rx, floorY + 12, ROOM_W, 4);
  } else if (country === 'china') {
    // CHINA: Misty Karst Limestone Peaks & Pagoda Pavilion with Waterfall
    const skyGrad = ctx.createLinearGradient(rx, ry, rx, ry + wallH);
    skyGrad.addColorStop(0, '#130B1E');
    skyGrad.addColorStop(1, '#2D1B3E');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(rx, ry, ROOM_W, wallH);

    // Karst peaks
    ctx.fillStyle = '#261F34';
    ctx.beginPath();
    ctx.moveTo(rx + 30, ry + wallH);
    ctx.lineTo(rx + 85, ry + 18);
    ctx.lineTo(rx + 140, ry + wallH);
    ctx.closePath();
    ctx.fill();

    // Plunging animated waterfall
    ctx.fillStyle = '#BAE6FD';
    const wfOffset = Math.sin(timeSec * 14) * 2;
    ctx.fillRect(rx + 170 + wfOffset, ry + 45, 8, wallH - 45);

    // Classical Chinese curved pagoda eaves overhead
    ctx.fillStyle = '#831843';
    ctx.fillRect(rx, ry, ROOM_W, 12);
    // Red hanging knot
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(rx + 50, ry + 12, 10, 16);
    ctx.fillRect(rx + ROOM_W - 50, ry + 12, 10, 16);

    // Imperial Marble Stone Floor
    ctx.fillStyle = '#3E374D';
    ctx.fillRect(rx, floorY, ROOM_W, floorH);
    ctx.strokeStyle = '#231F2E';
    ctx.lineWidth = 1.5;
    for (let c = 0; c < 8; c++) {
      ctx.strokeRect(rx + c * 57, floorY, 57, floorH);
    }
  } else if (country === 'brazil') {
    // BRAZIL: Tropical Beach Sunset & Palm Tree Boardwalk
    const skyGrad = ctx.createLinearGradient(rx, ry, rx, ry + wallH);
    skyGrad.addColorStop(0, '#2D0E42');
    skyGrad.addColorStop(0.5, '#B43516');
    skyGrad.addColorStop(1, '#FF7A00');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(rx, ry, ROOM_W, wallH);

    // Ocean horizon with animated wave crests
    ctx.fillStyle = '#0E7490';
    ctx.fillRect(rx, ry + wallH - 26, ROOM_W, 26);
    ctx.fillStyle = '#67E8F9';
    for (let w = 0; w < 6; w++) {
      const wx = rx + 20 + w * 76 + Math.sin(timeSec * 4 + w) * 12;
      ctx.fillRect(wx, ry + wallH - 18, 38, 3);
    }

    // Swaying coconut palm leaves in foreground
    ctx.fillStyle = '#15803D';
    for (let p = 0; p < 7; p++) {
      ctx.beginPath();
      ctx.ellipse(rx + 34 + p * 8, ry + 18, 22, 6, -0.4 + p * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Festival bunting flags
    for (let bf = 0; bf < 10; bf++) {
      ctx.fillStyle = bf % 3 === 0 ? '#10B981' : bf % 2 === 0 ? '#FFD23F' : '#3B82F6';
      ctx.beginPath();
      ctx.moveTo(rx + 24 + bf * 42, ry + 6);
      ctx.lineTo(rx + 36 + bf * 42, ry + 18);
      ctx.lineTo(rx + 12 + bf * 42, ry + 18);
      ctx.closePath();
      ctx.fill();
    }

    // Golden Brazilian Hardwood Boardwalk Planks
    ctx.fillStyle = '#8B5A2B';
    ctx.fillRect(rx, floorY, ROOM_W, floorH);
    ctx.strokeStyle = '#573618';
    ctx.lineWidth = 1.5;
    for (let py = floorY; py < ry + ROOM_H; py += 16) {
      ctx.beginPath();
      ctx.moveTo(rx, py);
      ctx.lineTo(rx + ROOM_W, py);
      ctx.stroke();
    }
  } else {
    // GLOBAL: Authentic Gothic Corporate Office Building Interior with Warm Cream Checkerboard & Teal Data Screens
    const wallGrad = ctx.createLinearGradient(rx, ry, rx, ry + wallH);
    wallGrad.addColorStop(0, '#1E1230');
    wallGrad.addColorStop(1, '#0D0617');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(rx, ry, ROOM_W, wallH);

    // Glowing Teal Data Screen Wall (right of the wall sign)
    ctx.fillStyle = '#071D2B';
    ctx.fillRect(rx + 330, ry + 32, 110, 55);
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rx + 330, ry + 32, 110, 55);
    ctx.fillStyle = '#2DD4BF';
    for (let c = 0; c < 4; c++) {
      ctx.fillRect(rx + 340 + c * 24, ry + 42 + Math.sin(timeSec * 3 + c) * 6, 16, 32);
    }

    // Warm Amber Pendant Lamps with Light Pools
    [0.3, 0.7].forEach((pt, pi) => {
      const lx = rx + ROOM_W * pt;
      const ly = ry + 24;
      ctx.fillStyle = '#09040F';
      ctx.fillRect(lx - 1.5, ry, 3, 24);
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.arc(lx, ly, 8, 0, Math.PI * 2);
      ctx.fill();

    });


  }
  if (def.id !== 'gate') {
    // One continuous floor plane from the wall base to the bottom
    // frame edge: plank rows widen toward the viewer and run past
    // the frame, so no floor edge or empty strip sits under the
    // standing area (docs/room-floor-wall.md).
    ctx.fillStyle = '#EFE3C8';
    ctx.fillRect(rx, floorY, ROOM_W, floorH);
    ctx.fillStyle = '#E9D8B0';
    ctx.fillRect(rx, ry + 188, ROOM_W, 27);
    ctx.fillRect(rx, ry + 247, ROOM_W, 37);
    ctx.fillStyle = '#D9C08F';
    for (let px = rx + 76; px < rx + ROOM_W; px += 76) ctx.fillRect(px, floorY + 6, 2, floorH - 12);
    for (const rowY of [188, 215, 247, 284]) ctx.fillRect(rx, ry + rowY, ROOM_W, 1.5);
    // Skirting board at the wall/floor junction.
    ctx.fillStyle = '#8A6D3B';
    ctx.fillRect(rx, floorY, ROOM_W, 3);
    // Floor furniture bases at the back lane (206) + contact shadows
    // (docs/room-floor-wall.md; mirrors roomArt.ts).
    const furnBaseY = ry + 206;
    const shadow = (cx: number, rxE: number) => {
      ctx.fillStyle = 'rgba(5,2,10,0.34)';
      ctx.beginPath();
      ctx.ellipse(cx, furnBaseY + 2, rxE, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    const lockerX = rx + 30;
    shadow(lockerX + 18, 24);
    ctx.fillStyle = '#5B7C99';
    ctx.fillRect(lockerX, furnBaseY - 88, 36, 88);
    ctx.strokeStyle = '#09040F';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lockerX, furnBaseY - 88, 36, 88);
    ctx.fillStyle = '#3D5A73';
    ctx.fillRect(lockerX + 6, furnBaseY - 80, 24, 3);
    ctx.fillRect(lockerX + 6, furnBaseY - 74, 24, 3);
    ctx.fillRect(lockerX + 27, furnBaseY - 52, 4, 12);
    const coolerX = rx + 122;
    shadow(coolerX + 13, 19);
    ctx.fillStyle = '#BFE8FF';
    ctx.fillRect(coolerX + 4, furnBaseY - 78, 18, 26);
    ctx.strokeRect(coolerX + 4, furnBaseY - 78, 18, 26);
    ctx.fillStyle = '#F2F2F2';
    ctx.fillRect(coolerX, furnBaseY - 52, 26, 52);
    ctx.strokeRect(coolerX, furnBaseY - 52, 26, 52);
    ctx.fillStyle = '#D92B2B';
    ctx.fillRect(coolerX + 5, furnBaseY - 44, 5, 5);
    ctx.fillStyle = '#2E7CD6';
    ctx.fillRect(coolerX + 16, furnBaseY - 44, 5, 5);
    const deskX = rx + 206;
    shadow(deskX + 46, 52);
    ctx.fillStyle = '#8A5A2B';
    ctx.fillRect(deskX, furnBaseY - 34, 92, 7);
    ctx.strokeRect(deskX, furnBaseY - 34, 92, 7);
    ctx.fillRect(deskX + 5, furnBaseY - 27, 6, 27);
    ctx.fillRect(deskX + 81, furnBaseY - 27, 6, 27);
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(deskX + 30, furnBaseY - 60, 34, 24);
    ctx.fillStyle = '#7DD3FC';
    ctx.fillRect(deskX + 33, furnBaseY - 57, 28, 18);
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(deskX + 44, furnBaseY - 36, 6, 3);
  }

  // Room partition wall: one clean, flat dark-wall strip. Each room paints
  // its side panel ROOM_GAP/2 past its own edge, so two neighbouring rooms
  // meet into a single seamless wall band — no pillar/bar pattern.
  ctx.fillStyle = '#050507';
  ctx.fillRect(rx - ROOM_GAP / 2, ry, 8 + ROOM_GAP / 2, ROOM_H);
  ctx.fillRect(rx + ROOM_W - 8, ry, 8 + ROOM_GAP / 2, ROOM_H);
  ctx.fillRect(rx - ROOM_GAP / 2, ry, ROOM_W + ROOM_GAP, 8);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(rx, ry, ROOM_W, ROOM_H);

  // Top Metal-Cornered Room Name Plaque
  const plaqueX = rx + ROOM_W / 2;
  const plaqueW = 160;
  const localizedTitle = `${def.order + 1}. ${getRoomName(lang, def.id, def.defaultName)}`.toUpperCase();
  ctx.fillStyle = '#221338';
  ctx.fillRect(plaqueX - plaqueW / 2, ry + 2, plaqueW, 20);
  ctx.strokeStyle = '#FFB703';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(plaqueX - plaqueW / 2, ry + 2, plaqueW, 20);
  drawOutlinedText(ctx, localizedTitle, plaqueX, ry + 16, '#FFD23F', '800 12px "SVN-Retron2000", sans-serif', 2.5, plaqueW - 10);

  // Humorous Wall Sign (localized!)
  const { signText, subSignText } = getRoomSignLocalized(lang, def.id, def.signText, def.subSignText);
  ctx.save();
  ctx.translate(rx + 92, ry + (def.id === 'gate' ? 140 : 56));
  ctx.rotate(-0.05);
  ctx.fillStyle = '#140A22';
  ctx.strokeStyle = '#09040F';
  ctx.lineWidth = 2.5;
  ctx.fillRect(-58, -20, 116, 40);
  ctx.strokeRect(-58, -20, 116, 40);
  ctx.fillStyle = def.accentColor;
  ctx.fillRect(-55, -17, 110, 16);
  drawOutlinedText(ctx, signText, 0, -5, '#FFFDF7', '800 11px "SVN-Retron2000", sans-serif', 2.5, 106);
  drawOutlinedText(ctx, subSignText, 0, 12, '#FFD23F', '800 10px "SVN-Retron2000", sans-serif', 2, 106);
  ctx.restore();

  // Signature Edge Functional Furniture Props (open central floor maintained!)
  const propX = rx + ROOM_W * 0.52;
  const propY = ry + 132;
  if (def.id === 'security') {
    // Security monitors & alarm beacon (wall mount above the frame)
    ctx.fillStyle = '#334155';
    ctx.fillRect(propX - 14, propY - 58, 28, 5);
    ctx.fillRect(propX - 4, propY - 54, 8, 8);
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#09040F';
    ctx.lineWidth = 2.5;
    ctx.fillRect(propX - 38, propY - 46, 76, 42);
    ctx.strokeRect(propX - 38, propY - 46, 76, 42);
    ctx.fillStyle = Math.sin(timeSec * 5) > 0 ? '#1CCAD8' : '#0EA5E9';
    ctx.fillRect(propX - 32, propY - 40, 28, 20);
    ctx.fillRect(propX + 4, propY - 40, 28, 20);
  } else if (def.id === 'it' || def.id === 'marketing') {
    // Server columns & neon chart screens (wall mount above frame)
    ctx.fillStyle = '#334155';
    ctx.fillRect(propX - 14, propY - 66, 28, 5);
    ctx.fillRect(propX - 4, propY - 62, 8, 8);
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#09040F';
    ctx.lineWidth = 2.5;
    ctx.fillRect(propX - 48, propY - 54, 96, 48);
    ctx.strokeRect(propX - 48, propY - 54, 96, 48);
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(propX - 40, propY - 22);
    ctx.lineTo(propX - 16, propY - 34 + Math.sin(timeSec * 3) * 4);
    ctx.lineTo(propX + 10, propY - 28);
    ctx.lineTo(propX + 40, propY - 46);
    ctx.stroke();
  } else if (def.id === 'director') {
    // Final room: the Boss sits behind the grand desk (background figure,
    // not playable). The room falls when its guards fall.
    const bossX = rx + ROOM_W - 90;
    const bossY = ry + 158; // chair base line; desk base = floor back lane 206
    // High-back chair
    ctx.fillStyle = '#4A1030';
    ctx.strokeStyle = '#09040F';
    ctx.lineWidth = 3;
    ctx.fillRect(bossX - 26, bossY - 66, 52, 66);
    ctx.strokeRect(bossX - 26, bossY - 66, 52, 66);
    // Shoulders + suit
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(bossX - 20, bossY - 32, 40, 30);
    ctx.strokeRect(bossX - 20, bossY - 32, 40, 30);
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(bossX - 3, bossY - 30, 6, 16);
    // Head
    ctx.fillStyle = '#F3C09A';
    ctx.beginPath();
    ctx.arc(bossX, bossY - 38, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crown
    ctx.fillStyle = '#FFD23F';
    ctx.beginPath();
    ctx.moveTo(bossX - 12, bossY - 48);
    ctx.lineTo(bossX - 12, bossY - 58);
    ctx.lineTo(bossX - 6, bossY - 51);
    ctx.lineTo(bossX, bossY - 60);
    ctx.lineTo(bossX + 6, bossY - 51);
    ctx.lineTo(bossX + 12, bossY - 58);
    ctx.lineTo(bossX + 12, bossY - 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Grand Treasury Vault & Walnut Desk (in front of the Boss);
    // desk base on the floor back lane (206), coins touch the top.
    ctx.fillStyle = 'rgba(5,2,10,0.34)';
    ctx.beginPath();
    ctx.ellipse(bossX, ry + 208, 54, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3B1E0D';
    ctx.strokeStyle = '#09040F';
    ctx.lineWidth = 3;
    ctx.fillRect(rx + ROOM_W - 138, ry + 146, 96, 60);
    ctx.strokeRect(rx + ROOM_W - 138, ry + 146, 96, 60);
    ctx.fillStyle = '#FFB703';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(rx + ROOM_W - 130 + i * 20, ry + 136, 16, 10);
      ctx.strokeRect(rx + ROOM_W - 130 + i * 20, ry + 136, 16, 10);
    }
  }

  // Animated Ambient Weather Particles
  if (country === 'japan') {
    // Drifting Sakura Blossom Petals!
    ctx.fillStyle = '#FBCFE8';
    for (let sp = 0; sp < 14; sp++) {
      const px = rx + ((sp * 34 + timeSec * 22) % ROOM_W);
      const py = ry + ((sp * 26 + timeSec * 32 + Math.sin(timeSec + sp) * 8) % ROOM_H);
      ctx.fillRect(px, py, 3, 2);
    }
  } else if (country === 'vietnam') {
    // Glowing Emerald Fireflies
    for (let ff = 0; ff < 8; ff++) {
      const fx = rx + 60 + ((ff * 44 + Math.sin(timeSec * 2 + ff) * 18) % (ROOM_W - 120));
      const fy = ry + 80 + ((ff * 28 + Math.cos(timeSec * 2 + ff) * 14) % 180);
      const glow = Math.sin(timeSec * 5 + ff) > 0.2;
      if (glow) {
        ctx.fillStyle = '#34D399';
        ctx.fillRect(fx, fy, 3, 3);
      }
    }
  }

  return { trapBox: { x: 0, y: 0, w: 0, h: 0 } }; // traps removed 2026-12-06; shape kept for the caller
}

export function renderHorizontalRooms(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  cameraX: number,
  roomsDef: RoomDef[],
  roomsState: RoomState[],
  ownedHeroes: Record<string, OwnedHero>,
  staffSims: LiveStaffSim[],
  enemySims: LiveEnemySim[],
  trapSims: Record<string, TrapSim>,
  floats: RoomFloatText[],
  rings: RoomFxRing[],
  projectiles: StageProjectile[],

  timeSec: number,
  activeRoomIndex: number,
  lang: Language = 'en',
  country: CountryId = 'global',
  petIds: PetId[] = []
): RoomHitbox[] {
  const hitboxes: RoomHitbox[] = [];

  // Deep obsidian-plum backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, viewH);
  bg.addColorStop(0, '#050507');
  bg.addColorStop(1, '#050507');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, viewH);

  const scale = roomStageScale(viewW, viewH);
  // Center vertically inside the free stage viewport between top and bottom bars.
  const topOffset = Math.max(0, Math.round((viewH - ROOM_H * scale) / 2));

  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-cameraX, topOffset / scale);

  const firstLockedIdx = roomsState.findIndex((r) => !r.unlocked);

  for (let i = 0; i < roomsDef.length; i++) {
    const def = roomsDef[i];
    const st = roomsState[i];
    const rx = i * ROOM_STRIDE + 18;
    const ry = 0;

    // Viewport culling
    const screenLeft = (rx - cameraX) * scale;
    const screenRight = screenLeft + ROOM_W * scale;
    if (screenRight < -80 || screenLeft > viewW + 80) continue;

    if (!st.unlocked) {
      // Shrouded locked wing: dimmed room silhouette (wall band, windows,
      // floor) so the stage reads as a real office wing, not a void.
      ctx.fillStyle = '#17102A';
      ctx.fillRect(rx, ry, ROOM_W, ROOM_H);
      ctx.fillStyle = '#1E1436';
      ctx.fillRect(rx, ry + 24, ROOM_W, 142);
      ctx.fillStyle = '#12081F';
      ctx.fillRect(rx, ry + 166, ROOM_W, ROOM_H - 166);
      ctx.fillStyle = 'rgba(56,189,248,0.10)';
      for (let wi = 0; wi < 3; wi++) {
        ctx.fillRect(rx + 36 + wi * 150, ry + 44, 96, 86);
      }
      ctx.strokeStyle = 'rgba(148,163,184,0.25)';
      ctx.lineWidth = 2;
      for (let wi = 0; wi < 3; wi++) {
        ctx.strokeRect(rx + 36 + wi * 150, ry + 44, 96, 86);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(rx + 60, ry + 233, 120, 46);
      ctx.fillRect(rx + ROOM_W - 190, ry + 233, 120, 46);
      ctx.strokeStyle = '#09040F';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx, ry, ROOM_W, ROOM_H);

      ctx.strokeStyle = 'rgba(100,116,139,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(rx + 18, ry + 18);
      ctx.lineTo(rx + ROOM_W - 18, ry + ROOM_H - 18);
      ctx.moveTo(rx + ROOM_W - 18, ry + 18);
      ctx.lineTo(rx + 18, ry + ROOM_H - 18);
      ctx.stroke();

      const isFrontier = i === firstLockedIdx;
      ctx.fillStyle = isFrontier ? '#2D1B46' : '#190E2A';
      ctx.strokeStyle = isFrontier ? '#FFB703' : '#09040F';
      ctx.lineWidth = 3;
      ctx.fillRect(rx + ROOM_W / 2 - 110, ry + ROOM_H / 2 - 42, 220, 84);
      ctx.strokeRect(rx + ROOM_W / 2 - 110, ry + ROOM_H / 2 - 42, 220, 84);

      drawOutlinedText(
        ctx,
        `${i + 1}. ${getRoomName(lang, def.id, def.defaultName).toUpperCase()}`,
        rx + ROOM_W / 2,
        ry + ROOM_H / 2 - 10,
        isFrontier ? '#FFD23F' : '#94A3B8',
        '800 18px "SVN-Retron2000", sans-serif',
        3.5,
        212
      );
      drawOutlinedText(
        ctx,
        isFrontier ? t(lang, 'tapToUnlock') : t(lang, 'lockedWing'),
        rx + ROOM_W / 2,
        ry + ROOM_H / 2 + 18,
        isFrontier ? '#34D399' : '#64748B',
        '800 13px "SVN-Retron2000", sans-serif',
        2.5,
        212
      );

      hitboxes.push({
        kind: 'locked_room',
        roomId: def.id,
        roomIndex: i,
        screenX: (rx - cameraX) * scale,
        screenY: topOffset,
        w: ROOM_W * scale,
        h: ROOM_H * scale,
      });
      continue;
    }

    drawRoomBackgroundDecor(
      ctx,
      def,
      st,
      rx,
      ry,
      timeSec,
      lang,
      country,
      trapSims[def.id]
    );

    // Floor lane guides: faint depth lines so floor positions read clearly.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,63,0.08)';
    ctx.lineWidth = 1.6;
    for (const d of [0.16, 0.36, 0.56, 0.76]) {
      const y = roomFloorY(d) + 4;
      ctx.beginPath();
      ctx.moveTo(rx + 8, y);
      ctx.lineTo(rx + ROOM_W - 8, y);
      ctx.stroke();
    }
    ctx.restore();

    if (i === activeRoomIndex) {
      ctx.strokeStyle = 'rgba(255, 183, 3, 0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx + 2, ry + 2, ROOM_W - 4, ROOM_H - 4);
    }

    // Draw Staff assigned to this room (depth-sorted with enemies).
    // The company gate is empty outdoor space: no staff, no enemies, no
    // projectiles are ever drawn there — only signage, the Campaign/Arena
    // entrance and the security camera.
    const isGate = def.id === 'gate';
    const roomStaff = isGate ? [] : staffSims.filter((s) => s.roomId === def.id);
    const roomEnemies = isGate ? [] : enemySims.filter((e) => e.roomIndex === i && e.hp > 0);

    type DrawActor = { y: number; draw: () => void };
    const actors: DrawActor[] = [];

    for (const s of roomStaff) {
      const heroDef = HERO_BY_ID[s.heroId];
      const owned = ownedHeroes[s.heroId];
      if (!heroDef) continue;
      const sx = rx + s.x;
      const feetY = ry + s.y;
      const isSpecialty = owned?.assignedRoomId === heroDef.specialtyRoom;
      actors.push({
        y: s.y,
        draw: () => {
          // Skeletal rig first (articulated limbs + expressions);
          // sprite poses remain the fallback for unrigged heroes.
          let drewRig = false;
          const rigFolder = HERO_SPRITE_FOLDER[s.heroId];
          if (rigFolder && RIG_ENABLED_FOLDERS.includes(rigFolder)) {
            const { heading, state: rigState } = roomRigState({
              isStaff: true,
              role: heroDef.role,
              x: sx,
              time: timeSec,
              vx: s.vx,
              dir: s.dir,
              knockedOut: s.knockedOut,
              stunned: timeSec < s.stunUntil || timeSec < s.boundUntil,
              casting: timeSec < s.castUntil,
              castUntil: s.castUntil,
              attacking: timeSec < s.attackAnimUntil,
              attackAnimUntil: s.attackAnimUntil,
              hitFlashUntil: s.hitFlashUntil,
              dyingUntil: s.knockedOut ? s.lastHitAt + 0.55 : 0,
              seed: (s.heroId.charCodeAt(0) ?? 0) * 1.37,
              castWindow: 0.45,
              attackWindow: 0.18,
              deathWindow: 0.55,
              hpRatio: Math.max(0, s.hp / s.maxHp),
            });
            // Contact shadow at the staff member's own floor lane.
            ctx.save();
            ctx.fillStyle = 'rgba(5,2,10,0.4)';
            ctx.beginPath();
            ctx.ellipse(sx, feetY + 3, 33, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            drewRig = drawDirectionalCharacter(ctx, rigFolder, heading, sx, feetY, 110, rigState);
          }
          if (drewRig) {
            drawActorBars(ctx, sx, feetY, 110, s.hp / s.maxHp, s.mana / 100, s.stacks, isSpecialty);
            return;
          }
          const slug = HERO_SPRITE_FOLDER[s.heroId];
          const pose = selectPose({
            knockedOut: s.knockedOut,
            stunned: timeSec < s.stunUntil || timeSec < s.boundUntil,
            casting: timeSec < s.castUntil,
            castPhase: 0.5,
            attacking: timeSec < s.attackAnimUntil,
            attackPhase: 0.5,
            arena: s.dir === 1,
          });
          const resolvedPose = resolveAvailablePose(slug, pose);
          const bobY = s.knockedOut ? 0 : Math.sin(timeSec * 2.1 + (s.heroId.charCodeAt(0) ?? 0)) * 1.4;
          const casting = timeSec < s.castUntil && !s.knockedOut;
          // Floor shadow at the staff member's floor point.
          ctx.save();
          ctx.fillStyle = 'rgba(5,2,10,0.4)';
          ctx.beginPath();
          ctx.ellipse(sx, feetY + 3, 33, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if (casting) {
            ctx.save();
            ctx.globalAlpha = 0.8 + Math.sin(timeSec * 18) * 0.15;
            ctx.strokeStyle = '#FFD23F';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(sx, feetY + 3, 46, 12, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          const movingStaff = Math.abs(s.vx) > 2 && !s.knockedOut;
          // Frame-set heroes (hero #1): hand-drawn frames, no puppet.
          let frameDrew = false;
          if (hasHeroFrameSet(s.heroId) && !s.knockedOut) {
            let ft = frameCycleStart.get(s.heroId);
            if (!ft) { ft = { attackUntilSeen: 0, attackStart: -9, hitUntilSeen: 0, hurtStart: -9 }; frameCycleStart.set(s.heroId, ft); }
            if (s.attackAnimUntil > ft.attackUntilSeen) { ft.attackUntilSeen = s.attackAnimUntil; ft.attackStart = timeSec; }
            if (s.hitFlashUntil > ft.hitUntilSeen) { ft.hitUntilSeen = s.hitFlashUntil; ft.hurtStart = timeSec; }
            let fp: string | null = null;
            if (timeSec < s.stunUntil || timeSec < s.boundUntil) fp = heroFramePath(s.heroId, 'stun', Math.floor(timeSec / 0.16) % 4 + 1);
            else if (timeSec - ft.attackStart < 0.9) fp = heroFramePath(s.heroId, s.dir < 0 ? 'attack-l' : 'attack', Math.min(10, Math.floor((timeSec - ft.attackStart) / 0.09) + 1));
            else if (timeSec - ft.hurtStart < 0.48) fp = heroFramePath(s.heroId, 'hurt', Math.min(4, Math.floor((timeSec - ft.hurtStart) / 0.12) + 1));
            else if (movingStaff) fp = heroFramePath(s.heroId, s.vx > 0 ? 'walk-r' : 'walk-l', Math.floor(timeSec / 0.14) % 8 + 1);
            else fp = heroFramePath(s.heroId, 'idle', (timeSec % 3) > 2.8 ? 2 : 1);
            if (fp) frameDrew = drawSprite(ctx, fp, sx, feetY, casting ? 133 : 124, false);
          }
          let drew = frameDrew || (slug
            ? drawPuppet(ctx, slug, s.dir === 1 ? 'right' : 'left', sx, feetY, casting ? 133 : 124, {
              time: timeSec,
              seed: (s.heroId.charCodeAt(0) ?? 0) * 1.37,
              moving: movingStaff,
              walkPhase: s.x * 0.055,
              walkBlend: movingStaff ? 1 : 0,
              attacking: timeSec < s.attackAnimUntil,
              attackPhase: Math.min(1, Math.max(0, 1 - (s.attackAnimUntil - timeSec) / 0.25)),
              casting,
              castPhase: Math.min(1, Math.max(0, 1 - (s.castUntil - timeSec) / 0.45)),
              hit: timeSec < s.hitFlashUntil ? Math.min(1, (s.hitFlashUntil - timeSec) / 0.15) : 0,
              stunned: timeSec < s.stunUntil || timeSec < s.boundUntil,
              death: s.knockedOut ? 1 : 0,
              flash: timeSec < s.hitFlashUntil,
              alpha: s.knockedOut ? 0.85 : 1,
            })
            : false);
          if (!drew && resolvedPose) {
            const isIdlePose =
              resolvedPose === 'arena-turned-180' ||
              resolvedPose === 'office-facing-left' ||
              resolvedPose === 'full-body';
            const flip = isIdlePose ? false : s.dir === 1;
            drew = drawSprite(ctx, heroSpritePath(s.heroId, resolvedPose), sx, feetY + bobY, casting ? 133 : 124, flip);
          }
          if (drew) {
            drawActorBars(ctx, sx, feetY, 124, s.hp / s.maxHp, s.mana / 100, s.stacks, isSpecialty);
          } else {
            drawPixelChar(ctx, sx, feetY, heroDef.appearance, s.dir, timeSec, {
              hpRatio: s.hp / s.maxHp,
              manaRatio: s.mana / 100,
              stacks: s.stacks,
              isAttacking: timeSec < s.attackAnimUntil,
              hitFlash: timeSec < s.hitFlashUntil,
              knockedOut: s.knockedOut,
              isMoving: Math.abs(s.vx) > 2,
              isSpecialty,
              country,
              role: heroDef.role,
            });
          }
          // Skill name pill above the caster: who casts what, at a glance.
          if (casting) {
            const label = (lang === 'vi' ? heroDef.skillNameVi : heroDef.skillName).toUpperCase();
            ctx.save();
            ctx.font = 'bold 12px sans-serif';
            const tw = ctx.measureText(label).width + 14;
            ctx.fillStyle = 'rgba(9,4,15,0.88)';
            ctx.strokeStyle = '#FFD23F';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(sx - tw / 2, feetY - 154, tw, 18, 9);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFD23F';
            ctx.textAlign = 'center';
            ctx.fillText(label, sx, feetY - 127);
            ctx.restore();
          }
        },
      });

      // Hitbox covers the full drawn character at its floor position.
      hitboxes.push({
        kind: 'staff',
        roomId: def.id,
        roomIndex: i,
        heroId: s.heroId,
        screenX: (sx - 26 - cameraX) * scale,
        screenY: topOffset + (s.y - 112) * scale,
        w: 52 * scale,
        h: 114 * scale,
      });
    }

    for (const e of roomEnemies) {
      const eDef = ENEMY_BY_ID[e.type];
      const feetY = ry + e.y;
      actors.push({
        y: e.y,
        draw: () => {
          const h = (e.isBoss ? 152 : 116) * (e.isElite ? 1.25 : 1);
          // Floor shadow at the enemy's floor point.
          ctx.save();
          ctx.fillStyle = 'rgba(5,2,10,0.4)';
          ctx.beginPath();
          ctx.ellipse(e.worldX + 18, feetY + 3, h * 0.3, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          const rigFolder = ENEMY_SPRITE_FOLDER[e.type];
          let drew = false;
          if (rigFolder) {
            // Enemies march until a defender is in range, then stand and
            // fight: mirror that here so the gait stops at contact.
            const nearestStaffDist = roomStaff
              .filter((s) => !s.knockedOut)
              .reduce((m, s) => Math.min(m, Math.abs(rx + s.x - (e.worldX + 18))), Infinity);
            const marching = nearestStaffDist > e.rangePx + 24;
            const { heading, state: rigState } = roomRigState({
              enemyType: e.type,
              isStaff: false,
              x: e.worldX + 18,
              time: timeSec,
              vx: marching ? e.speedPx : 0,
              dyingUntil: e.dyingUntil,
              stunned: timeSec < e.stunUntil,
              casting: timeSec < e.castUntil,
              castUntil: e.castUntil,
              attacking: timeSec < e.attackAnimUntil,
              attackAnimUntil: e.attackAnimUntil,
              hitFlashUntil: e.hitFlashUntil,
              seed: (e.uid.charCodeAt(1) ?? 0) * 1.37,
              castWindow: 0.4,
              attackWindow: 0.18,
              deathWindow: 0.5,
              hpRatio: Math.max(0, e.hp / e.maxHp),
            });
            drew = drawDirectionalCharacter(ctx, rigFolder, heading, e.worldX + 18, feetY, h, rigState);
          }
          if (!drew && rigFolder) {
            drew = drawPuppet(ctx, rigFolder, 'right', e.worldX + 18, feetY, h, {
              time: timeSec,
              seed: (e.type.charCodeAt(0) ?? 0) * 1.37,
              moving: e.hp > 0 && timeSec >= e.attackAnimUntil,
              walkPhase: e.worldX * 0.055,
              walkBlend: e.hp > 0 && timeSec >= e.attackAnimUntil ? 1 : 0,
              attacking: timeSec < e.attackAnimUntil,
              attackPhase: Math.min(1, Math.max(0, 1 - (e.attackAnimUntil - timeSec) / 0.25)),
              casting: timeSec < e.castUntil,
              castPhase: Math.min(1, Math.max(0, 1 - (e.castUntil - timeSec) / 0.45)),
              hit: timeSec < e.hitFlashUntil ? Math.min(1, (e.hitFlashUntil - timeSec) / 0.15) : 0,
              stunned: timeSec < e.stunUntil,
              death: e.dyingUntil > timeSec ? Math.min(1, Math.max(0, 1 - (e.dyingUntil - timeSec) / 0.55)) : e.hp <= 0 ? 1 : 0,
              flash: timeSec < e.hitFlashUntil,
            });
          }
          if (!drew) {
            const pose = selectPose({
              dying: e.dyingUntil > timeSec,
              stunned: timeSec < e.stunUntil,
              casting: timeSec < e.castUntil,
              attacking: timeSec < e.attackAnimUntil,
            });
            // Enemy art faces left; inspectors advance right toward staff.
            drew = drawSprite(ctx, enemySpritePath(e.type, pose), e.worldX + 18, feetY, h, true);
          }
          if (drew) {
            if (e.isElite) {
              ctx.strokeStyle = '#FFD23F';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(e.worldX + 18, feetY - h / 2, h * 0.34, h * 0.52, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            drawActorBars(ctx, e.worldX + 18, feetY, h, e.hp / e.maxHp, 0, 0, false);
          } else {
            drawEnemy2D(ctx, e.worldX + 18, feetY, e, eDef.suitColor, eDef.accentColor, timeSec, lang);
          }
        },
      });
    }

    // Painter's algorithm on the floor: back (small y) first, front last, so
    // a character in front occludes the one behind at overlapping positions.
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.draw();
    for (const p of projectiles) {
      if (isGate || p.roomIndex !== i) continue;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - p.dir * 12, p.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }

    // Equipped pets wander the reception floor (mascots; battle pets fight in
    // Campaign/Arena via BattleCanvas).
    if (def.id === 'reception' && st.unlocked && petIds.length > 0) {
      petIds.forEach((petId, pi) => {
        const wander = (Math.sin(timeSec * 0.32 + pi * 2.3) * 0.5 + 0.5);
        const px = rx + 70 + wander * (ROOM_W - 160);
        // Pets wander across floor depths, not along one line.
        const petY = roomFloorY(0.35 + 0.45 * (Math.sin(timeSec * 0.21 + pi * 1.7) * 0.5 + 0.5));
        // Contact shadow planted on the pet's floor lane (the hop lifts
        // the body only).
        ctx.save();
        ctx.fillStyle = 'rgba(5,2,10,0.4)';
        ctx.beginPath();
        ctx.ellipse(px, petY + 3, 20, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        const petPath = petSpritePath(petId, 'full-body');
        const drew = petPath ? drawSprite(ctx, petPath, px, petY - Math.abs(Math.sin(timeSec * 7 + pi * 2)) * 2.4, 60, wander < 0.5) : false;
        if (!drew) drawPetSpriteAt(ctx, px, petY, 1.6, petId, timeSec);
      });
    }
  }

  // Skill FX rings
  for (const rg of rings) {
    ctx.strokeStyle = rg.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(rg.worldX + 18, rg.y, rg.r, rg.r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Angular Floating Combat & Income Numbers
  for (const ft of floats) {
    drawOutlinedText(
      ctx,
      ft.text,
      ft.worldX + 18,
      ft.y,
      ft.color,
      '800 18px "SVN-Retron2000", sans-serif',
      3.5
    );
  }

  ctx.restore();

  // Foreground silhouette vignette framing
  ctx.fillStyle = 'rgba(9, 4, 15, 0.88)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(54, 0);
  ctx.lineTo(18, 42);
  ctx.lineTo(0, 74);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(viewW, 0);
  ctx.lineTo(viewW - 54, 0);
  ctx.lineTo(viewW - 18, 42);
  ctx.lineTo(viewW, 74);
  ctx.closePath();
  ctx.fill();

  return hitboxes;
}
