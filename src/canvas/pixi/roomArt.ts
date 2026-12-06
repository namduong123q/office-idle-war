// Room background art for the Pixi stage — a faithful port of the
// Canvas2D drawRoomBackgroundDecor (roomsRenderer.ts) to Pixi Graphics,
// restyled to the locked line standard: bold clean smooth outlines,
// flat colour, soft cel shadows (no wobbly ink).
//
// Layering inside one room (back -> front):
//   1 backdrop / scenic wall      4 furniture + trap + boss figure
//   2 floor + stage band          5 partition wall, plaque, wall sign
//   3 floor lane guides           6 animated decor (dynamic Graphics)
//   7 warm lamp light (additive glow sprites)
// Layers 1-5 are static and cached as one texture per room
// (cacheAsTexture) so a visible room costs ~1 draw call; layer 6 is a
// single Graphics redrawn per frame; actors live in the stage's sorted
// actor layer between 5 and 7.

import { Container, Graphics, Rectangle, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { CountryId, Language, RoomDef, RoomState } from '../../types/game';
import { getRoomName, getRoomSignLocalized, getTrapEffectLocalized, t } from '../../utils/i18n';
import { ROOM_GAP, ROOM_H, ROOM_W, STAGE_BASELINE_Y, roomFloorY } from '../roomsRenderer';
import { getTexture } from './atlas';

export const INK = 0x09040f;
// Floor/wall placement law: docs/room-floor-wall.md. Wall = y < 166,
// floor = y >= 166 running unbroken to the bottom frame edge (310);
// back-lane feet = 202.4, front-lane feet = 295.6. Static furniture
// renders behind actors, so its base sits at the back lane (206);
// the trap is a low front-lane floor device (base 279).
export const FURN_BASE_Y = 206;
export const TRAP_BOX = { x: 68, y: STAGE_BASELINE_Y - 36, w: 54, h: 36 };
// Tam an cho do hoa pixel moi: the code-drawn trap box and wall sign clash
// with the new photo backdrops, so their in-room art is hidden in EVERY room
// for now. The trap mechanism itself still runs and the room name plaque
// stays — only the drawings are skipped. Flip back to true when proper
// pixel art for traps/signs lands.
const SHOW_TRAP_SIGN_ART = false;
const WALL_H = 166;

// Gate street ambient tuning (logic units; photo frame 920x620 halved).
const GATE_WALK_SECONDS = 17; // walker: one slow pass in ~17 s
const GATE_WALKER_SCALE = 1.4; // walker drawn 1.4x taller than the raw pass
const GATE_WALK_SEGMENTS = 14; // ~14 zigzag segments on foot path
const GATE_WALK_ZIGZAG = 1.5; // ±3px in 920 frame = ±1.5 logic units
const GATE_WALK_DX = 109.5 - 73;
const GATE_WALK_DY = 169 - 233;
const GATE_WALK_LEN = Math.hypot(GATE_WALK_DX, GATE_WALK_DY);
const GATE_WALK_NX = -GATE_WALK_DY / GATE_WALK_LEN;
const GATE_WALK_NY = GATE_WALK_DX / GATE_WALK_LEN;
const GATE_WALK_POINTS = Array.from({ length: GATE_WALK_SEGMENTS + 1 }, (_, i) => {
  const frac = i / GATE_WALK_SEGMENTS;
  const off = i === 0 || i === GATE_WALK_SEGMENTS ? 0 : (i % 2 === 1 ? 1 : -1) * GATE_WALK_ZIGZAG;
  return {
    x: 73 + GATE_WALK_DX * frac + GATE_WALK_NX * off,
    y: 233 + GATE_WALK_DY * frac + GATE_WALK_NY * off,
  };
});

// Mosquito drift under the street lamp: per-midge sine frequencies/phases
// (continuous wander + flicker, computed from time only).
const GATE_MIDGES = [
  { fx: 0.9, fy: 1.3, gx: 2.7, gy: 3.1, fa: 2.1, px: 0.0, py: 1.7, qx: 2.9, qy: 0.4, pa: 0.8 },
  { fx: 1.1, fy: 0.8, gx: 3.3, gy: 2.3, fa: 1.7, px: 2.1, py: 0.5, qx: 1.2, qy: 2.6, pa: 2.4 },
  { fx: 0.7, fy: 1.6, gx: 2.1, gy: 2.9, fa: 2.6, px: 4.0, py: 3.3, qx: 0.7, qy: 1.9, pa: 4.1 },
  { fx: 1.4, fy: 1.0, gx: 3.9, gy: 1.8, fa: 1.3, px: 1.1, py: 2.2, qx: 3.8, qy: 0.9, pa: 3.5 },
  { fx: 1.0, fy: 1.2, gx: 2.4, gy: 3.6, fa: 1.9, px: 3.2, py: 4.4, qx: 2.0, qy: 3.1, pa: 1.6 },
  { fx: 0.8, fy: 1.5, gx: 3.0, gy: 2.6, fa: 2.3, px: 5.1, py: 0.9, qx: 1.6, qy: 2.2, pa: 0.3 },
  { fx: 1.3, fy: 0.9, gx: 2.2, gy: 3.4, fa: 1.5, px: 0.6, py: 5.3, qx: 3.1, qy: 1.1, pa: 2.9 },
  { fx: 1.6, fy: 1.1, gx: 3.6, gy: 2.0, fa: 2.8, px: 2.8, py: 1.4, qx: 0.4, qy: 3.7, pa: 5.2 },
  { fx: 0.6, fy: 1.8, gx: 2.8, gy: 3.0, fa: 1.1, px: 4.5, py: 2.7, qx: 2.4, qy: 0.2, pa: 1.9 },
  { fx: 1.2, fy: 1.4, gx: 3.2, gy: 2.4, fa: 2.0, px: 1.9, py: 4.1, qx: 3.5, qy: 2.9, pa: 3.3 },
  { fx: 1.5, fy: 0.7, gx: 2.5, gy: 3.8, fa: 2.5, px: 3.7, py: 0.2, qx: 1.0, qy: 4.2, pa: 4.6 },
  { fx: 0.95, fy: 1.05, gx: 3.4, gy: 2.8, fa: 1.65, px: 5.6, py: 3.8, qx: 2.2, qy: 1.5, pa: 5.8 },
];

// Security room props sheet (1376x768) & stepped ~5fps dynamic config.
const SECURITY_MON_COLS = [40, 258, 478, 697, 914, 1134] as const;
const SECURITY_MON_ROWS = [
  { y: 42, h: 224 }, // y 42..265
  { y: 309, h: 216 }, // y 309..524
] as const;
const SECURITY_MON_W = 202;
const SECURITY_LAMP_COLS = [54, 220, 381, 553, 721, 887, 1053, 1220] as const;
const SECURITY_LAMP_Y = 588;
const SECURITY_LAMP_W = 97;
const SECURITY_LAMP_H = 130; // y 588..717
// Single TV overlay covering the empty two-tier shelf block on the right
// side of the monitor cabinet in the photo backdrop, measured on the photo:
// px x 250..394, y 188..340 (photo frame 920x620 halved -> 460x310 logic).
const SECURITY_TV_RECT = { x: 125, y: 94, w: 72, h: 76 } as const;
// Monitor sheet frames: 0 = dark/off screen, 1 = green patrol screen,
// 2 = WARNING bright, 3 = WARNING dim.
const SECURITY_MON_DARK = 0;
const SECURITY_MON_GREEN = 1;
const SECURITY_MON_WARNING_BRIGHT = 2;
const SECURITY_MON_WARNING_DIM = 3;
// Alarm lamp sheet frames: 0 = darkest (unlit); the lit cycle used on alert.
const SECURITY_LAMP_DARK = 0;
const SECURITY_LAMP_LIT_SEQ = [1, 2, 3, 2] as const;
// One alarm lamp only, sitting on top of the desk monitor in the photo
// backdrop: the monitor's top edge is at photo y ~275 and its centre at
// photo x ~443 (halved -> logic y 138, x 222). The sprite anchors by its
// bottom-centre, so its base rests exactly on that top edge.
const SECURITY_ALARM_LAMPS = [
  { x: 222, y: 138, w: 15, h: 19, phase: 0 },
] as const;

// Reception room: receptionist blink sheet (1264x377 = four 316x377 frames
// side by side, bottoms aligned). Each frame is the FULL standing figure;
// the lower body is hidden for real by the desk-front strip drawn over it
// (see buildReceptionScenic), not by cropping the sprite at the waist.
const RECEPTIONIST_FRAME_W = 316;
const RECEPTIONIST_FRAME_H = 377;
// Placement behind the desk in the photo backdrop (photo frame 920x620
// halved -> 460x310 logic): the desk sits on the right side of the room;
// the figure's feet (frame bottom) rest at logic y 210, behind the desk,
// so the desk surface and front occlude everything below them.
const RECEPTIONIST_POS = { cx: 308, baseY: 210 } as const;
const RECEPTIONIST_H = 82; // display height (logic units)
const RECEPTIONIST_W = Math.round(RECEPTIONIST_H * (RECEPTIONIST_FRAME_W / RECEPTIONIST_FRAME_H)); // ~69, keeps the 316:377 ratio
// Desk-front occluder: a slice of the backdrop photo itself (photo rows
// 356-470 of the 920x620 backdrop -> logic x 0, y 178, size 460x57),
// drawn AFTER the receptionist so the desk genuinely covers his lower body.
// The strip starts exactly at the desk surface line: starting it higher
// (row 352) left a sliver of wall between his body and the desk surface,
// which made him look like he was floating behind the desk.
const RECEPTION_DESK_FRONT_POS = { x: 0, y: 178 } as const;
const RECEPTION_DESK_FRONT_W = 460;
const RECEPTION_DESK_FRONT_H = 57;
// Blink cycle on the ~5fps step clock: 22 steps ~= 4.4 s, eyes open (f0)
// except a 3-step blink f1 -> f2 -> f1 closing the cycle.
const RECEPTIONIST_BLINK_CYCLE = 22;

// Sales room: two staff blink sheets (2480x560 = four 620x560 frames side
// by side) + a desk-front occluder, following the reception pattern: both
// staff sit at their desks in the photo backdrop and the desk-front strip
// drawn over them hides their lower bodies for real.
const SALES_FRAME_W = 620;
const SALES_FRAME_H = 560;
// Placement in the photo backdrop (photo frame 920x620 halved -> 460x310
// logic): the man sits at the left desk, the woman at the right desk;
// each frame's bottom rests at its baseY, behind the desks.
const SALES_MALE_POS = { cx: 93, baseY: 195 } as const;
const SALES_MALE_H = 86; // display height (logic units)
const SALES_MALE_W = Math.round(SALES_MALE_H * (SALES_FRAME_W / SALES_FRAME_H)); // ~95, keeps the 620:560 ratio
const SALES_FEMALE_POS = { cx: 354, baseY: 159 } as const;
const SALES_FEMALE_H = 50; // display height (logic units)
const SALES_FEMALE_W = Math.round(SALES_FEMALE_H * (SALES_FRAME_W / SALES_FRAME_H)); // ~55, keeps the 620:560 ratio
// Desk-front occluder: a slice of the backdrop photo itself (photo x
// 108-865, y 328-442 of the 920x620 backdrop -> logic x 54, y 164, size
// 378x57), drawn AFTER both staff sprites so the desks genuinely cover
// their lower bodies.
const SALES_DESK_FRONT_POS = { x: 91, y: 161 } as const;
const SALES_DESK_FRONT_W = 342;
const SALES_DESK_FRONT_H = 60;
// Blink cycle on the ~5fps step clock: same 22-step cycle as reception
// (~4.4 s); the woman runs 11 steps out of phase with the man so the two
// never blink in sync.
const SALES_BLINK_CYCLE = 22;
const SALES_FEMALE_BLINK_PHASE = 11;

// Accounting room: chief accountant blink sheet (2240x1120 = four 560x1120
// frames side by side) + a desk-front occluder, following the reception
// pattern: the accountant sits at his desk in the photo backdrop and the
// desk-front strip drawn over him hides his lower body for real.
// NOTE: this room has no original with-people photo in the source set, so
// the anchor below is placed from the desk landmarks (hands resting on the
// desk surface, head height like the HR room) — it is NOT dot-verified
// against an original photo.
const ACCOUNTING_FRAME_W = 560;
const ACCOUNTING_FRAME_H = 1120;
const ACCOUNTING_STAFF_POS = { cx: 225, baseY: 227 } as const;
const ACCOUNTING_STAFF_H = 101; // display height (logic units)
const ACCOUNTING_STAFF_W = Math.round(ACCOUNTING_STAFF_H * (ACCOUNTING_FRAME_W / ACCOUNTING_FRAME_H)); // ~51, keeps the 560:1120 ratio
// Desk-front occluder: a slice of the backdrop photo itself (photo x
// 340-560, y 392-566 of the 920x620 backdrop -> logic x 170, y 196, size
// 110x87), drawn AFTER the accountant so the desk genuinely covers his
// lower body.
const ACCOUNTING_DESK_FRONT_POS = { x: 170, y: 196 } as const;
const ACCOUNTING_DESK_FRONT_W = 110;
const ACCOUNTING_DESK_FRONT_H = 87;
// Blink cycle on the ~5fps step clock: same 22-step cycle as reception
// (~4.4 s); the room phase offset from the graphics guide is 950 ms,
// i.e. ~5 steps at 200 ms/step, so this room never blinks in sync with
// the others.
const ACCOUNTING_BLINK_CYCLE = 22;
const ACCOUNTING_BLINK_PHASE = 5;

// HR room: staffer blink sheet (3200x800 = four 800x800 frames side by
// side) + a counter-front occluder, following the reception pattern: the
// staffer stands behind the counter in the photo backdrop and the
// counter-front strip drawn over her hides her lower body for real.
// Anchor dot-verified against the original with-people photo (5 dots on
// the figure outline, 0.0px residual after anchoring the head top).
const HR_FRAME_W = 800;
const HR_FRAME_H = 800;
const HR_STAFF_POS = { cx: 386, baseY: 184 } as const;
const HR_STAFF_H = 52; // display height (logic units)
const HR_STAFF_W = Math.round(HR_STAFF_H * (HR_FRAME_W / HR_FRAME_H)); // 52, keeps the 800:800 ratio
// Counter-front occluder: a slice of the backdrop photo itself (photo x
// 590-920, y 380-480 of the 920x620 backdrop -> logic x 295, y 190, size
// 165x50), drawn AFTER the staffer so the counter genuinely covers her
// lower body.
const HR_DESK_FRONT_POS = { x: 295, y: 190 } as const;
const HR_DESK_FRONT_W = 165;
const HR_DESK_FRONT_H = 50;
// Blink cycle on the ~5fps step clock: same 22-step cycle as reception
// (~4.4 s); the room phase offset from the graphics guide is 2100 ms,
// i.e. ~11 steps at 200 ms/step.
const HR_BLINK_CYCLE = 22;
const HR_BLINK_PHASE = 11;

// IT room: two engineer blink sheets (960x360 = four 240x360 frames side
// by side), following the sales pattern (two staff, one blink helper).
// Both engineers sit IN FRONT of their desks in the photo backdrop, so
// there is no desk-front occluder in this room. Anchors dot-verified
// against the original with-people photo (engineer 1 max 3.6px;
// engineer 2 up to 8.5px at the right edge / 10.8px at the chair foot —
// noted, accepted). Engineer 1 faces away from camera: his 4 frames are
// intentionally identical (no eyes visible, per the graphics guide), so
// his sprite simply never changes.
const IT_FRAME_W = 240;
const IT_FRAME_H = 360;
const IT_ENG1_POS = { cx: 283, baseY: 252 } as const;
const IT_ENG1_H = 137; // display height (logic units)
const IT_ENG1_W = Math.round(IT_ENG1_H * (IT_FRAME_W / IT_FRAME_H)); // ~91, keeps the 240:360 ratio
const IT_ENG2_POS = { cx: 372, baseY: 260 } as const;
const IT_ENG2_H = 145; // display height (logic units)
const IT_ENG2_W = Math.round(IT_ENG2_H * (IT_FRAME_W / IT_FRAME_H)); // ~97, keeps the 240:360 ratio
// Blink cycle on the ~5fps step clock: same 22-step cycle as reception
// (~4.4 s); the room phase offset from the graphics guide is 2750 ms,
// i.e. ~14 steps at 200 ms/step; engineer 2 runs 11 steps further out of
// phase so the two never blink in sync.
const IT_BLINK_CYCLE = 22;
const IT_BLINK_PHASE = 14;
const IT_ENG2_BLINK_PHASE = 25;

// Marketing room: three staff blink sheets (1024x320 = four 256x320
// frames side by side) + a meeting-table front occluder, following the
// sales pattern. The man and the woman sit at the meeting table and the
// table-front strip drawn over them hides their lower bodies; the third
// staffer (back to camera) sits at the right, clear of the strip, with
// no occluder. Anchors dot-verified against the original with-people
// photo (man/woman max 2px, right staffer max 4px matched on the
// shoulders). The right staffer's 4 frames are intentionally identical
// (held pose, per the graphics guide).
const MKT_FRAME_W = 256;
const MKT_FRAME_H = 320;
const MKT_MALE_POS = { cx: 107, baseY: 172 } as const;
const MKT_MALE_H = 71; // display height (logic units)
const MKT_MALE_W = Math.round(MKT_MALE_H * (MKT_FRAME_W / MKT_FRAME_H)); // ~57, keeps the 256:320 ratio
const MKT_FEMALE_POS = { cx: 216, baseY: 206 } as const;
const MKT_FEMALE_H = 108; // display height (logic units)
const MKT_FEMALE_W = Math.round(MKT_FEMALE_H * (MKT_FRAME_W / MKT_FRAME_H)); // ~86, keeps the 256:320 ratio
const MKT_RIGHT_POS = { cx: 369, baseY: 191 } as const;
const MKT_RIGHT_H = 83; // display height (logic units)
const MKT_RIGHT_W = Math.round(MKT_RIGHT_H * (MKT_FRAME_W / MKT_FRAME_H)); // ~66, keeps the 256:320 ratio
// Meeting-table front occluder: a slice of the backdrop photo itself
// (photo x 100-360, y 266-430 of the 920x620 backdrop -> logic x 50,
// y 133, size 130x82), drawn AFTER the staff sprites so the table
// genuinely covers the seated pair's lower bodies.
const MKT_DESK_FRONT_POS = { x: 50, y: 133 } as const;
const MKT_DESK_FRONT_W = 130;
const MKT_DESK_FRONT_H = 82;
// Blink cycle on the ~5fps step clock: same 22-step cycle as reception
// (~4.4 s); the room phase offset from the graphics guide is 1650 ms,
// i.e. ~8 steps at 200 ms/step; the woman runs 11 steps further out of
// phase so the two never blink in sync.
const MKT_BLINK_CYCLE = 22;
const MKT_BLINK_PHASE = 8;
const MKT_FEMALE_BLINK_PHASE = 19;

// Pantry room: one staffer blink sheet (2240x1120 = four 560x1120 frames
// side by side), following the reception pattern but with NO occluder:
// the staffer sits full-body in front of the round table in the photo
// backdrop. Anchor dot-verified against the original with-people photo
// (max 6.1px at the head top). The graphics guide gives no phaseOffsetMs
// for this room ("offset freely"), so the blink runs on the shared
// clock like the receptionist.
const PANTRY_FRAME_W = 560;
const PANTRY_FRAME_H = 1120;
const PANTRY_STAFF_POS = { cx: 346, baseY: 239 } as const;
const PANTRY_STAFF_H = 151; // display height (logic units)
const PANTRY_STAFF_W = Math.round(PANTRY_STAFF_H * (PANTRY_FRAME_W / PANTRY_FRAME_H)); // ~76, keeps the 560:1120 ratio
const PANTRY_BLINK_CYCLE = 22;

// Vice Director room: blink sheet (2240x1120 = four 560x1120 frames side
// by side) + a desk-front occluder, following the reception pattern: he
// sits at his desk in the photo backdrop and the desk-front strip drawn
// over him hides his lower body for real.
// NOTE: this room has no original with-people photo in the source set
// (the silver-haired BOSS photo belongs to the Director room), so the
// anchor below is placed from the desk landmarks and the head size of
// the matching close-up frame style — it is NOT dot-verified.
const VICE_FRAME_W = 560;
const VICE_FRAME_H = 1120;
const VICE_STAFF_POS = { cx: 230, baseY: 198 } as const;
const VICE_STAFF_H = 105; // display height (logic units)
const VICE_STAFF_W = Math.round(VICE_STAFF_H * (VICE_FRAME_W / VICE_FRAME_H)); // ~53, keeps the 560:1120 ratio
// Desk-front occluder: a slice of the backdrop photo itself (photo x
// 270-650, y 400-506 of the 920x620 backdrop -> logic x 135, y 200, size
// 190x53), drawn AFTER him so the desk genuinely covers his lower body.
const VICE_DESK_FRONT_POS = { x: 135, y: 200 } as const;
const VICE_DESK_FRONT_W = 190;
const VICE_DESK_FRONT_H = 53;
// Blink cycle on the ~5fps step clock: same 22-step cycle as reception
// (~4.4 s); the room phase offset from the graphics guide is 3800 ms,
// i.e. exactly 19 steps at 200 ms/step.
const VICE_BLINK_CYCLE = 22;
const VICE_BLINK_PHASE = 19;

// Director room: blink sheet (2240x1120 = four 560x1120 frames side by
// side) + a desk-front occluder, following the reception pattern: the
// CEO sits at his desk in the photo backdrop and the desk-front strip
// drawn over him hides his lower body for real. Anchor dot-verified
// against the original with-people photo (head top 0px, hand 4.1px,
// left edge 4.2px; right edge 12.2px — that dot lands on the leather
// chair edge inside the frame, not on the body, noted and accepted).
const DIRECTOR_FRAME_W = 560;
const DIRECTOR_FRAME_H = 1120;
const DIRECTOR_STAFF_POS = { cx: 235, baseY: 186 } as const;
const DIRECTOR_STAFF_H = 127; // display height (logic units)
const DIRECTOR_STAFF_W = Math.round(DIRECTOR_STAFF_H * (DIRECTOR_FRAME_W / DIRECTOR_FRAME_H)); // ~64, keeps the 560:1120 ratio
// Desk-front occluder: a slice of the backdrop photo itself (photo x
// 280-610, y 386-506 of the 920x620 backdrop -> logic x 140, y 193, size
// 165x60), drawn AFTER him so the desk genuinely covers his lower body.
const DIRECTOR_DESK_FRONT_POS = { x: 140, y: 193 } as const;
const DIRECTOR_DESK_FRONT_W = 165;
const DIRECTOR_DESK_FRONT_H = 60;
// Blink cycle on the ~5fps step clock: same 22-step cycle as reception
// (~4.4 s); the room phase offset from the graphics guide is 4400 ms,
// i.e. exactly one full 22-step cycle, so it lands back on phase 0.
const DIRECTOR_BLINK_CYCLE = 22;
const DIRECTOR_BLINK_PHASE = 22;

function sliceSheetRect(sheet: Texture, x: number, y: number, w: number, h: number): Texture {
  const sw = Math.max(1, sheet.width);
  const sh = Math.max(1, sheet.height);
  const cx = Math.max(0, Math.min(sw - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(sh - 1, Math.round(y)));
  const cw = Math.max(1, Math.min(sw - cx, Math.round(w)));
  const ch = Math.max(1, Math.min(sh - cy, Math.round(h)));
  return new Texture({ source: sheet.source, frame: new Rectangle(cx, cy, cw, ch) });
}

/** Elliptical contact shadow under a floor object's base. */
function contactShadow(g: Graphics, cx: number, baseY: number, rx: number): void {
  g.ellipse(cx, baseY + 2, rx * 1.3, 6).fill({ color: 0x05020a, alpha: 0.16 });
  g.ellipse(cx, baseY + 2, rx, 4.5).fill({ color: 0x05020a, alpha: 0.34 });
}

function hex(css: string): number {
  const n = parseInt(css.replace('#', ''), 16);
  return Number.isNaN(n) ? 0x000000 : n;
}

function lerpColor(a: number, b: number, k: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return (r << 16) | (g << 8) | bl;
}

/** Flat cel vertical gradient (banded, matches the flat-colour standard). */
function vgrad(g: Graphics, x: number, y: number, w: number, h: number, top: string, bottom: string, steps = 14): void {
  const c1 = hex(top), c2 = hex(bottom);
  const bandH = h / steps;
  for (let i = 0; i < steps; i++) {
    g.rect(x, y + i * bandH, w, bandH + 1).fill(lerpColor(c1, c2, i / (steps - 1)));
  }
}

function box(g: Graphics, x: number, y: number, w: number, h: number, fill: number, strokeW = 0, r = 0): void {
  if (r > 0) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
  g.fill(fill);
  if (strokeW > 0) g.stroke({ width: strokeW, color: INK });
}

function makeText(
  str: string,
  size: number,
  fill: number,
  strokeW: number,
  maxWidth?: number
): Text {
  const style = new TextStyle({
    fontFamily: '"SVN-Retron2000", sans-serif',
    fontSize: size,
    fontWeight: '800',
    fill,
    stroke: { color: INK, width: strokeW },
    align: 'center',
  });
  const text = new Text({ text: str, style });
  text.anchor.set(0.5, 0.5);
  if (maxWidth && text.width > maxWidth) {
    const fitted = Math.max(7, Math.floor((size * maxWidth) / text.width));
    style.fontSize = fitted;
  }
  return text;
}

export interface RoomArt {
  container: Container;
  /** Warm lamp glow points (room-local); the stage renders the glows. */
  lampPoints: { x: number; y: number }[];
  /**
   * Per-frame animated decor + trap flash + active-room highlight,
   * drawn into the stage's shared dynamic Graphics at world offset ox
   * (one Graphics for all rooms = one draw call).
   */
  drawDynamic(g: Graphics, ox: number, time: number, trapFlash: boolean, active: boolean): void;
  /** Scenic dynamics between far wall and furniture (signage on top). */
  updateScenicDynamic(time: number, alertActive?: boolean): void;
  /** Gate street walker: restart its one-pass walk when the gate room leaves the view. */
  resetGateWalk?(): void;
  /**
   * Parallax: rel = room centre minus view centre (world px). The far
   * wall lags the camera, the foreground frame leads it slightly, the
   * floor layer stays the reference — three depth planes sliding
   * against each other as the camera moves between rooms.
   */
  setParallax(rel: number): void;
  destroy(): void;
}

class RoomArtImpl implements RoomArt {
  container = new Container();
  lampPoints: { x: number; y: number }[] = [];
  private backC = new Container();
  private dynC = new Graphics();
  private frontC = new Container();
  // Gate street ambient (photo gate only; coordinates are logic units,
  // i.e. photo frame 920x620 halved).
  private streetC: Container | null = null;
  private gatePhoto = false;
  private walkSpr: Sprite | null = null;
  private walkFrames: Texture[] = [];
  private walkT = 0;
  private walkDist = 0;
  private walkDone = false;
  // Security room photo scenic dynamics (~5fps quantized)
  private securityPhoto = false;
  private securityC: Container | null = null;
  private secMonSpr: Sprite | null = null;
  private secMonFrames: Texture[] = [];
  private secLampSprs: { spr: Sprite; x: number; y: number; w: number; h: number; phase: number }[] = [];
  private secLampFrames: Texture[] = [];
  // Reception room photo scenic (receptionist blink, ~5fps quantized)
  private receptionPhoto = false;
  private receptionC: Container | null = null;
  private receptionistSpr: Sprite | null = null;
  private receptionistFrames: Texture[] = [];
  // Sales room photo scenic (two staff blink, ~5fps quantized)
  private salesPhoto = false;
  private salesC: Container | null = null;
  private salesMaleSpr: Sprite | null = null;
  private salesMaleFrames: Texture[] = [];
  private salesFemaleSpr: Sprite | null = null;
  private salesFemaleFrames: Texture[] = [];
  // Accounting room photo scenic (chief accountant blink, ~5fps quantized)
  private accountingPhoto = false;
  private accountingC: Container | null = null;
  private accountingStaffSpr: Sprite | null = null;
  private accountingStaffFrames: Texture[] = [];
  // HR room photo scenic (staffer blink, ~5fps quantized)
  private hrPhoto = false;
  private hrC: Container | null = null;
  private hrStaffSpr: Sprite | null = null;
  private hrStaffFrames: Texture[] = [];
  // IT room photo scenic (two engineers blink, ~5fps quantized)
  private itPhoto = false;
  private itC: Container | null = null;
  private itEng1Spr: Sprite | null = null;
  private itEng1Frames: Texture[] = [];
  private itEng2Spr: Sprite | null = null;
  private itEng2Frames: Texture[] = [];
  // Marketing room photo scenic (three staff blink, ~5fps quantized)
  private marketingPhoto = false;
  private marketingC: Container | null = null;
  private mktMaleSpr: Sprite | null = null;
  private mktMaleFrames: Texture[] = [];
  private mktFemaleSpr: Sprite | null = null;
  private mktFemaleFrames: Texture[] = [];
  private mktRightSpr: Sprite | null = null;
  private mktRightFrames: Texture[] = [];
  // Pantry room photo scenic (staffer blink, ~5fps quantized)
  private pantryPhoto = false;
  private pantryC: Container | null = null;
  private pantryStaffSpr: Sprite | null = null;
  private pantryStaffFrames: Texture[] = [];
  // Vice Director room photo scenic (blink, ~5fps quantized)
  private vicePhoto = false;
  private viceC: Container | null = null;
  private viceStaffSpr: Sprite | null = null;
  private viceStaffFrames: Texture[] = [];
  // Director room photo scenic (CEO blink, ~5fps quantized)
  private directorPhoto = false;
  private directorC: Container | null = null;
  private directorStaffSpr: Sprite | null = null;
  private directorStaffFrames: Texture[] = [];
  private scenicLastTime = -1;
  private def: RoomDef;
  private country: CountryId;
  private cacheResolution: number;

  constructor(def: RoomDef, country: CountryId, cacheResolution: number) {
    this.def = def;
    this.country = country;
    this.cacheResolution = cacheResolution;
    this.container.addChild(this.backC, this.dynC, this.frontC);
  }

  /** Far scenic wall layer (parallax-lagged, hazed). */
  addBack(g: Container): void {
    this.backC.addChild(g);
  }
  /** Mid layer: floor, furniture, signage, trap. */
  addStatic(g: Graphics): void {
    this.frontC.addChild(g);
  }
  addStaticText(text: Text, x: number, y: number): void {
    text.position.set(x, y);
    this.frontC.addChild(text);
  }
  addStaticChild(c: Container): void {
    this.frontC.addChild(c);
  }
  /** Foreground frame pieces (pillars/border) ride the mid layer,
   *  which leads the wall in parallax — the frame reads nearest. */
  addForeground(g: Graphics): void {
    this.frontC.addChild(g);
  }
  addLamp(x: number, y: number): void {
    this.lampPoints.push({ x, y });
  }

  /** Cache each static layer as one texture (1 draw call per layer). */
  finishStatic(): void {
    const opts = { resolution: this.cacheResolution, antialias: true };
    this.backC.cacheAsTexture(opts);
    this.frontC.cacheAsTexture(opts);
  }

  setParallax(rel: number): void {
    const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
    this.backC.x = clamp(-rel * 0.14, 12);
    this.dynC.x = this.backC.x;
    if (this.streetC) this.streetC.x = this.backC.x;
    if (this.securityC) this.securityC.x = this.backC.x;
    if (this.receptionC) this.receptionC.x = this.backC.x;
    if (this.salesC) this.salesC.x = this.backC.x;
    if (this.accountingC) this.accountingC.x = this.backC.x;
    if (this.hrC) this.hrC.x = this.backC.x;
    if (this.itC) this.itC.x = this.backC.x;
    if (this.marketingC) this.marketingC.x = this.backC.x;
    if (this.pantryC) this.pantryC.x = this.backC.x;
    if (this.viceC) this.viceC.x = this.backC.x;
    if (this.directorC) this.directorC.x = this.backC.x;
    this.frontC.x = clamp(rel * 0.03, 4);
  }

  updateScenicDynamic(time: number, alertActive = false): void {
    const dt = this.scenicLastTime < 0 ? 0 : Math.min(0.1, time - this.scenicLastTime);
    this.scenicLastTime = time;
    if (this.streetC) this.updateGateStreet(dt);
    const g = this.dynC;
    g.clear();
    const def = this.def;
    const country = this.country;

    if (def.id === 'gate') {
      if (this.gatePhoto) {
        const tStep = Math.floor(time * 5) / 5;
        // Camera dot on the photo: hard on/off toggle in a 1.2 s cycle (~5fps).
        if (tStep % 1.2 < 0.6) {
          g.circle(387, 44, 2).fill(0xef4444);
        }
        // 12 mosquitoes spread wide around the street lamp head:
        // jump positions at ~5fps with integer coords.
        for (let i = 0; i < GATE_MIDGES.length; i++) {
          const s = GATE_MIDGES[i];
          if (!s) continue;
          const mx = Math.round(75 + 36 * Math.sin(tStep * s.fx + s.px) + 7 * Math.sin(tStep * s.gx + s.qx));
          const my = Math.round(27 + 20 * Math.sin(tStep * s.fy + s.py) + 5 * Math.sin(tStep * s.gy + s.qy));
          const ma = Math.sin(tStep * s.fa + s.pa) > -0.2 ? 0.85 : 0.4;
          g.circle(mx, my, 1.5).fill({ color: 0xfacc15, alpha: ma });
        }
      } else {
        g.rect(33, 46, 4, 4).fill(Math.sin(time * 4) > 0 ? 0xef4444 : 0x7f1d1d);
      }
    } else if (def.id === 'security' && this.securityPhoto) {
      this.updateSecurityScenic(g, time, alertActive);
    } else if (def.id === 'reception' && this.receptionPhoto) {
      this.updateReceptionScenic(time);
    } else if (def.id === 'sales' && this.salesPhoto) {
      this.updateSalesScenic(time);
    } else if (def.id === 'accounting' && this.accountingPhoto) {
      this.updateAccountingScenic(time);
    } else if (def.id === 'hr' && this.hrPhoto) {
      this.updateHrScenic(time);
    } else if (def.id === 'it' && this.itPhoto) {
      this.updateItScenic(time);
    } else if (def.id === 'marketing' && this.marketingPhoto) {
      this.updateMarketingScenic(time);
    } else if (def.id === 'pantry' && this.pantryPhoto) {
      this.updatePantryScenic(time);
    } else if (def.id === 'vice_director' && this.vicePhoto) {
      this.updateViceDirectorScenic(time);
    } else if (def.id === 'director' && this.directorPhoto) {
      this.updateDirectorScenic(time);
    } else if (country === 'japan') {
      for (let sp = 0; sp < 14; sp++) {
        const px = (sp * 34 + time * 22) % ROOM_W;
        const py = (sp * 26 + time * 32 + Math.sin(time + sp) * 8) % ROOM_H;
        g.roundRect(px, py, 5, 3.4, 1.6).fill({ color: 0xfbcfe8, alpha: 0.9 });
      }
      for (let f = 0; f < 22; f++) {
        const px = (ROOM_W - 40 + f * 17 + Math.sin(time * 2 + f) * 16) % ROOM_W;
        const py = 12 + ((f * 14 + time * 35 * (0.6 + (f % 3) * 0.4)) % (WALL_H - 20));
        g.circle(px, py, 2.4).fill(0xf472b6);
      }
    } else if (country === 'vietnam') {
      for (let ff = 0; ff < 8; ff++) {
        const fx = 60 + ((ff * 44 + Math.sin(time * 2 + ff) * 18) % (ROOM_W - 120));
        const fy = 80 + ((ff * 28 + Math.cos(time * 2 + ff) * 14) % 180);
        if (Math.sin(time * 5 + ff) > 0.2) g.circle(fx, fy, 2.2).fill(0x34d399);
      }
    } else if (country === 'usa') {
      for (let bulb = 0; bulb < 9; bulb++) {
        const bx = 35 + bulb * 46;
        const tw = 0.65 + Math.sin(time * 3 + bulb * 1.7) * 0.35;
        g.circle(bx, 20 + Math.sin(bulb * 0.8) * 4, 3.4).fill({ color: 0xffd23f, alpha: tw });
      }
    } else if (country === 'china') {
      const wf = Math.sin(time * 14) * 2;
      g.roundRect(170 + wf, 45, 8, WALL_H - 45, 3).fill({ color: 0xbae6fd, alpha: 0.85 });
    } else if (country === 'brazil') {
      for (let w = 0; w < 6; w++) {
        const wx = 20 + w * 76 + Math.sin(time * 4 + w) * 12;
        g.roundRect(wx, WALL_H - 18, 38, 3, 1.5).fill(0x67e8f9);
      }
    } else if (country === 'global') {
      // Teal data-screen bars (behind the wall sign, as in legacy)
      for (let c = 0; c < 4; c++) {
        const bh = 24 + Math.sin(time * 3 + c) * 6;
        g.rect(340 + c * 24, 87 - bh, 16, bh).fill(0x2dd4bf);
      }
    }
  }

  drawDynamic(g: Graphics, ox: number, time: number, trapFlash: boolean, active: boolean): void {
    const def = this.def;
    const floorY = WALL_H;

    if (this.country === 'global' && def.id !== 'gate' && !(def.id === 'security' && this.securityPhoto) && !(def.id === 'reception' && this.receptionPhoto) && !(def.id === 'sales' && this.salesPhoto) && !(def.id === 'accounting' && this.accountingPhoto) && !(def.id === 'hr' && this.hrPhoto) && !(def.id === 'it' && this.itPhoto) && !(def.id === 'marketing' && this.marketingPhoto) && !(def.id === 'pantry' && this.pantryPhoto) && !(def.id === 'vice_director' && this.vicePhoto) && !(def.id === 'director' && this.directorPhoto)) {
      // Warm light pools under pendant lamps (over the floor plane)
      for (const pt of [0.3, 0.7]) {
        g.ellipse(ox + ROOM_W * pt, floorY + 26, 74, 16).fill({ color: 0xffb703, alpha: 0.1 });
      }
    }

    if (def.id === 'security' && !this.securityPhoto) {
      g.rect(ox + ROOM_W * 0.52 - 32, 132 - 40, 28, 20).fill(Math.sin(time * 5) > 0 ? 0x1ccad8 : 0x0ea5e9);
      g.rect(ox + ROOM_W * 0.52 + 4, 132 - 40, 28, 20).fill(Math.sin(time * 5) > 0 ? 0x0ea5e9 : 0x1ccad8);
    }

    // Trap trigger flash (suppressed while the trap art is hidden)
    if (trapFlash && SHOW_TRAP_SIGN_ART) {
      g.roundRect(ox + TRAP_BOX.x, TRAP_BOX.y, TRAP_BOX.w, TRAP_BOX.h, 4)
        .fill({ color: hex(def.trap.color), alpha: 0.55 });
    }

    // Active-room highlight
    if (active) {
      g.roundRect(ox + 2, 2, ROOM_W - 4, ROOM_H - 4, 6).stroke({ width: 3, color: 0xffb703, alpha: 0.75 });
    }
  }

  destroy(): void {
    this.backC.cacheAsTexture(false);
    this.frontC.cacheAsTexture(false);
    for (const tex of this.secMonFrames) tex.destroy(false);
    for (const tex of this.secLampFrames) tex.destroy(false);
    for (const tex of this.receptionistFrames) tex.destroy(false);
    for (const tex of this.salesMaleFrames) tex.destroy(false);
    for (const tex of this.salesFemaleFrames) tex.destroy(false);
    for (const tex of this.accountingStaffFrames) tex.destroy(false);
    for (const tex of this.hrStaffFrames) tex.destroy(false);
    for (const tex of this.itEng1Frames) tex.destroy(false);
    for (const tex of this.itEng2Frames) tex.destroy(false);
    for (const tex of this.mktMaleFrames) tex.destroy(false);
    for (const tex of this.mktFemaleFrames) tex.destroy(false);
    for (const tex of this.mktRightFrames) tex.destroy(false);
    for (const tex of this.pantryStaffFrames) tex.destroy(false);
    for (const tex of this.viceStaffFrames) tex.destroy(false);
    for (const tex of this.directorStaffFrames) tex.destroy(false);
    this.secMonFrames = [];
    this.secLampFrames = [];
    this.receptionistFrames = [];
    this.salesMaleFrames = [];
    this.salesFemaleFrames = [];
    this.accountingStaffFrames = [];
    this.hrStaffFrames = [];
    this.itEng1Frames = [];
    this.itEng2Frames = [];
    this.mktMaleFrames = [];
    this.mktFemaleFrames = [];
    this.mktRightFrames = [];
    this.pantryStaffFrames = [];
    this.viceStaffFrames = [];
    this.directorStaffFrames = [];
    this.container.destroy({ children: true });
  }

  // ---- Security room scenic dynamics (~5fps quantized) ----

  buildSecurityScenic(): void {
    this.securityPhoto = true;
    const sec = new Container();
    sec.label = 'security-scenic';
    const sheet = getTexture('rooms/props/security_props_sheet.png');
    if (sheet) {
      for (const row of SECURITY_MON_ROWS) {
        for (const x of SECURITY_MON_COLS) {
          this.secMonFrames.push(sliceSheetRect(sheet, x, row.y, SECURITY_MON_W, row.h));
        }
      }
      for (const x of SECURITY_LAMP_COLS) {
        this.secLampFrames.push(sliceSheetRect(sheet, x, SECURITY_LAMP_Y, SECURITY_LAMP_W, SECURITY_LAMP_H));
      }
    }

    if (this.secMonFrames.length > 0) {
      const mon = new Sprite(this.secMonFrames[SECURITY_MON_GREEN]);
      mon.label = 'security-warning-tv';
      mon.position.set(SECURITY_TV_RECT.x, SECURITY_TV_RECT.y);
      mon.width = SECURITY_TV_RECT.w;
      mon.height = SECURITY_TV_RECT.h;
      sec.addChild(mon);
      this.secMonSpr = mon;
    }

    if (this.secLampFrames.length > 0) {
      for (const cfg of SECURITY_ALARM_LAMPS) {
        const spr = new Sprite(this.secLampFrames[cfg.phase % this.secLampFrames.length]);
        spr.label = 'security-alarm-lamp';
        spr.anchor.set(0.5, 1);
        spr.position.set(cfg.x, cfg.y);
        spr.width = cfg.w;
        spr.height = cfg.h;
        sec.addChild(spr);
        this.secLampSprs.push({ spr, ...cfg });
      }
    }

    this.container.addChildAt(sec, 1);
    this.securityC = sec;
  }

  private updateSecurityScenic(g: Graphics, time: number, alertActive: boolean): void {
    // All security prop motion runs on a strictly quantized ~5fps step clock.
    const step = Math.floor(time * 5);

    // 1) Square TV: idle shows the green patrol screen, blinking to the dark
    //    screen for a single 0.2 s step every 7 s (34 green steps + 1 dark
    //    step). During an alert the TV shows WARNING frames only, alternating
    //    bright/dim every step — no green while alerted.
    if (this.secMonSpr && this.secMonFrames.length > 0) {
      const frameIdx = alertActive
        ? (step % 2 === 0 ? SECURITY_MON_WARNING_BRIGHT : SECURITY_MON_WARNING_DIM)
        : (step % 35 === 34 ? SECURITY_MON_DARK : SECURITY_MON_GREEN);
      const ftex = this.secMonFrames[frameIdx];
      if (ftex && this.secMonSpr.texture !== ftex) {
        this.secMonSpr.texture = ftex;
      }
      this.secMonSpr.position.set(SECURITY_TV_RECT.x, SECURITY_TV_RECT.y);
      this.secMonSpr.width = SECURITY_TV_RECT.w;
      this.secMonSpr.height = SECURITY_TV_RECT.h;
      const glowAlpha = alertActive ? (step % 2 === 0 ? 0.22 : 0.1) : 0.12;
      g.rect(SECURITY_TV_RECT.x + 4, SECURITY_TV_RECT.y + 4, SECURITY_TV_RECT.w - 8, SECURITY_TV_RECT.h - 14)
        .fill({ color: alertActive ? 0xfacc15 : 0x4ade80, alpha: glowAlpha });
    }

    // 2) Single alarm lamp above the desk monitor: stays on the darkest
    //    (unlit) frame while idle; only cycles its lit frames, stepped,
    //    during an alert.
    if (this.secLampFrames.length > 0) {
      for (const l of this.secLampSprs) {
        const fIdx = alertActive
          ? SECURITY_LAMP_LIT_SEQ[step % SECURITY_LAMP_LIT_SEQ.length]!
          : SECURITY_LAMP_DARK;
        const ltex = this.secLampFrames[fIdx];
        if (ltex && l.spr.texture !== ltex) l.spr.texture = ltex;
        l.spr.position.set(Math.round(l.x), Math.round(l.y));
        if (alertActive && fIdx === 3) {
          g.circle(Math.round(l.x), Math.round(l.y - l.h / 2), 12).fill({ color: 0xef4444, alpha: 0.3 });
        }
      }
    }
  }

  // ---- Reception room scenic dynamics (~5fps quantized) ----

  buildReceptionScenic(): void {
    this.receptionPhoto = true;
    const rec = new Container();
    rec.label = 'reception-scenic';
    const sheet = getTexture('rooms/props/receptionist_sheet.png');
    if (sheet) {
      for (let i = 0; i < 4; i++) {
        this.receptionistFrames.push(
          sliceSheetRect(sheet, i * RECEPTIONIST_FRAME_W, 0, RECEPTIONIST_FRAME_W, RECEPTIONIST_FRAME_H)
        );
      }
    }

    if (this.receptionistFrames.length > 0) {
      const spr = new Sprite(this.receptionistFrames[0]);
      spr.label = 'receptionist';
      spr.anchor.set(0.5, 1);
      spr.position.set(RECEPTIONIST_POS.cx, RECEPTIONIST_POS.baseY);
      spr.width = RECEPTIONIST_W;
      spr.height = RECEPTIONIST_H;
      rec.addChild(spr);
      this.receptionistSpr = spr;
    }

    // Desk-front strip over the receptionist: a pixel-exact slice of the
    // backdrop photo, so the seam is invisible and the desk truly hides
    // his lower body. Skipped when the texture failed to load.
    const deskFront = getTexture('rooms/props/reception_desk_front.png');
    if (deskFront) {
      const cover = new Sprite(deskFront);
      cover.label = 'reception-desk-front';
      cover.position.set(RECEPTION_DESK_FRONT_POS.x, RECEPTION_DESK_FRONT_POS.y);
      cover.width = RECEPTION_DESK_FRONT_W;
      cover.height = RECEPTION_DESK_FRONT_H;
      rec.addChild(cover);
    }

    this.container.addChildAt(rec, 1);
    this.receptionC = rec;
  }

  private updateReceptionScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock: open eyes (f0) for
    // most of the ~4.4 s cycle, then f1 -> f2 -> f1 for one step each.
    if (!this.receptionistSpr || this.receptionistFrames.length === 0) return;
    const step = Math.floor(time * 5);
    const phase = step % RECEPTIONIST_BLINK_CYCLE;
    const frameIdx =
      phase === RECEPTIONIST_BLINK_CYCLE - 3 ? 1
      : phase === RECEPTIONIST_BLINK_CYCLE - 2 ? 2
      : phase === RECEPTIONIST_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = this.receptionistFrames[frameIdx];
    if (tex && this.receptionistSpr.texture !== tex) {
      this.receptionistSpr.texture = tex;
    }
  }

  // ---- Sales room scenic dynamics (~5fps quantized) ----

  buildSalesScenic(): void {
    this.salesPhoto = true;
    const sal = new Container();
    sal.label = 'sales-scenic';
    const maleSheet = getTexture('rooms/props/sales_male_sheet.png');
    if (maleSheet) {
      for (let i = 0; i < 4; i++) {
        this.salesMaleFrames.push(
          sliceSheetRect(maleSheet, i * SALES_FRAME_W, 0, SALES_FRAME_W, SALES_FRAME_H)
        );
      }
    }
    const femaleSheet = getTexture('rooms/props/sales_female_sheet.png');
    if (femaleSheet) {
      for (let i = 0; i < 4; i++) {
        this.salesFemaleFrames.push(
          sliceSheetRect(femaleSheet, i * SALES_FRAME_W, 0, SALES_FRAME_W, SALES_FRAME_H)
        );
      }
    }

    if (this.salesMaleFrames.length > 0) {
      const spr = new Sprite(this.salesMaleFrames[0]);
      spr.label = 'sales-male';
      spr.anchor.set(0.5, 1);
      spr.position.set(SALES_MALE_POS.cx, SALES_MALE_POS.baseY);
      spr.width = SALES_MALE_W;
      spr.height = SALES_MALE_H;
      sal.addChild(spr);
      this.salesMaleSpr = spr;
    }

    if (this.salesFemaleFrames.length > 0) {
      const spr = new Sprite(this.salesFemaleFrames[0]);
      spr.label = 'sales-female';
      spr.anchor.set(0.5, 1);
      spr.position.set(SALES_FEMALE_POS.cx, SALES_FEMALE_POS.baseY);
      spr.width = SALES_FEMALE_W;
      spr.height = SALES_FEMALE_H;
      sal.addChild(spr);
      this.salesFemaleSpr = spr;
    }

    // Desk-front strip over both staff: a pixel-exact slice of the
    // backdrop photo, so the seam is invisible and the desks truly hide
    // their lower bodies. Skipped when the texture failed to load.
    const deskFront = getTexture('rooms/props/sales_desk_front.png');
    if (deskFront) {
      const cover = new Sprite(deskFront);
      cover.label = 'sales-desk-front';
      cover.position.set(SALES_DESK_FRONT_POS.x, SALES_DESK_FRONT_POS.y);
      cover.width = SALES_DESK_FRONT_W;
      cover.height = SALES_DESK_FRONT_H;
      sal.addChild(cover);
    }

    this.container.addChildAt(sal, 1);
    this.salesC = sal;
  }

  private updateSalesScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock, same 22-step
    // cycle as reception; the woman runs 11 steps out of phase so the
    // two never blink in sync.
    const step = Math.floor(time * 5);
    this.applySalesBlink(this.salesMaleSpr, this.salesMaleFrames, step);
    this.applySalesBlink(this.salesFemaleSpr, this.salesFemaleFrames, step + SALES_FEMALE_BLINK_PHASE);
  }

  private applySalesBlink(spr: Sprite | null, frames: Texture[], step: number): void {
    if (!spr || frames.length === 0) return;
    const phase = step % SALES_BLINK_CYCLE;
    const frameIdx =
      phase === SALES_BLINK_CYCLE - 3 ? 1
      : phase === SALES_BLINK_CYCLE - 2 ? 2
      : phase === SALES_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = frames[frameIdx];
    if (tex && spr.texture !== tex) {
      spr.texture = tex;
    }
  }

  // ---- Accounting room scenic dynamics (~5fps quantized) ----

  buildAccountingScenic(): void {
    this.accountingPhoto = true;
    const acc = new Container();
    acc.label = 'accounting-scenic';
    const sheet = getTexture('rooms/props/accounting_staff_sheet.png');
    if (sheet) {
      for (let i = 0; i < 4; i++) {
        this.accountingStaffFrames.push(
          sliceSheetRect(sheet, i * ACCOUNTING_FRAME_W, 0, ACCOUNTING_FRAME_W, ACCOUNTING_FRAME_H)
        );
      }
    }

    if (this.accountingStaffFrames.length > 0) {
      const spr = new Sprite(this.accountingStaffFrames[0]);
      spr.label = 'accounting-staff';
      spr.anchor.set(0.5, 1);
      spr.position.set(ACCOUNTING_STAFF_POS.cx, ACCOUNTING_STAFF_POS.baseY);
      spr.width = ACCOUNTING_STAFF_W;
      spr.height = ACCOUNTING_STAFF_H;
      acc.addChild(spr);
      this.accountingStaffSpr = spr;
    }

    // Desk-front strip over the accountant: a pixel-exact slice of the
    // backdrop photo, so the seam is invisible and the desk truly hides
    // his lower body. Skipped when the texture failed to load.
    const deskFront = getTexture('rooms/props/accounting_desk_front.png');
    if (deskFront) {
      const cover = new Sprite(deskFront);
      cover.label = 'accounting-desk-front';
      cover.position.set(ACCOUNTING_DESK_FRONT_POS.x, ACCOUNTING_DESK_FRONT_POS.y);
      cover.width = ACCOUNTING_DESK_FRONT_W;
      cover.height = ACCOUNTING_DESK_FRONT_H;
      acc.addChild(cover);
    }

    this.container.addChildAt(acc, 1);
    this.accountingC = acc;
  }

  private updateAccountingScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock: open eyes (f0) for
    // most of the ~4.4 s cycle, then f1 -> f2 -> f1 for one step each;
    // shifted by the room phase offset (950 ms ~ 5 steps).
    if (!this.accountingStaffSpr || this.accountingStaffFrames.length === 0) return;
    const step = Math.floor(time * 5) + ACCOUNTING_BLINK_PHASE;
    const phase = step % ACCOUNTING_BLINK_CYCLE;
    const frameIdx =
      phase === ACCOUNTING_BLINK_CYCLE - 3 ? 1
      : phase === ACCOUNTING_BLINK_CYCLE - 2 ? 2
      : phase === ACCOUNTING_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = this.accountingStaffFrames[frameIdx];
    if (tex && this.accountingStaffSpr.texture !== tex) {
      this.accountingStaffSpr.texture = tex;
    }
  }

  // ---- HR room scenic dynamics (~5fps quantized) ----

  buildHrScenic(): void {
    this.hrPhoto = true;
    const hr = new Container();
    hr.label = 'hr-scenic';
    const sheet = getTexture('rooms/props/hr_staff_sheet.png');
    if (sheet) {
      for (let i = 0; i < 4; i++) {
        this.hrStaffFrames.push(
          sliceSheetRect(sheet, i * HR_FRAME_W, 0, HR_FRAME_W, HR_FRAME_H)
        );
      }
    }

    if (this.hrStaffFrames.length > 0) {
      const spr = new Sprite(this.hrStaffFrames[0]);
      spr.label = 'hr-staff';
      spr.anchor.set(0.5, 1);
      spr.position.set(HR_STAFF_POS.cx, HR_STAFF_POS.baseY);
      spr.width = HR_STAFF_W;
      spr.height = HR_STAFF_H;
      hr.addChild(spr);
      this.hrStaffSpr = spr;
    }

    // Counter-front strip over the staffer: a pixel-exact slice of the
    // backdrop photo, so the seam is invisible and the counter truly
    // hides her lower body. Skipped when the texture failed to load.
    const deskFront = getTexture('rooms/props/hr_desk_front.png');
    if (deskFront) {
      const cover = new Sprite(deskFront);
      cover.label = 'hr-desk-front';
      cover.position.set(HR_DESK_FRONT_POS.x, HR_DESK_FRONT_POS.y);
      cover.width = HR_DESK_FRONT_W;
      cover.height = HR_DESK_FRONT_H;
      hr.addChild(cover);
    }

    this.container.addChildAt(hr, 1);
    this.hrC = hr;
  }

  private updateHrScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock: open eyes (f0) for
    // most of the ~4.4 s cycle, then f1 -> f2 -> f1 for one step each;
    // shifted by the room phase offset (2100 ms ~ 11 steps).
    if (!this.hrStaffSpr || this.hrStaffFrames.length === 0) return;
    const step = Math.floor(time * 5) + HR_BLINK_PHASE;
    const phase = step % HR_BLINK_CYCLE;
    const frameIdx =
      phase === HR_BLINK_CYCLE - 3 ? 1
      : phase === HR_BLINK_CYCLE - 2 ? 2
      : phase === HR_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = this.hrStaffFrames[frameIdx];
    if (tex && this.hrStaffSpr.texture !== tex) {
      this.hrStaffSpr.texture = tex;
    }
  }

  // ---- IT room scenic dynamics (~5fps quantized) ----

  buildItScenic(): void {
    this.itPhoto = true;
    const it = new Container();
    it.label = 'it-scenic';
    const eng1Sheet = getTexture('rooms/props/it_1_sheet.png');
    if (eng1Sheet) {
      for (let i = 0; i < 4; i++) {
        this.itEng1Frames.push(
          sliceSheetRect(eng1Sheet, i * IT_FRAME_W, 0, IT_FRAME_W, IT_FRAME_H)
        );
      }
    }
    const eng2Sheet = getTexture('rooms/props/it_2_sheet.png');
    if (eng2Sheet) {
      for (let i = 0; i < 4; i++) {
        this.itEng2Frames.push(
          sliceSheetRect(eng2Sheet, i * IT_FRAME_W, 0, IT_FRAME_W, IT_FRAME_H)
        );
      }
    }

    if (this.itEng1Frames.length > 0) {
      const spr = new Sprite(this.itEng1Frames[0]);
      spr.label = 'it-eng1';
      spr.anchor.set(0.5, 1);
      spr.position.set(IT_ENG1_POS.cx, IT_ENG1_POS.baseY);
      spr.width = IT_ENG1_W;
      spr.height = IT_ENG1_H;
      it.addChild(spr);
      this.itEng1Spr = spr;
    }

    if (this.itEng2Frames.length > 0) {
      const spr = new Sprite(this.itEng2Frames[0]);
      spr.label = 'it-eng2';
      spr.anchor.set(0.5, 1);
      spr.position.set(IT_ENG2_POS.cx, IT_ENG2_POS.baseY);
      spr.width = IT_ENG2_W;
      spr.height = IT_ENG2_H;
      it.addChild(spr);
      this.itEng2Spr = spr;
    }

    // No desk-front occluder: both engineers sit in front of their
    // desks in the photo backdrop, full chairs visible.

    this.container.addChildAt(it, 1);
    this.itC = it;
  }

  private updateItScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock, same 22-step
    // cycle as reception; engineer 2 runs 11 steps further out of phase
    // so the two never blink in sync. Engineer 1's frames are identical
    // (back to camera), so his texture simply never changes.
    const step = Math.floor(time * 5);
    this.applyItBlink(this.itEng1Spr, this.itEng1Frames, step + IT_BLINK_PHASE);
    this.applyItBlink(this.itEng2Spr, this.itEng2Frames, step + IT_ENG2_BLINK_PHASE);
  }

  private applyItBlink(spr: Sprite | null, frames: Texture[], step: number): void {
    if (!spr || frames.length === 0) return;
    const phase = step % IT_BLINK_CYCLE;
    const frameIdx =
      phase === IT_BLINK_CYCLE - 3 ? 1
      : phase === IT_BLINK_CYCLE - 2 ? 2
      : phase === IT_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = frames[frameIdx];
    if (tex && spr.texture !== tex) {
      spr.texture = tex;
    }
  }

  // ---- Marketing room scenic dynamics (~5fps quantized) ----

  buildMarketingScenic(): void {
    this.marketingPhoto = true;
    const mkt = new Container();
    mkt.label = 'marketing-scenic';
    const maleSheet = getTexture('rooms/props/mkt_male_sheet.png');
    if (maleSheet) {
      for (let i = 0; i < 4; i++) {
        this.mktMaleFrames.push(
          sliceSheetRect(maleSheet, i * MKT_FRAME_W, 0, MKT_FRAME_W, MKT_FRAME_H)
        );
      }
    }
    const femaleSheet = getTexture('rooms/props/mkt_female_sheet.png');
    if (femaleSheet) {
      for (let i = 0; i < 4; i++) {
        this.mktFemaleFrames.push(
          sliceSheetRect(femaleSheet, i * MKT_FRAME_W, 0, MKT_FRAME_W, MKT_FRAME_H)
        );
      }
    }
    const rightSheet = getTexture('rooms/props/mkt_right_sheet.png');
    if (rightSheet) {
      for (let i = 0; i < 4; i++) {
        this.mktRightFrames.push(
          sliceSheetRect(rightSheet, i * MKT_FRAME_W, 0, MKT_FRAME_W, MKT_FRAME_H)
        );
      }
    }

    if (this.mktMaleFrames.length > 0) {
      const spr = new Sprite(this.mktMaleFrames[0]);
      spr.label = 'mkt-male';
      spr.anchor.set(0.5, 1);
      spr.position.set(MKT_MALE_POS.cx, MKT_MALE_POS.baseY);
      spr.width = MKT_MALE_W;
      spr.height = MKT_MALE_H;
      mkt.addChild(spr);
      this.mktMaleSpr = spr;
    }

    if (this.mktFemaleFrames.length > 0) {
      const spr = new Sprite(this.mktFemaleFrames[0]);
      spr.label = 'mkt-female';
      spr.anchor.set(0.5, 1);
      spr.position.set(MKT_FEMALE_POS.cx, MKT_FEMALE_POS.baseY);
      spr.width = MKT_FEMALE_W;
      spr.height = MKT_FEMALE_H;
      mkt.addChild(spr);
      this.mktFemaleSpr = spr;
    }

    if (this.mktRightFrames.length > 0) {
      const spr = new Sprite(this.mktRightFrames[0]);
      spr.label = 'mkt-right';
      spr.anchor.set(0.5, 1);
      spr.position.set(MKT_RIGHT_POS.cx, MKT_RIGHT_POS.baseY);
      spr.width = MKT_RIGHT_W;
      spr.height = MKT_RIGHT_H;
      mkt.addChild(spr);
      this.mktRightSpr = spr;
    }

    // Meeting-table front strip over the seated pair: a pixel-exact
    // slice of the backdrop photo, so the seam is invisible and the
    // table truly hides their lower bodies. The right staffer sits
    // clear of the strip (x 50-180) and stays fully visible. Skipped
    // when the texture failed to load.
    const deskFront = getTexture('rooms/props/marketing_desk_front.png');
    if (deskFront) {
      const cover = new Sprite(deskFront);
      cover.label = 'marketing-desk-front';
      cover.position.set(MKT_DESK_FRONT_POS.x, MKT_DESK_FRONT_POS.y);
      cover.width = MKT_DESK_FRONT_W;
      cover.height = MKT_DESK_FRONT_H;
      mkt.addChild(cover);
    }

    this.container.addChildAt(mkt, 1);
    this.marketingC = mkt;
  }

  private updateMarketingScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock, same 22-step
    // cycle as reception; the woman runs 11 steps further out of phase
    // so the two never blink in sync. The right staffer's frames are
    // identical (held pose), so his texture simply never changes.
    const step = Math.floor(time * 5);
    this.applyMarketingBlink(this.mktMaleSpr, this.mktMaleFrames, step + MKT_BLINK_PHASE);
    this.applyMarketingBlink(this.mktFemaleSpr, this.mktFemaleFrames, step + MKT_FEMALE_BLINK_PHASE);
    this.applyMarketingBlink(this.mktRightSpr, this.mktRightFrames, step + MKT_BLINK_PHASE);
  }

  private applyMarketingBlink(spr: Sprite | null, frames: Texture[], step: number): void {
    if (!spr || frames.length === 0) return;
    const phase = step % MKT_BLINK_CYCLE;
    const frameIdx =
      phase === MKT_BLINK_CYCLE - 3 ? 1
      : phase === MKT_BLINK_CYCLE - 2 ? 2
      : phase === MKT_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = frames[frameIdx];
    if (tex && spr.texture !== tex) {
      spr.texture = tex;
    }
  }

  // ---- Pantry room scenic dynamics (~5fps quantized) ----

  buildPantryScenic(): void {
    this.pantryPhoto = true;
    const pan = new Container();
    pan.label = 'pantry-scenic';
    const sheet = getTexture('rooms/props/pantry_staff_sheet.png');
    if (sheet) {
      for (let i = 0; i < 4; i++) {
        this.pantryStaffFrames.push(
          sliceSheetRect(sheet, i * PANTRY_FRAME_W, 0, PANTRY_FRAME_W, PANTRY_FRAME_H)
        );
      }
    }

    if (this.pantryStaffFrames.length > 0) {
      const spr = new Sprite(this.pantryStaffFrames[0]);
      spr.label = 'pantry-staff';
      spr.anchor.set(0.5, 1);
      spr.position.set(PANTRY_STAFF_POS.cx, PANTRY_STAFF_POS.baseY);
      spr.width = PANTRY_STAFF_W;
      spr.height = PANTRY_STAFF_H;
      pan.addChild(spr);
      this.pantryStaffSpr = spr;
    }

    // No occluder: the staffer sits full-body in front of the round
    // table in the photo backdrop.

    this.container.addChildAt(pan, 1);
    this.pantryC = pan;
  }

  private updatePantryScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock: open eyes (f0)
    // for most of the ~4.4 s cycle, then f1 -> f2 -> f1 for one step
    // each. The graphics guide sets no phase offset for this room.
    if (!this.pantryStaffSpr || this.pantryStaffFrames.length === 0) return;
    const step = Math.floor(time * 5);
    const phase = step % PANTRY_BLINK_CYCLE;
    const frameIdx =
      phase === PANTRY_BLINK_CYCLE - 3 ? 1
      : phase === PANTRY_BLINK_CYCLE - 2 ? 2
      : phase === PANTRY_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = this.pantryStaffFrames[frameIdx];
    if (tex && this.pantryStaffSpr.texture !== tex) {
      this.pantryStaffSpr.texture = tex;
    }
  }

  // ---- Vice Director room scenic dynamics (~5fps quantized) ----

  buildViceDirectorScenic(): void {
    this.vicePhoto = true;
    const vd = new Container();
    vd.label = 'vice-director-scenic';
    const sheet = getTexture('rooms/props/vice_staff_sheet.png');
    if (sheet) {
      for (let i = 0; i < 4; i++) {
        this.viceStaffFrames.push(
          sliceSheetRect(sheet, i * VICE_FRAME_W, 0, VICE_FRAME_W, VICE_FRAME_H)
        );
      }
    }

    if (this.viceStaffFrames.length > 0) {
      const spr = new Sprite(this.viceStaffFrames[0]);
      spr.label = 'vice-staff';
      spr.anchor.set(0.5, 1);
      spr.position.set(VICE_STAFF_POS.cx, VICE_STAFF_POS.baseY);
      spr.width = VICE_STAFF_W;
      spr.height = VICE_STAFF_H;
      vd.addChild(spr);
      this.viceStaffSpr = spr;
    }

    // Desk-front strip over the vice director: a pixel-exact slice of
    // the backdrop photo, so the seam is invisible and the desk truly
    // hides his lower body. Skipped when the texture failed to load.
    const deskFront = getTexture('rooms/props/vice_director_desk_front.png');
    if (deskFront) {
      const cover = new Sprite(deskFront);
      cover.label = 'vice-director-desk-front';
      cover.position.set(VICE_DESK_FRONT_POS.x, VICE_DESK_FRONT_POS.y);
      cover.width = VICE_DESK_FRONT_W;
      cover.height = VICE_DESK_FRONT_H;
      vd.addChild(cover);
    }

    this.container.addChildAt(vd, 1);
    this.viceC = vd;
  }

  private updateViceDirectorScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock: open eyes (f0)
    // for most of the ~4.4 s cycle, then f1 -> f2 -> f1 for one step
    // each; shifted by the room phase offset (3800 ms = 19 steps).
    if (!this.viceStaffSpr || this.viceStaffFrames.length === 0) return;
    const step = Math.floor(time * 5) + VICE_BLINK_PHASE;
    const phase = step % VICE_BLINK_CYCLE;
    const frameIdx =
      phase === VICE_BLINK_CYCLE - 3 ? 1
      : phase === VICE_BLINK_CYCLE - 2 ? 2
      : phase === VICE_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = this.viceStaffFrames[frameIdx];
    if (tex && this.viceStaffSpr.texture !== tex) {
      this.viceStaffSpr.texture = tex;
    }
  }

  // ---- Director room scenic dynamics (~5fps quantized) ----

  buildDirectorScenic(): void {
    this.directorPhoto = true;
    const dir = new Container();
    dir.label = 'director-scenic';
    const sheet = getTexture('rooms/props/director_staff_sheet.png');
    if (sheet) {
      for (let i = 0; i < 4; i++) {
        this.directorStaffFrames.push(
          sliceSheetRect(sheet, i * DIRECTOR_FRAME_W, 0, DIRECTOR_FRAME_W, DIRECTOR_FRAME_H)
        );
      }
    }

    if (this.directorStaffFrames.length > 0) {
      const spr = new Sprite(this.directorStaffFrames[0]);
      spr.label = 'director-staff';
      spr.anchor.set(0.5, 1);
      spr.position.set(DIRECTOR_STAFF_POS.cx, DIRECTOR_STAFF_POS.baseY);
      spr.width = DIRECTOR_STAFF_W;
      spr.height = DIRECTOR_STAFF_H;
      dir.addChild(spr);
      this.directorStaffSpr = spr;
    }

    // Desk-front strip over the CEO: a pixel-exact slice of the
    // backdrop photo, so the seam is invisible and the desk truly hides
    // his lower body. Skipped when the texture failed to load.
    const deskFront = getTexture('rooms/props/director_desk_front.png');
    if (deskFront) {
      const cover = new Sprite(deskFront);
      cover.label = 'director-desk-front';
      cover.position.set(DIRECTOR_DESK_FRONT_POS.x, DIRECTOR_DESK_FRONT_POS.y);
      cover.width = DIRECTOR_DESK_FRONT_W;
      cover.height = DIRECTOR_DESK_FRONT_H;
      dir.addChild(cover);
    }

    this.container.addChildAt(dir, 1);
    this.directorC = dir;
  }

  private updateDirectorScenic(time: number): void {
    // Blink on the strictly quantized ~5fps step clock: open eyes (f0)
    // for most of the ~4.4 s cycle, then f1 -> f2 -> f1 for one step
    // each; the room phase offset (4400 ms) is exactly one full cycle,
    // so it lands back on phase 0.
    if (!this.directorStaffSpr || this.directorStaffFrames.length === 0) return;
    const step = Math.floor(time * 5) + DIRECTOR_BLINK_PHASE;
    const phase = step % DIRECTOR_BLINK_CYCLE;
    const frameIdx =
      phase === DIRECTOR_BLINK_CYCLE - 3 ? 1
      : phase === DIRECTOR_BLINK_CYCLE - 2 ? 2
      : phase === DIRECTOR_BLINK_CYCLE - 1 ? 1
      : 0;
    const tex = this.directorStaffFrames[frameIdx];
    if (tex && this.directorStaffSpr.texture !== tex) {
      this.directorStaffSpr.texture = tex;
    }
  }

  // ---- Gate street ambient (photo gate only) ----

  /** Build the street walker behind the wall corner mask. Missing textures skip; the game keeps running. */
  buildGateStreet(hasPhoto: boolean): void {
    this.gatePhoto = hasPhoto;
    const street = new Container();
    street.label = 'gate-street';
    // Wall-corner mask: the visible region is the polygon left of the wall
    // line (photo frame [(0,0),(249,0),(221,620),(0,620)] halved).
    const mask = new Graphics();
    mask.poly([0, 0, 124.5, 0, 110.5, ROOM_H, 0, ROOM_H]).fill(0xffffff);
    street.addChild(mask);
    const frames: Texture[] = [];
    for (let i = 0; i < 8; i++) {
      const t = getTexture(`rooms/props/walk_${i}.png`);
      if (!t) break;
      frames.push(t);
    }
    if (frames.length === 8) {
      this.walkFrames = frames;
      const spr = new Sprite(frames[0]);
      spr.label = 'gate-walker';
      spr.anchor.set(0.5, 1);
      spr.mask = mask;
      street.addChild(spr);
      this.walkSpr = spr;
      this.layoutWalker();
    }
    this.container.addChildAt(street, 1);
    this.streetC = street;
  }

  /** Walker pose at ~5fps stepped progress along the 14-segment zigzag foot path. */
  private layoutWalker(): void {
    const spr = this.walkSpr;
    if (!spr || this.walkFrames.length === 0) return;
    const tex0 = this.walkFrames[0];
    if (!tex0) return;
    const walkTStep = Math.floor(this.walkT * 5) / 5;
    const t = Math.min(1, walkTStep / GATE_WALK_SECONDS);
    // Foot path (photo frame halved): near (73,233) -> far (109.5,169) in 14 zigzag segments.
    const segF = t * GATE_WALK_SEGMENTS;
    const segIdx = Math.min(GATE_WALK_SEGMENTS - 1, Math.floor(segF));
    const localT = segF - segIdx;
    const pA = GATE_WALK_POINTS[segIdx]!;
    const pB = GATE_WALK_POINTS[segIdx + 1]!;
    const x = Math.round(pA.x + (pB.x - pA.x) * localT);
    const y = Math.round(pA.y + (pB.y - pA.y) * localT);
    const h = (60 + (20 - 60) * t) * GATE_WALKER_SCALE;
    const scale = h / tex0.height;
    // Frames advance with stepped distance travelled: one frame per 9*scale units.
    const step = 9 * scale;
    const frame = step > 0 ? Math.floor(this.walkDist / step) % 8 : 0;
    const ftex = this.walkFrames[frame] ?? tex0;
    if (spr.texture !== ftex) spr.texture = ftex;
    spr.scale.set(scale);
    spr.position.set(x, y);
  }

  /** Per-frame street update (only called while the gate room is visible). */
  private updateGateStreet(dt: number): void {
    if (this.walkSpr && !this.walkDone) {
      this.walkT += dt;
      const walkTStep = Math.floor(this.walkT * 5) / 5;
      const t = Math.min(1, walkTStep / GATE_WALK_SECONDS);
      this.walkDist = GATE_WALK_LEN * t;
      this.layoutWalker();
      if (this.walkT >= GATE_WALK_SECONDS) {
        this.walkDone = true;
        this.walkSpr.visible = false;
      }
    }
  }

  /** One pass per viewing: restart the walker when the gate room leaves the view. */
  resetGateWalk(): void {
    this.walkT = 0;
    this.walkDist = 0;
    this.walkDone = false;
    if (this.walkSpr) {
      this.walkSpr.visible = true;
      this.layoutWalker();
    }
  }
}


