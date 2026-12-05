// Room background art for the Pixi stage — a faithful port of the
// Canvas2D drawRoomBackgroundDecor (roomsRenderer.ts) to Pixi Graphics,
// restyled to the locked line standard: bold clean smooth outlines,
// flat colour, soft cel shadows (no wobbly ink).
//
// Layering inside one room (back -> front):
//   1 backdrop / scenic wall      4 furniture + trap + boss figure
//   2 floor + stage band          5 pillars, plaque, wall sign
//   3 floor lane guides           6 animated decor (dynamic Graphics)
//   7 warm lamp light (additive glow sprites)
// Layers 1-5 are static and cached as one texture per room
// (cacheAsTexture) so a visible room costs ~1 draw call; layer 6 is a
// single Graphics redrawn per frame; actors live in the stage's sorted
// actor layer between 5 and 7.

import { Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { CountryId, Language, RoomDef, RoomState } from '../../types/game';
import { getRoomName, getRoomSignLocalized, getTrapEffectLocalized, t } from '../../utils/i18n';
import { ROOM_H, ROOM_W, STAGE_BASELINE_Y, roomFloorY } from '../roomsRenderer';
import { getTexture } from './atlas';

export const INK = 0x09040f;
// Floor/wall placement law: docs/room-floor-wall.md. Wall = y < 166,
// floor = y >= 166 running unbroken to the bottom frame edge (310);
// back-lane feet = 202.4, front-lane feet = 295.6. Static furniture
// renders behind actors, so its base sits at the back lane (206);
// the trap is a low front-lane floor device (base 279).
export const FURN_BASE_Y = 206;
export const TRAP_BOX = { x: 68, y: STAGE_BASELINE_Y - 36, w: 54, h: 36 };
const WALL_H = 166;

// Gate street ambient tuning (logic units; photo frame 920x620 halved).
const GATE_CAR_CYCLE = 5; // one car every 5 s while the gate room is visible
const GATE_CAR_RUN = 4; // ...of which 4 s driving, 1 s rest
const GATE_WALK_SECONDS = 11; // walker: one pass in ~11 s
const GATE_STREET_CAR_Y_OFF = 0; // tune once in preview if the wheels float/sink

// Mosquito drift under the street lamp: per-midge sine frequencies/phases
// (continuous wander + flicker, computed from time only).
const GATE_MIDGES = [
  { fx: 0.9, fy: 1.3, gx: 2.7, gy: 3.1, fa: 2.1, px: 0.0, py: 1.7, qx: 2.9, qy: 0.4, pa: 0.8 },
  { fx: 1.1, fy: 0.8, gx: 3.3, gy: 2.3, fa: 1.7, px: 2.1, py: 0.5, qx: 1.2, qy: 2.6, pa: 2.4 },
  { fx: 0.7, fy: 1.6, gx: 2.1, gy: 2.9, fa: 2.6, px: 4.0, py: 3.3, qx: 0.7, qy: 1.9, pa: 4.1 },
  { fx: 1.4, fy: 1.0, gx: 3.9, gy: 1.8, fa: 1.3, px: 1.1, py: 2.2, qx: 3.8, qy: 0.9, pa: 3.5 },
  { fx: 1.0, fy: 1.2, gx: 2.4, gy: 3.6, fa: 1.9, px: 3.2, py: 4.4, qx: 2.0, qy: 3.1, pa: 1.6 },
];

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
  updateScenicDynamic(time: number): void;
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
  private carC: Container | null = null;
  private carBodySpr: Sprite | null = null;
  private carWheelL: Sprite | null = null;
  private carWheelR: Sprite | null = null;
  private carBodyTex: Texture | null = null;
  private carWheelTex: Texture | null = null;
  private carT = 0;
  private carAngle = 0;
  private walkSpr: Sprite | null = null;
  private walkFrames: Texture[] = [];
  private walkT = 0;
  private walkDist = 0;
  private walkDone = false;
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
    this.frontC.x = clamp(rel * 0.03, 4);
  }

  updateScenicDynamic(time: number): void {
    const dt = this.scenicLastTime < 0 ? 0 : Math.min(0.1, time - this.scenicLastTime);
    this.scenicLastTime = time;
    if (this.streetC) this.updateGateStreet(dt);
    const g = this.dynC;
    g.clear();
    const def = this.def;
    const country = this.country;

    if (def.id === 'gate') {
      if (this.gatePhoto) {
        // Camera dot on the photo: smooth sinusoidal blink, ~1.2 s period.
        const blink = 0.55 + 0.45 * Math.sin((time * Math.PI * 2) / 1.2);
        g.circle(387, 44, 2).fill({ color: 0xef4444, alpha: blink });
        // Mosquitoes under the street lamp: warm dots wandering in an
        // ellipse around (75, 27) (radii ~20 x 11) with sine drift + flicker.
        for (let i = 0; i < GATE_MIDGES.length; i++) {
          const s = GATE_MIDGES[i];
          if (!s) continue;
          const mx = 75 + 20 * Math.sin(time * s.fx + s.px) + 4 * Math.sin(time * s.gx + s.qx);
          const my = 27 + 11 * Math.sin(time * s.fy + s.py) + 3 * Math.sin(time * s.gy + s.qy);
          const ma = 0.45 + 0.35 * Math.sin(time * s.fa + s.pa);
          g.circle(mx, my, 1.5).fill({ color: 0xfacc15, alpha: ma });
        }
      } else {
        g.rect(33, 46, 4, 4).fill(Math.sin(time * 4) > 0 ? 0xef4444 : 0x7f1d1d);
      }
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

    if (this.country === 'global' && def.id !== 'gate') {
      // Warm light pools under pendant lamps (over the floor plane)
      for (const pt of [0.3, 0.7]) {
        g.ellipse(ox + ROOM_W * pt, floorY + 26, 74, 16).fill({ color: 0xffb703, alpha: 0.1 });
      }
    }

    if (def.id === 'security') {
      g.rect(ox + ROOM_W * 0.52 - 32, 132 - 40, 28, 20).fill(Math.sin(time * 5) > 0 ? 0x1ccad8 : 0x0ea5e9);
      g.rect(ox + ROOM_W * 0.52 + 4, 132 - 40, 28, 20).fill(Math.sin(time * 5) > 0 ? 0x0ea5e9 : 0x1ccad8);
    }

    // Trap trigger flash
    if (trapFlash) {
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
    this.container.destroy({ children: true });
  }

  // ---- Gate street ambient (photo gate only) ----

  /** Build the car + walker. Missing textures skip that object; the game keeps running. */
  buildGateStreet(hasPhoto: boolean): void {
    this.gatePhoto = hasPhoto;
    const street = new Container();
    street.label = 'gate-street';
    // Wall-corner mask: the visible region is the polygon left of the wall
    // line (photo frame [(0,0),(249,0),(221,620),(0,620)] halved).
    const mask = new Graphics();
    mask.poly([0, 0, 124.5, 0, 110.5, ROOM_H, 0, ROOM_H]).fill(0xffffff);
    street.addChild(mask);
    const bodyTex = getTexture('rooms/props/car_body.png');
    const wheelTex = getTexture('rooms/props/car_wheel.png');
    if (bodyTex && wheelTex) {
      this.carBodyTex = bodyTex;
      this.carWheelTex = wheelTex;
      const car = new Container();
      car.label = 'gate-car';
      const bodySpr = new Sprite(bodyTex);
      bodySpr.anchor.set(0.5, 0.5);
      car.addChild(bodySpr);
      this.carBodySpr = bodySpr;
      const wl = new Sprite(wheelTex);
      wl.anchor.set(0.5, 0.5);
      const wr = new Sprite(wheelTex);
      wr.anchor.set(0.5, 0.5);
      car.addChild(wl, wr);
      this.carWheelL = wl;
      this.carWheelR = wr;
      car.mask = mask;
      street.addChild(car);
      this.carC = car;
      this.layoutCar(0);
    }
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

  /** Car pose for run progress p (0 = far end, 1 = near end). */
  private layoutCar(p: number): void {
    const car = this.carC;
    const bodyTex = this.carBodyTex;
    const wheelTex = this.carWheelTex;
    if (!car || !bodyTex || !wheelTex) return;
    // Path (photo frame halved): far (89.5,150) -> near (0,190.5).
    const x = 89.5 + (0 - 89.5) * p;
    const y = 150 + (190.5 - 150) * p + GATE_STREET_CAR_Y_OFF;
    const w = 60 + (200 - 60) * p;
    const bodyScale = w / bodyTex.width;
    const bodyH = bodyTex.height * bodyScale;
    this.carBodySpr?.scale.set(bodyScale);
    const wheelW = 0.127 * w;
    const wheelScale = wheelW / wheelTex.width;
    const wl = this.carWheelL;
    const wr = this.carWheelR;
    if (wl) {
      wl.scale.set(wheelScale);
      wl.position.set((0.318 - 0.5) * w, (0.827 - 0.5) * bodyH);
    }
    if (wr) {
      wr.scale.set(wheelScale);
      wr.position.set((0.816 - 0.5) * w, (0.827 - 0.5) * bodyH);
    }
    car.position.set(x, y);
  }

  /** Walker pose for the current walk progress (feet on the foot path). */
  private layoutWalker(): void {
    const spr = this.walkSpr;
    if (!spr || this.walkFrames.length === 0) return;
    const tex0 = this.walkFrames[0];
    if (!tex0) return;
    const t = Math.min(1, this.walkT / GATE_WALK_SECONDS);
    // Foot path (photo frame halved): near (73,233) -> far (109.5,169).
    const x = 73 + (109.5 - 73) * t;
    const y = 233 + (169 - 233) * t;
    const h = 60 + (20 - 60) * t;
    const scale = h / tex0.height;
    // Frames advance with distance travelled: one frame per 9*scale units.
    const step = 9 * scale;
    const frame = step > 0 ? Math.floor(this.walkDist / step) % 8 : 0;
    const ftex = this.walkFrames[frame] ?? tex0;
    if (spr.texture !== ftex) spr.texture = ftex;
    spr.scale.set(scale);
    spr.position.set(x, y);
  }

  /** Per-frame street update (only called while the gate room is visible). */
  private updateGateStreet(dt: number): void {
    if (this.carC) {
      this.carT += dt;
      const phase = this.carT % GATE_CAR_CYCLE;
      if (phase < GATE_CAR_RUN) {
        const p = phase / GATE_CAR_RUN;
        const pathLen = Math.hypot(89.5, 40.5);
        const speed = pathLen / GATE_CAR_RUN;
        const w = 60 + 140 * p;
        const wheelR = (0.127 * w) / 2;
        this.carAngle -= (speed / Math.max(1, wheelR)) * dt;
        this.carC.visible = true;
        this.layoutCar(p);
        if (this.carWheelL) this.carWheelL.rotation = this.carAngle;
        if (this.carWheelR) this.carWheelR.rotation = this.carAngle;
      } else {
        this.carC.visible = false;
      }
    }
    if (this.walkSpr && !this.walkDone) {
      this.walkT += dt;
      const t = Math.min(1, this.walkT / GATE_WALK_SECONDS);
      this.walkDist = Math.hypot(36.5, 64) * t;
      this.layoutWalker();
      if (t >= 1) {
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
  // Gate test-fit: photo backdrop as the bottom-most layer (fallback: code-drawn scenic).
  const gatePhoto = def.id === 'gate' ? getTexture('rooms/gate_bg.png') : null;
  if (gatePhoto) {
    const photo = new Sprite(gatePhoto);
    photo.width = ROOM_W;
    photo.height = ROOM_H;
    art.addBack(photo);
  }
  if (!gatePhoto) drawScenic(bg, art, def, country);
  if (def.id !== 'gate') {
    bg.rect(-16, 0, ROOM_W + 32, WALL_H).fill({ color: 0x3b2a5e, alpha: 0.15 });
    bg.rect(-16, WALL_H - 46, ROOM_W + 32, 46).fill({ color: 0x8f7fc0, alpha: 0.1 });
    bg.rect(-16, 0, ROOM_W + 32, 26).fill({ color: 0x0d0617, alpha: 0.22 });
  }
  art.addBack(bg);
  if (def.id === 'gate') art.buildGateStreet(!!gatePhoto);

  const g = new Graphics();
  if (def.id !== 'gate') drawStageFurniture(g, country);
  drawSignatureProps(g, def);

  // Foreground frame: partition pillars + border (nearest plane)
  const fg = new Graphics();
  box(fg, -2, 0, 10, ROOM_H, 0x0d0617);
  box(fg, ROOM_W - 8, 0, 10, ROOM_H, 0x0d0617);
  box(fg, -2, 0, ROOM_W + 4, 8, 0x2a1842);
  fg.rect(0, 0, ROOM_W, ROOM_H).stroke({ width: 3, color: INK });
  art.addForeground(fg);

  // Room name plaque
  const plaqueW = 160;
  box(g, ROOM_W / 2 - plaqueW / 2, 2, plaqueW, 20, 0x221338, 0, 4);
  g.roundRect(ROOM_W / 2 - plaqueW / 2, 2, plaqueW, 20, 4).stroke({ width: 1.8, color: 0xffb703 });
  const title = `${def.order + 1}. ${getRoomName(lang, def.id, def.defaultName)}`.toUpperCase();
  art.addStatic(g);
  art.addStaticText(makeText(title, 12, 0xffd23f, 2.5, plaqueW - 10), ROOM_W / 2, 13);

  // Humorous wall sign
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

  // Korea neon sign texts (decorative, from legacy art)
  if (country === 'korea' && def.id !== 'gate') {
    art.addStaticText(makeText('카페', 11.4, 0x38bdf8, 2, 42), ROOM_W - 107, 38);
    art.addStaticText(makeText('치킨', 11.4, 0xff8ec4, 2, 52), ROOM_W - 46, 38);
  }

  // Trap box: low front-lane floor device with a contact shadow.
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