// ---------------------------------------------------------------------------
// Static scenic wall + floor per country (port of the Canvas2D decor).
// ---------------------------------------------------------------------------

function drawScenic(g: Graphics, art: RoomArtImpl, def: RoomDef, country: CountryId): void {
  const floorY = WALL_H;
  const floorH = ROOM_H - WALL_H;

  if (def.id === 'gate') {
    vgrad(g, -16, 0, ROOM_W + 32, WALL_H, '#7DD3FC', '#E0F2FE');
    box(g, 18, 34, ROOM_W - 36, WALL_H - 34, 0xe2e8f0, 2.5, 3);
    box(g, 18, 34, ROOM_W - 36, 10, 0x94a3b8);
    for (let w = 0; w < 6; w++) {
      const wx = 30 + (w * (ROOM_W - 60)) / 6;
      box(g, wx, 56, 30, 26, 0x38bdf8, 2, 3);
      box(g, wx, 94, 30, 26, 0x38bdf8, 2, 3);
    }
    box(g, ROOM_W / 2 - 20, WALL_H - 44, 40, 44, 0x334155, 2.5, 3);
    // Pavement runs deep toward the viewer; the street is a thin
    // ground band flush with the bottom frame edge.
    box(g, 0, floorY, ROOM_W, floorH - 12, 0xcbd5e1);
    box(g, 0, floorY + floorH - 12, ROOM_W, 12, 0x475569);
    for (let d = 0; d < 7; d++) {
      box(g, 12 + (d * (ROOM_W - 24)) / 7, floorY + floorH - 8, 34, 3, 0xf8fafc);
    }
    // Barrier arm: post base on the pavement back lane (202).
    contactShadow(g, ROOM_W - 103, 202, 14);
    box(g, ROOM_W - 108, floorY + 6, 10, 30, 0x1e293b, 2, 2);
    box(g, ROOM_W - 108, floorY + 6, 10, 5, 0xfacc15);
    for (let b = 0; b < 4; b++) {
      box(g, ROOM_W - 98 + b * 16, floorY + 12, 16, 6, b % 2 ? 0xf8fafc : 0xdc2626, 1.5, 2);
    }
    // Camera pole: base on the pavement back lane (202).
    contactShadow(g, 28, 202, 10);
    box(g, 26, 52, 5, 150, 0x334155);
    box(g, 23, 44, 12, 9, 0x0f172a, 2, 2);
    // Clouds
    g.circle(90, 18, 10).fill({ color: 0xffffff, alpha: 0.85 });
    g.circle(104, 20, 8).fill({ color: 0xffffff, alpha: 0.85 });
    g.circle(ROOM_W - 90, 16, 9).fill({ color: 0xffffff, alpha: 0.85 });
    return;
  }

  if (country === 'japan') {
    vgrad(g, -16, 0, ROOM_W + 32, WALL_H, '#1E0E2B', '#6B214B');
    g.moveTo(ROOM_W - 140, WALL_H - 10).lineTo(ROOM_W - 80, 28).lineTo(ROOM_W - 20, WALL_H - 10).closePath().fill(0x311440);
    g.moveTo(ROOM_W - 95, 56).lineTo(ROOM_W - 80, 28).lineTo(ROOM_W - 65, 56).lineTo(ROOM_W - 74, 50)
      .lineTo(ROOM_W - 86, 53).closePath().fill(0xfffdf7);
    for (let p = 0; p < 3; p++) box(g, 28 - p * 3, 42 + p * 16, 26 + p * 6, 6, 0x1d0c26);
    box(g, ROOM_W - 130, 8, 120, 8, 0x422415, 0, 3);
    box(g, 0, floorY, ROOM_W, floorH, 0x7c4927);
    for (let py = floorY; py < ROOM_H; py += 18) {
      g.moveTo(0, py).lineTo(ROOM_W, py).stroke({ width: 1.5, color: 0x4a2a14 });
    }
    // Stone lantern body is drawn in drawStageFurniture (the scenic
    // floor is covered by the stage band); only its lamp point is here.
    art.addLamp(ROOM_W - 38, FURN_BASE_Y - 13);
  } else if (country === 'vietnam') {
    vgrad(g, -16, 0, ROOM_W + 32, WALL_H, '#0F1E24', '#2D5943');
    for (let tt = 0; tt < 4; tt++) {
      g.ellipse(110 + tt * 75, 80 + tt * 20, 100, 24).fill(0x22543d);
    }
    box(g, 0, 0, ROOM_W, 14, 0x855928);
    g.circle(60, 36, 10).fill(0xdc2626).stroke({ width: 2, color: INK });
    g.circle(ROOM_W - 60, 36, 10).fill(0xffd23f).stroke({ width: 2, color: INK });
    art.addLamp(60, 36);
    art.addLamp(ROOM_W - 60, 36);
    box(g, 0, floorY, ROOM_W, floorH, 0x8c6737);
    for (let bx = 0; bx < ROOM_W; bx += 22) {
      g.moveTo(bx, floorY).lineTo(bx, ROOM_H).stroke({ width: 2, color: 0x573d1e });
    }
  } else if (country === 'usa') {
    vgrad(g, -16, 0, ROOM_W + 32, WALL_H, '#0A0F1D', '#1A243D');
    for (let b = 0; b < 6; b++) {
      const bx = 30 + b * 68;
      const bh = 50 + (b % 3) * 35;
      box(g, bx, WALL_H - bh, 54, bh, 0x111827, 2, 2);
      for (let wy = WALL_H - bh + 8; wy < WALL_H - 8; wy += 10) {
        box(g, bx + 8, wy, 6, 4, 0xffd23f);
        box(g, bx + 24, wy, 6, 4, 0xffd23f);
        box(g, bx + 40, wy, 6, 4, 0xffd23f);
      }
    }
    g.moveTo(0, 12).quadraticCurveTo(ROOM_W * 0.5, 32, ROOM_W, 12)
      .stroke({ width: 1.5, color: 0xffb703, alpha: 0.4 });
    box(g, 0, floorY, ROOM_W, floorH, 0x5a3127);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        g.rect(c * (ROOM_W / 8), floorY + r * (floorH / 4), ROOM_W / 8, floorH / 4)
          .stroke({ width: 1.5, color: 0x381c15 });
      }
    }
  } else if (country === 'korea') {
    vgrad(g, -16, 0, ROOM_W + 32, WALL_H, '#100720', '#251240');
    g.moveTo(0, 20).quadraticCurveTo(90, 15, 120, 34).lineTo(0, 42).closePath().fill(0x1e293b);
    box(g, ROOM_W - 130, 24, 46, 26, 0x09040f);
    g.rect(ROOM_W - 130, 24, 46, 26).stroke({ width: 2, color: 0x1ccad8 });
    box(g, ROOM_W - 74, 24, 56, 26, 0x09040f);
    g.rect(ROOM_W - 74, 24, 56, 26).stroke({ width: 2, color: 0xfb7185 });
    box(g, 0, floorY, ROOM_W, floorH, 0x2b3342);
    box(g, 0, floorY + 12, ROOM_W, 4, 0xffd23f);
  } else if (country === 'china') {
    vgrad(g, -16, 0, ROOM_W + 32, WALL_H, '#130B1E', '#2D1B3E');
    g.moveTo(30, WALL_H).lineTo(85, 18).lineTo(140, WALL_H).closePath().fill(0x261f34);
    box(g, 0, 0, ROOM_W, 12, 0x831843);
    box(g, 50, 12, 10, 16, 0xdc2626, 1.5, 2);
    box(g, ROOM_W - 50, 12, 10, 16, 0xdc2626, 1.5, 2);
    box(g, 0, floorY, ROOM_W, floorH, 0x3e374d);
    for (let c = 0; c < 8; c++) {
      g.rect(c * 57, floorY, 57, floorH).stroke({ width: 1.5, color: 0x231f2e });
    }
  } else if (country === 'brazil') {
    vgrad(g, -16, 0, ROOM_W + 32, WALL_H, '#2D0E42', '#FF7A00');
    box(g, 0, WALL_H - 26, ROOM_W, 26, 0x0e7490);
    for (let p = 0; p < 7; p++) {
      g.ellipse(34 + p * 8, 18, 22, 6).fill(0x15803d);
    }
    for (let bf = 0; bf < 10; bf++) {
      const c = bf % 3 === 0 ? 0x10b981 : bf % 2 === 0 ? 0xffd23f : 0x3b82f6;
      g.moveTo(24 + bf * 42, 6).lineTo(36 + bf * 42, 18).lineTo(12 + bf * 42, 18).closePath().fill(c);
    }
    box(g, 0, floorY, ROOM_W, floorH, 0x8b5a2b);
    for (let py = floorY; py < ROOM_H; py += 16) {
      g.moveTo(0, py).lineTo(ROOM_W, py).stroke({ width: 1.5, color: 0x573618 });
    }
  } else {
    // Global gothic office. Data screen sits right of the wall sign
    // (sign occupies x 34-150) so the two wall objects never overlap.
    vgrad(g, -16, 0, ROOM_W + 32, WALL_H, '#1E1230', '#0D0617');
    box(g, 330, 32, 110, 55, 0x071d2b);
    g.rect(330, 32, 110, 55).stroke({ width: 2.5, color: 0x2dd4bf });
    for (const pt of [0.3, 0.7]) {
      const lx = ROOM_W * pt;
      box(g, lx - 1.5, 0, 3, 24, 0x09040f);
      g.circle(lx, 24, 8).fill(0xffb703).stroke({ width: 2, color: INK });
      art.addLamp(lx, 30);
    }
  }
}

// Common floor plane + furniture for indoor rooms (port of legacy overlay).
// Furniture bases sit at the back floor lane (FURN_BASE_Y = 206) with
// contact shadows: actors render above room art, so back-lane bases
// keep every character in front of the furniture (no "standing on
// the desk" overlap). See docs/room-floor-wall.md.
function drawStageFurniture(g: Graphics, country: CountryId): void {
  const floorY = WALL_H;
  const base = FURN_BASE_Y;
  // One continuous floor plane from the wall base to the bottom
  // frame edge: plank rows widen toward the viewer and run past
  // the frame, so no floor edge or empty strip sits under the
  // standing area (docs/room-floor-wall.md).
  box(g, 0, floorY, ROOM_W, ROOM_H - WALL_H, 0xefe3c8);
  box(g, 0, 188, ROOM_W, 27, 0xe9d8b0);
  box(g, 0, 247, ROOM_W, 37, 0xe9d8b0);
  for (let px = 76; px < ROOM_W; px += 76) box(g, px, floorY + 6, 2, ROOM_H - WALL_H - 12, 0xd9c08f);
  for (const rowY of [188, 215, 247, 284]) box(g, 0, rowY, ROOM_W, 1.5, 0xd9c08f);
  // Skirting board at the wall/floor junction.
  box(g, 0, floorY, ROOM_W, 3, 0x8a6d3b);
  // Locker (floor, back lane)
  contactShadow(g, 48, base, 24);
  box(g, 30, base - 88, 36, 88, 0x5b7c99, 2, 3);
  box(g, 36, base - 80, 24, 3, 0x3d5a73);
  box(g, 36, base - 74, 24, 3, 0x3d5a73);
  box(g, 57, base - 52, 4, 12, 0x3d5a73);
  // Water cooler (floor, back lane)
  contactShadow(g, 135, base, 19);
  box(g, 126, base - 78, 18, 26, 0xbfe8ff, 2, 3);
  box(g, 122, base - 52, 26, 52, 0xf2f2f2, 2, 3);
  box(g, 127, base - 44, 5, 5, 0xd92b2b);
  box(g, 138, base - 44, 5, 5, 0x2e7cd6);
  // Desk + monitor (floor, back lane; monitor stand touches desktop)
  contactShadow(g, 252, base, 52);
  box(g, 206, base - 34, 92, 7, 0x8a5a2b, 2, 2);
  box(g, 211, base - 27, 6, 27, 0x8a5a2b);
  box(g, 287, base - 27, 6, 27, 0x8a5a2b);
  box(g, 236, base - 60, 34, 24, 0x1f2937, 2, 2);
  box(g, 239, base - 57, 28, 18, 0x7dd3fc);
  box(g, 250, base - 36, 6, 3, 0x1f2937);
  if (country === 'japan') {
    // Stone lantern (floor, back lane)
    contactShadow(g, ROOM_W - 38, base, 15);
    box(g, ROOM_W - 48, base - 24, 20, 24, 0x475569, 2, 3);
    box(g, ROOM_W - 44, base - 20, 12, 10, 0xffd23f);
  }
  // Floor lane guides
  for (const d of [0.16, 0.36, 0.56, 0.76]) {
    const y = roomFloorY(d) + 4;
    g.moveTo(8, y).lineTo(ROOM_W - 8, y).stroke({ width: 1.6, color: 0xffd23f, alpha: 0.08 });
  }
}

function drawSignatureProps(g: Graphics, def: RoomDef): void {
  const propX = ROOM_W * 0.52;
  const propY = 132;
  if (def.id === 'security') {
    // Wall-mounted monitor bank: bracket plate + arm above the frame.
    box(g, propX - 14, propY - 58, 28, 5, 0x334155, 1.5, 2);
    box(g, propX - 4, propY - 54, 8, 8, 0x334155);
    box(g, propX - 38, propY - 46, 76, 42, 0x1e293b, 2.5, 4);
  } else if (def.id === 'it' || def.id === 'marketing') {
    // Wall-mounted chart screen: bracket plate + arm above the frame.
    box(g, propX - 14, propY - 66, 28, 5, 0x334155, 1.5, 2);
    box(g, propX - 4, propY - 62, 8, 8, 0x334155);
    box(g, propX - 48, propY - 54, 96, 48, 0x0f172a, 2.5, 4);
    g.moveTo(propX - 40, propY - 22).lineTo(propX - 16, propY - 34).lineTo(propX + 10, propY - 28)
      .lineTo(propX + 40, propY - 46).stroke({ width: 2.5, color: hex(def.accentColor) });
  } else if (def.id === 'vice_director') {
    // Boss ensemble stands on the floor back lane: grand desk base =
    // FURN_BASE_Y (206), chair behind it, coins touch the desktop.
    const bossX = ROOM_W - 90;
    const bossY = FURN_BASE_Y - 48; // chair base line (158)
    box(g, bossX - 26, bossY - 66, 52, 66, 0x4a1030, 3, 5); // chair
    box(g, bossX - 20, bossY - 32, 40, 30, 0x1f2937, 2.5, 4); // suit
    box(g, bossX - 3, bossY - 30, 6, 16, 0xe11d48);
    g.circle(bossX, bossY - 38, 13).fill(0xf3c09a).stroke({ width: 2.5, color: INK });
    g.moveTo(bossX - 12, bossY - 48).lineTo(bossX - 12, bossY - 58).lineTo(bossX - 6, bossY - 51)
      .lineTo(bossX, bossY - 60).lineTo(bossX + 6, bossY - 51).lineTo(bossX + 12, bossY - 58)
      .lineTo(bossX + 12, bossY - 48).closePath().fill(0xffd23f).stroke({ width: 2, color: INK });
    contactShadow(g, ROOM_W - 90, FURN_BASE_Y, 54);
    box(g, ROOM_W - 138, FURN_BASE_Y - 60, 96, 60, 0x3b1e0d, 3, 4); // grand desk
    for (let i = 0; i < 4; i++) box(g, ROOM_W - 130 + i * 20, FURN_BASE_Y - 70, 16, 10, 0xffb703, 1.5, 2);
  }
}

export function buildRoomArt(
  def: RoomDef,
  roomState: RoomState,
  lang: Language,
  country: CountryId,
  cacheResolution: number
): RoomArt {
  const art = new RoomArtImpl(def, country, cacheResolution);
  // Far layer: scenic wall + distance haze (slightly faded so the
  // floor and actors read as nearer planes).
  const bg = new Graphics();
  // Photo backdrops as the bottom-most layer of backC (fallback: code-drawn scenic).
  const gatePhoto = def.id === 'gate' ? getTexture('rooms/gate_bg.png') : null;
  const securityPhoto = def.id === 'security' ? getTexture('rooms/security_bg.png') : null;
  const receptionPhoto = def.id === 'reception' ? getTexture('rooms/reception_bg.png') : null;
  const salesPhoto = def.id === 'sales' ? getTexture('rooms/sales_bg.png') : null;
  const accountingPhoto = def.id === 'accounting' ? getTexture('rooms/accounting_bg.png') : null;
  const hrPhoto = def.id === 'hr' ? getTexture('rooms/hr_bg.png') : null;
  const itPhoto = def.id === 'it' ? getTexture('rooms/it_bg.png') : null;
  const marketingPhoto = def.id === 'marketing' ? getTexture('rooms/marketing_bg.png') : null;
  const pantryPhoto = def.id === 'pantry' ? getTexture('rooms/pantry_bg.png') : null;
  const vicePhoto = def.id === 'vice_director' ? getTexture('rooms/vice_director_bg.png') : null;
  const directorPhoto = def.id === 'director' ? getTexture('rooms/director_bg.png') : null;
  const backdropPhoto = gatePhoto ?? securityPhoto ?? receptionPhoto ?? salesPhoto ?? accountingPhoto ?? hrPhoto ?? itPhoto ?? marketingPhoto ?? pantryPhoto ?? vicePhoto ?? directorPhoto;
  // Any indoor photo backdrop: code-drawn furniture / signature props
  // are skipped for these rooms (the photo already contains them).
  const anyIndoorPhoto = !!(securityPhoto || receptionPhoto || salesPhoto || accountingPhoto || hrPhoto || itPhoto || marketingPhoto || pantryPhoto || vicePhoto || directorPhoto);
  if (backdropPhoto) {
    const photo = new Sprite(backdropPhoto);
    photo.width = ROOM_W;
    photo.height = ROOM_H;
    art.addBack(photo);
  }
  if (!backdropPhoto) {
    drawScenic(bg, art, def, country);
    if (def.id !== 'gate') {
      bg.rect(-16, 0, ROOM_W + 32, WALL_H).fill({ color: 0x3b2a5e, alpha: 0.15 });
      bg.rect(-16, WALL_H - 46, ROOM_W + 32, 46).fill({ color: 0x8f7fc0, alpha: 0.1 });
      bg.rect(-16, 0, ROOM_W + 32, 26).fill({ color: 0x0d0617, alpha: 0.22 });
    }
  }
  art.addBack(bg);
  if (def.id === 'gate') art.buildGateStreet(!!gatePhoto);
  if (def.id === 'security' && securityPhoto) art.buildSecurityScenic();
  if (def.id === 'reception' && receptionPhoto) art.buildReceptionScenic();
  if (def.id === 'sales' && salesPhoto) art.buildSalesScenic();
  if (def.id === 'accounting' && accountingPhoto) art.buildAccountingScenic();
  if (def.id === 'hr' && hrPhoto) art.buildHrScenic();
  if (def.id === 'it' && itPhoto) art.buildItScenic();
  if (def.id === 'marketing' && marketingPhoto) art.buildMarketingScenic();
  if (def.id === 'pantry' && pantryPhoto) art.buildPantryScenic();
  if (def.id === 'vice_director' && vicePhoto) art.buildViceDirectorScenic();
  if (def.id === 'director' && directorPhoto) art.buildDirectorScenic();

  const g = new Graphics();
  if (def.id !== 'gate' && !anyIndoorPhoto) drawStageFurniture(g, country);
  if (!anyIndoorPhoto) drawSignatureProps(g, def);

  // Foreground frame: partition wall + border (nearest plane). The side
  // panels reach ROOM_GAP/2 past the room's own edge, so two neighbouring
  // rooms meet into ONE clean, flat dark-wall divider strip — no more
  // pillar bars between rooms.
  const fg = new Graphics();
  box(fg, -ROOM_GAP / 2, 0, 8 + ROOM_GAP / 2, ROOM_H, 0x050507);
  box(fg, ROOM_W - 8, 0, 8 + ROOM_GAP / 2, ROOM_H, 0x050507);
  box(fg, -ROOM_GAP / 2, 0, ROOM_W + ROOM_GAP, 8, 0x050507);
  fg.rect(0, 0, ROOM_W, ROOM_H).stroke({ width: 2, color: 0x050507 });
  art.addForeground(fg);

  // Room name plaque
  const plaqueW = 160;
  box(g, ROOM_W / 2 - plaqueW / 2, 2, plaqueW, 20, 0x221338, 0, 4);
  g.roundRect(ROOM_W / 2 - plaqueW / 2, 2, plaqueW, 20, 4).stroke({ width: 1.8, color: 0xffb703 });
  const title = `${def.order + 1}. ${getRoomName(lang, def.id, def.defaultName)}`.toUpperCase();
  art.addStatic(g);
  art.addStaticText(makeText(title, 12, 0xffd23f, 2.5, plaqueW - 10), ROOM_W / 2, 13);

  // Humorous wall sign (art hidden for now — see SHOW_TRAP_SIGN_ART)
  if (SHOW_TRAP_SIGN_ART) {
  const { signText, subSignText } = getRoomSignLocalized(lang, def.id, def.signText, def.subSignText);
  const sign = new Container();
  // Gate: sign sits on the facade's lower band, clear of the windows.
  sign.position.set(92, def.id === 'gate' ? 140 : 56);
  sign.rotation = -0.05;
  const sg = new Graphics();
  box(sg, -58, -20, 116, 40, 0x140a22, 2.5, 4);
  box(sg, -55, -17, 110, 16, hex(def.accentColor), 0, 3);
  sign.addChild(sg);
  const st1 = makeText(signText, 9.7, 0xfffdf7, 2.5, 106);
  st1.position.set(0, -9);
  const st2 = makeText(subSignText, 8.8, 0xffd23f, 2, 106);
  st2.position.set(0, 10);
  sign.addChild(st1, st2);
  art.addStaticChild(sign);
  }

  // Korea neon sign texts (decorative, from legacy art)
  if (country === 'korea' && def.id !== 'gate') {
    art.addStaticText(makeText('카페', 11.4, 0x38bdf8, 2, 42), ROOM_W - 107, 38);
    art.addStaticText(makeText('치킨', 11.4, 0xff8ec4, 2, 52), ROOM_W - 46, 38);
  }

  // Trap box: low front-lane floor device with a contact shadow.
  // (Art hidden for now — see SHOW_TRAP_SIGN_ART; the trap still works.)
  if (SHOW_TRAP_SIGN_ART) {
  const tg = new Graphics();
  contactShadow(tg, TRAP_BOX.x + TRAP_BOX.w / 2, TRAP_BOX.y + TRAP_BOX.h, 30);
  box(tg, TRAP_BOX.x, TRAP_BOX.y, TRAP_BOX.w, TRAP_BOX.h, 0x221338, 2.5, 4);
  box(tg, TRAP_BOX.x + 4, TRAP_BOX.y + 4, TRAP_BOX.w - 8, 8, hex(def.trap.color), 0, 2);
  art.addStatic(tg);
  art.addStaticText(
    makeText(`${t(lang, 'trapLabel')}${roomState.trapLevel}`, 9.7, 0xffd23f, 2.5, TRAP_BOX.w - 10),
    TRAP_BOX.x + TRAP_BOX.w / 2,
    TRAP_BOX.y + 19
  );
  art.addStaticText(
    makeText(getTrapEffectLocalized(lang, def.trap.effect), 7.9, 0xe9d5ff, 2, TRAP_BOX.w - 10),
    TRAP_BOX.x + TRAP_BOX.w / 2,
    TRAP_BOX.y + 29
  );
  }

  art.finishStatic();
  return art;
}

export function buildLockedRoomArt(
  def: RoomDef,
  index: number,
  isFrontier: boolean,
  lang: Language,
  cacheResolution: number
): RoomArt {
  const art = new RoomArtImpl(def, 'global', cacheResolution);
  const g = new Graphics();
  box(g, 0, 0, ROOM_W, ROOM_H, 0x17102a);
  box(g, 0, 24, ROOM_W, WALL_H - 24, 0x1e1436);
  box(g, 0, WALL_H, ROOM_W, ROOM_H - WALL_H, 0x12081f);
  for (let wi = 0; wi < 3; wi++) {
    g.roundRect(36 + wi * 150, 44, 96, 86, 4).fill({ color: 0x38bdf8, alpha: 0.1 });
    g.roundRect(36 + wi * 150, 44, 96, 86, 4).stroke({ width: 2, color: 0x94a3b8, alpha: 0.25 });
  }
  g.rect(60, 233, 120, 46).fill({ color: 0x000000, alpha: 0.35 });
  g.rect(ROOM_W - 190, 233, 120, 46).fill({ color: 0x000000, alpha: 0.35 });
  g.rect(0, 0, ROOM_W, ROOM_H).stroke({ width: 3, color: INK });
  g.moveTo(18, 18).lineTo(ROOM_W - 18, ROOM_H - 18).stroke({ width: 3, color: 0x64748b, alpha: 0.55 });
  g.moveTo(ROOM_W - 18, 18).lineTo(18, ROOM_H - 18).stroke({ width: 3, color: 0x64748b, alpha: 0.55 });
  box(g, ROOM_W / 2 - 110, ROOM_H / 2 - 42, 220, 84, isFrontier ? 0x2d1b46 : 0x190e2a, 0, 6);
  g.roundRect(ROOM_W / 2 - 110, ROOM_H / 2 - 42, 220, 84, 6)
    .stroke({ width: 3, color: isFrontier ? 0xffb703 : INK });
  art.addStatic(g);
  art.addStaticText(
    makeText(
      `${index + 1}. ${getRoomName(lang, def.id, def.defaultName).toUpperCase()}`,
      18,
      isFrontier ? 0xffd23f : 0x94a3b8,
      3.5,
      212
    ),
    ROOM_W / 2,
    ROOM_H / 2 - 14
  );
  art.addStaticText(
    makeText(isFrontier ? t(lang, 'tapToUnlock') : t(lang, 'lockedWing'), 11.4, isFrontier ? 0x34d399 : 0x64748b, 2.5, 212),
    ROOM_W / 2,
    ROOM_H / 2 + 14
  );
  art.finishStatic();
  return art;
}
