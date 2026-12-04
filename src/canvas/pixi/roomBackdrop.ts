// Pixi room backdrops for the Campaign battle (mirrors the Canvas2D
// drawRoomBackdrop layout: wall band on top, deep floor below, room sign
// plaque, IN/OUT doors, per-room identity props, boss desk in the final
// room). Chuẩn nét: every shape uses thick dark outlines with round
// joins/caps, smooth curves, flat fills + soft cel-shadow shapes — the
// same clean ink as reference/dungeon-inc-real/Gameplay.png and
// style-samples/CHUAN-PHONG-CACH.png.

import { Container, FillGradient, Graphics, Sprite } from 'pixi.js';
import { RoomDef } from '../../types/game';
import { ENEMY_LANES, floorY } from '../staging';
import { FONT_RETRON, FONT_SCHOOL, makeBattleText } from './fonts';
import { glyphTexture, hexToNumber } from './particleTextures';

export const STAGE_W = 960;
export const STAGE_H = 440;
export const FLOOR_TOP = 228;
export const FLOOR_BACK_Y = 250;
export const FLOOR_SPAN = 196;
export const BASELINE_Y = 358;
export const DESK_X = 884;
export const SHREDDER_LINE_X = 792;
// Floor/wall placement law: docs/room-floor-wall.md. Wall = y < 228,
// floor = y >= 228 running to the bottom frame edge (440); back-lane
// feet = 261.8, front-lane feet = 434.2 (lanes stretched toward the
// viewer). Backdrop furniture renders behind units, so floor props
// base at the back lane (262).
export const BACK_LANE_Y = 262;

/** Elliptical contact shadow under a floor object's base. */
function contactShadow(g: Graphics, cx: number, baseY: number, rx: number): void {
  g.ellipse(cx, baseY + 3, rx * 1.3, 8).fill({ color: 0x05020a, alpha: 0.16 });
  g.ellipse(cx, baseY + 3, rx, 6).fill({ color: 0x05020a, alpha: 0.34 });
}

const OUTLINE = 0x09040f;

function outline(width = 3.5) {
  return { color: OUTLINE, width, join: 'round' as const, cap: 'round' as const };
}

function vGradient(y0: number, y1: number, c0: string, c1: string): FillGradient {
  const g = new FillGradient(0, y0, 0, y1);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}

export interface RoomBackdrop {
  container: Container;
  /** Depth parallax: wall layer lags the floor by a few px. */
  setParallax(offsetX: number): void;
  /** Shredder zone wash (camera room only). */
  setShredderVisible(visible: boolean, charges: number): void;
  /** Animate blinking props. */
  tick(time: number): void;
  destroy(): void;
}

function drawDoor(g: Graphics, x: number, accent: number): void {
  g.roundRect(x, FLOOR_TOP - 118, 52, 118, 6).fill({ color: 0x0f172a }).stroke({ color: accent, width: 3.5, join: 'round' });
  g.roundRect(x + 7, FLOOR_TOP - 110, 38, 102, 4).stroke({ color: 0x000000, alpha: 0.35, width: 2.5, join: 'round' });
  g.circle(x + 42, FLOOR_TOP - 58, 4.5).fill({ color: 0xffd23f }).stroke(outline(2));
}

function drawCrown(g: Graphics, cx: number, cy: number, s: number): void {
  g.moveTo(cx - s, cy + s * 0.5)
    .lineTo(cx - s, cy - s * 0.3)
    .lineTo(cx - s * 0.45, cy + s * 0.05)
    .lineTo(cx, cy - s * 0.62)
    .lineTo(cx + s * 0.45, cy + s * 0.05)
    .lineTo(cx + s, cy - s * 0.3)
    .lineTo(cx + s, cy + s * 0.5)
    .closePath()
    .fill({ color: 0xffd23f })
    .stroke(outline(3));
  g.circle(cx, cy + s * 0.18, s * 0.14).fill({ color: 0xe5483c }).stroke(outline(2));
}

function drawProps(wall: Graphics, floor: Graphics, roomId: string, dyn: Graphics): void {
  // Wall-mounted props go to `wall` (parallax layer), floor-standing
  // props to `floor`. Default `g` = wall for the wall-heavy rooms.
  const g = wall;
  // Static props into g; blinking lights into dyn (redrawn on tick).
  if (roomId === 'security') {
    for (let i = 0; i < 3; i++) {
      const mx = 120 + i * 92;
      // Wall mount: plate + arm above each monitor frame.
      g.roundRect(mx + 26, 100, 28, 5, 2).fill({ color: 0x334155 }).stroke(outline(2));
      g.roundRect(mx + 36, 104, 8, 5, 1).fill({ color: 0x334155 });
      g.roundRect(mx, 108, 80, 56, 5).fill({ color: 0x0b1220 }).stroke(outline(3));
    }
    contactShadow(floor, 97, BACK_LANE_Y, 34);
    floor.roundRect(70, BACK_LANE_Y - 34, 54, 10, 3).fill({ color: 0x334155 }).stroke(outline(2.5));
    floor.roundRect(92, BACK_LANE_Y - 24, 8, 24, 2).fill({ color: 0x334155 }).stroke(outline(2.5));
  } else if (roomId === 'reception') {
    const g = floor;
    contactShadow(g, 480, BACK_LANE_Y, 190);
    g.roundRect(300, BACK_LANE_Y - 52, 360, 52, 6).fill({ color: 0x5b3a1e }).stroke(outline(3.5));
    g.roundRect(290, BACK_LANE_Y - 62, 380, 12, 4).fill({ color: 0x7c4a24 }).stroke(outline(3));
    g.arc(480, BACK_LANE_Y - 62, 8, Math.PI, 0).fill({ color: 0xffd23f }).stroke(outline(2.5));
    for (const px of [120, 800]) {
      contactShadow(g, px + 15, BACK_LANE_Y, 22);
      g.roundRect(px, BACK_LANE_Y - 26, 30, 26, 4).fill({ color: 0x7c2d12 }).stroke(outline(3));
      g.circle(px + 15, BACK_LANE_Y - 44, 17).fill({ color: 0x22c55e }).stroke(outline(3));
      g.circle(px + 2, BACK_LANE_Y - 34, 11).fill({ color: 0x22c55e }).stroke(outline(3));
      g.circle(px + 28, BACK_LANE_Y - 36, 10).fill({ color: 0x16a34a }).stroke(outline(3));
    }
  } else if (roomId === 'accounting') {
    for (const sx of [110, 690]) {
      // Bookshelves stand on the floor back lane (base 262).
      contactShadow(floor, sx + 80, BACK_LANE_Y, 86);
      floor.roundRect(sx, BACK_LANE_Y - 118, 160, 118, 6).fill({ color: 0x3b2a17 }).stroke(outline(3.5));
      for (let r = 0; r < 3; r++) {
        for (let b = 0; b < 4; b++) {
          floor.roundRect(sx + 8 + b * 38, BACK_LANE_Y - 110 + r * 38, 28, 30, 3)
            .fill({ color: [0xb45309, 0x1d4ed8, 0x047857, 0xb91c1c][(r + b) % 4] })
            .stroke(outline(2.5));
        }
      }
    }
    g.roundRect(440, 116, 80, 60, 6).stroke({ color: 0xd6a94a, width: 4, join: 'round' });
    for (let i = 0; i < 5; i++) g.circle(456 + i * 12, 136 + (i % 2) * 18, 5).fill({ color: 0xfde68a }).stroke(outline(2));
  } else if (roomId === 'hr') {
    g.roundRect(320, 104, 320, 104, 6).fill({ color: 0x8a5a2b }).stroke(outline(3.5));
    for (let i = 0; i < 8; i++) {
      g.roundRect(332 + (i % 4) * 76, 114 + Math.floor(i / 4) * 48, 56, 38, 3).fill({ color: 0xf8fafc }).stroke(outline(2.5));
    }
    contactShadow(floor, 131, BACK_LANE_Y, 22);
    floor.roundRect(118, BACK_LANE_Y - 66, 26, 40, 4).fill({ color: 0x38bdf8 }).stroke(outline(3));
    floor.roundRect(114, BACK_LANE_Y - 28, 34, 28, 4).fill({ color: 0xe2e8f0 }).stroke(outline(3));
  } else if (roomId === 'sales') {
    g.roundRect(360, 100, 240, 96, 6).fill({ color: 0xf8fafc }).stroke(outline(3.5));
    g.moveTo(376, 178).lineTo(440, 150).lineTo(500, 160).lineTo(580, 112).stroke({ color: 0x16a34a, width: 5, cap: 'round', join: 'round' });
    for (const dx of [130, 250, 660]) {
      contactShadow(floor, dx + 42, BACK_LANE_Y, 48);
      floor.roundRect(dx, BACK_LANE_Y - 30, 84, 30, 4).fill({ color: 0x4a2c14 }).stroke(outline(3));
      floor.roundRect(dx + 26, BACK_LANE_Y - 44, 30, 16, 3).fill({ color: 0x111827 }).stroke(outline(2.5));
      floor.circle(dx + 41, BACK_LANE_Y - 36, 4).fill({ color: 0xfacc15 });
    }
  } else if (roomId === 'it') {
    for (const rx of [120, 730]) {
      // Server racks stand on the floor back lane (base 262).
      contactShadow(floor, rx + 55, BACK_LANE_Y, 60);
      floor.roundRect(rx, BACK_LANE_Y - 122, 110, 122, 6).fill({ color: 0x0b1220 }).stroke(outline(3.5));
      for (let r = 0; r < 5; r++) {
        floor.roundRect(rx + 8, BACK_LANE_Y - 114 + r * 23, 94, 17, 3).fill({ color: 0x1e293b }).stroke(outline(2));
        floor.roundRect(rx + 30, BACK_LANE_Y - 109 + r * 23, 44, 4, 2).fill({ color: 0x38bdf8 });
      }
    }
  } else if (roomId === 'marketing') {
    const cols = [0xf472b6, 0x38bdf8, 0xfacc15];
    for (let i = 0; i < 3; i++) {
      const px = 150 + i * 240;
      g.roundRect(px, 102, 150, 104, 6).fill({ color: 0xf8fafc }).stroke(outline(3.5));
      g.roundRect(px + 10, 112, 130, 62, 4).fill({ color: cols[i] }).stroke(outline(2.5));
      g.roundRect(px + 10, 182, 130, 8, 3).fill({ color: 0xe5e7eb });
      g.roundRect(px + 10, 194, 90, 8, 3).fill({ color: 0xe5e7eb });
    }
  } else if (roomId === 'vice_director') {
    g.roundRect(330, 56, 300, 140, 6).fill({ color: 0x16283f }).stroke(outline(3.5));
    g.roundRect(338, 64, 284, 124, 4).fill({ color: 0x1e3a5c });
    g.moveTo(480, 56).lineTo(480, 196).stroke({ color: 0x0b1220, width: 6, cap: 'round' });
    for (const tx of [130, 760]) {
      g.roundRect(tx, 150, 90, 10, 3).fill({ color: 0x3b2a17 }).stroke(outline(2.5));
      g.roundRect(tx, 196, 90, 10, 3).fill({ color: 0x3b2a17 }).stroke(outline(2.5));
      // Shelf brackets under each board; crowns rest on the boards.
      g.roundRect(tx + 8, 160, 6, 8, 2).fill({ color: 0x3b2a17 }).stroke(outline(2));
      g.roundRect(tx + 76, 160, 6, 8, 2).fill({ color: 0x3b2a17 }).stroke(outline(2));
      g.roundRect(tx + 8, 206, 6, 8, 2).fill({ color: 0x3b2a17 }).stroke(outline(2));
      g.roundRect(tx + 76, 206, 6, 8, 2).fill({ color: 0x3b2a17 }).stroke(outline(2));
      drawCrown(g, tx + 24, 144.5, 11);
      drawCrown(g, tx + 62, 190.5, 11);
    }
    floor.roundRect(430, FLOOR_TOP + 40, 530, 26, 6).fill({ color: 0xb91c1c, alpha: 0.4 });
  } else if (roomId === 'admin') {
    const g = floor;
    // Clerical: paper stacks + printer (floor, back lane).
    for (const sx of [140, 700]) {
      contactShadow(g, sx + 36, BACK_LANE_Y, 38);
      for (let i = 0; i < 3; i++) {
        g.roundRect(sx + i * 4, BACK_LANE_Y - 10 - i * 9, 64, 10, 2).fill({ color: 0xf8fafc }).stroke(outline(2.5));
      }
    }
    contactShadow(g, 480, BACK_LANE_Y, 64);
    g.roundRect(420, BACK_LANE_Y - 44, 120, 44, 6).fill({ color: 0x334155 }).stroke(outline(3.5));
    g.roundRect(448, BACK_LANE_Y - 58, 64, 20, 3).fill({ color: 0xf8fafc }).stroke(outline(2.5));
    g.circle(522, BACK_LANE_Y - 32, 4).fill({ color: 0x4ade80 });
  }
  void dyn;
}

function drawDynLights(dyn: Graphics, roomId: string, time: number): void {
  dyn.clear();
  if (roomId === 'security') {
    for (let i = 0; i < 3; i++) {
      const mx = 120 + i * 92;
      const alert = i === 1 && Math.sin(time * 5) > 0;
      dyn.roundRect(mx + 5, 113, 70, 46, 3).fill({ color: alert ? 0x7f1d1d : 0x14532d });
      dyn.moveTo(mx + 8, 140 + Math.sin(time * 3 + i) * 8)
        .lineTo(mx + 72, 132 + Math.cos(time * 2.4 + i) * 8)
        .stroke({ color: 0x4ade80, width: 2.5, cap: 'round' });
    }
  } else if (roomId === 'it') {
    for (const rx of [120, 730]) {
      for (let r = 0; r < 5; r++) {
        const on = Math.sin(time * 4 + r * 1.7 + rx) > 0;
        dyn.circle(rx + 18, BACK_LANE_Y - 106 + r * 23, 3.6).fill({ color: on ? 0x4ade80 : 0x166534 });
      }
    }
  }
}

export function buildRoomBackdrop(
  def: RoomDef | undefined,
  opts: { isFinalRoom: boolean; roomName: string; isArena?: boolean; countrySign?: string }
): RoomBackdrop {
  const container = new Container();
  // Depth layers (Phần 1B 2D depth pass): the wall layer lags the
  // floor slightly during camera slides (parallax), warm oil-lamp
  // glows sit on the wall with light pools on the floor.
  const wallLayer = new Container();
  const floorLayer = new Container();
  const g = new Graphics();
  const wallG = new Graphics();
  const dyn = new Graphics();
  // Floor-layer dynamics (IT rack lights ride the floor parallax
  // with the racks they belong to).
  const dynFloor = new Graphics();
  const shredder = new Graphics();
  wallLayer.addChild(wallG, dyn);
  floorLayer.addChild(g, dynFloor, shredder);
  container.addChild(wallLayer, floorLayer);

  const accent = def ? hexToNumber(def.accentColor) : 0x6b4a26;
  // Wall + floor.
  wallG.rect(-30, 0, STAGE_W + 60, FLOOR_TOP).fill({ fill: vGradient(0, FLOOR_TOP, def?.wallColorTop ?? '#2B1B45', def?.wallColorBottom ?? '#1B1030') });
  g.rect(0, FLOOR_TOP, STAGE_W, STAGE_H - FLOOR_TOP).fill({ fill: vGradient(FLOOR_TOP, STAGE_H, def?.floorColorA ?? '#4A3319', def?.floorColorB ?? '#2E1F0E') });
  g.rect(0, FLOOR_TOP, STAGE_W, 5).fill({ color: accent });
  g.moveTo(0, FLOOR_TOP).lineTo(STAGE_W, FLOOR_TOP).stroke({ color: OUTLINE, width: 3 });

  // Warm oil-lamp light: additive glows on the wall + pools on the
  // floor (the father's amber accent), flickering gently in tick().
  const lampGlows: Sprite[] = [];
  for (const lx of [150, STAGE_W - 150]) {
    const glow = new Sprite(glyphTexture('glow'));
    glow.anchor.set(0.5);
    glow.tint = 0xffb84d;
    glow.blendMode = 'add';
    glow.alpha = 0.2;
    glow.width = 380;
    glow.height = 300;
    glow.position.set(lx, FLOOR_TOP - 110);
    wallLayer.addChild(glow);
    lampGlows.push(glow);
    const pool = new Sprite(glyphTexture('glow'));
    pool.anchor.set(0.5);
    pool.tint = 0xffb84d;
    pool.blendMode = 'add';
    pool.alpha = 0.1;
    pool.width = 340;
    pool.height = 110;
    pool.position.set(lx, FLOOR_TOP + 66);
    floorLayer.addChild(pool);
    lampGlows.push(pool);
    // Lamp fixture: small wall sconce with a warm bulb.
    wallG.roundRect(lx - 4, FLOOR_TOP - 128, 8, 26, 3).fill({ color: 0x3a2a17 }).stroke(outline(2.5));
    wallG.circle(lx, FLOOR_TOP - 136, 9).fill({ color: 0xffe9a8 }).stroke(outline(2.5));
    wallG.moveTo(lx - 14, FLOOR_TOP - 148).lineTo(lx + 14, FLOOR_TOP - 148).lineTo(lx + 7, FLOOR_TOP - 134).lineTo(lx - 7, FLOOR_TOP - 134).closePath().fill({ color: 0x8a5a2b }).stroke(outline(2.5));
  }
  // Floor plank lines (perspective-ish, smooth).
  for (let i = 1; i <= 5; i++) {
    const tt = i / 6;
    const y = FLOOR_TOP + (STAGE_H - FLOOR_TOP) * tt * tt * 0.4 + (STAGE_H - FLOOR_TOP) * tt * 0.6;
    g.moveTo(0, y).lineTo(STAGE_W, y).stroke({ color: 0x0a0602, alpha: 0.4, width: 2, cap: 'round' });
  }
  for (let i = 0; i <= 8; i++) {
    const xTop = 60 + i * 105;
    g.moveTo(xTop, FLOOR_TOP + 4).lineTo(xTop + (i - 4) * 14, STAGE_H).stroke({ color: 0x0a0602, alpha: 0.26, width: 2, cap: 'round' });
  }
  if (!opts.isArena) {
    for (const d of ENEMY_LANES) {
      const y = floorY(d, FLOOR_BACK_Y, FLOOR_SPAN) + 6;
      g.moveTo(0, y).lineTo(STAGE_W, y).stroke({ color: 0xffd23f, alpha: 0.07, width: 2, cap: 'round' });
    }
    // Staff-side soft green wash (no hard line).
    const tint = new FillGradient(440, 0, STAGE_W, 0);
    tint.addColorStop(0, 'rgba(52,199,89,0)');
    tint.addColorStop(1, 'rgba(52,199,89,0.08)');
    g.rect(440, FLOOR_TOP, STAGE_W - 440, STAGE_H - FLOOR_TOP).fill({ fill: tint });
  }

  if (opts.isArena || !def) {
    for (let i = 0; i < 5; i++) {
      wallG.roundRect(140 + i * 170, 60, 110, 130, 6).fill({ color: 0x16283f }).stroke(outline(3.5));
      wallG.roundRect(146 + i * 170, 66, 98, 118, 4).fill({ color: 0x1e3a5c });
      wallG.moveTo(195 + i * 170, 66).lineTo(195 + i * 170, 184).stroke({ color: 0x0b1220, width: 4, cap: 'round' });
    }
    const sign = makeBattleText(FONT_SCHOOL, 30, 0xffd23f);
    sign.setText(opts.countrySign ?? '');
    sign.view.position.set(STAGE_W / 2, 40);
    wallLayer.addChild(sign.view);
  } else {
    // Sign plaque: room name + humor sign.
    wallG.roundRect(STAGE_W / 2 - 190, 34, 380, 62, 8).fill({ color: 0x09040f, alpha: 0.62 }).stroke({ color: accent, width: 3.5, join: 'round' });
    const name = makeBattleText(FONT_SCHOOL, 32, 0xffd23f);
    name.setText(opts.roomName.toUpperCase());
    name.view.position.set(STAGE_W / 2, 58);
    const sub = makeBattleText(FONT_RETRON, 14, 0xe9d5ff); // secondary −12%
    sub.setText(`${def.signText} · ${def.subSignText}`);
    sub.view.position.set(STAGE_W / 2, 86);
    wallLayer.addChild(name.view, sub.view);

    drawDoor(wallG, 10, accent);
    contactShadow(g, 36, FLOOR_TOP + 2, 30);
    const inLabel = makeBattleText(FONT_RETRON, 13, 0xffd23f); // secondary −12%
    inLabel.setText('◀ IN');
    inLabel.view.position.set(36, FLOOR_TOP - 130);
    wallLayer.addChild(inLabel.view);
    if (!opts.isFinalRoom) {
      drawDoor(wallG, STAGE_W - 62, accent);
      contactShadow(g, STAGE_W - 36, FLOOR_TOP + 2, 30);
      const outLabel = makeBattleText(FONT_RETRON, 13, 0xffd23f); // secondary −12%
      outLabel.setText('OUT ▶');
      outLabel.view.position.set(STAGE_W - 36, FLOOR_TOP - 130);
      wallLayer.addChild(outLabel.view);
    }
    drawProps(wallG, g, def.id, dyn);
    if (def.id === 'marketing') {
      const words = ['SALE!', 'WOW', 'NEW'];
      words.forEach((w, i) => {
        const t = makeBattleText(FONT_SCHOOL, 21, 0x111827); // secondary −12%
        t.setText(w);
        t.view.position.set(225 + i * 240, 144);
        wallLayer.addChild(t.view);
      });
    }
    if (opts.isFinalRoom) {
      // Boss desk: the inspectors' target. Base on the floor mid
      // lane (358, depth 0.55) with a contact shadow; crown and
      // coins rest on the desktop slab (top y = 264).
      contactShadow(g, DESK_X, BASELINE_Y, 84);
      g.roundRect(DESK_X - 72, BASELINE_Y - 82, 144, 82, 6).fill({ color: 0x4a2c14 }).stroke(outline(4));
      g.roundRect(DESK_X - 80, BASELINE_Y - 94, 160, 16, 5).fill({ color: 0x6b4220 }).stroke(outline(3.5));
      g.roundRect(DESK_X - 56, BASELINE_Y - 66, 112, 44, 5).stroke({ color: 0x000000, alpha: 0.3, width: 3, join: 'round' });
      drawCrown(g, DESK_X, BASELINE_Y - 104, 20);
      // Coin piles on the desk (bottoms touch the slab top, 264).
      for (const [dx, dy] of [[-46, -101], [-30, -101], [34, -101], [50, -101], [-38, -108]] as const) {
        g.circle(DESK_X + dx, BASELINE_Y + dy, 7).fill({ color: 0xffd23f }).stroke(outline(2.5));
      }
    }
  }

  let lastDynTick = -1;
  return {
    container,
    setParallax(offsetX: number): void {
      // Wall lags the floor by 6% of the slide offset (light parallax).
      wallLayer.position.x = -offsetX * 0.06;
    },
    setShredderVisible(visible: boolean, charges: number): void {
      shredder.clear();
      if (!visible) return;
      const alpha = charges > 0 ? 0.13 : 0.05;
      const zone = new FillGradient(SHREDDER_LINE_X - 46, 0, SHREDDER_LINE_X + 46, 0);
      zone.addColorStop(0, 'rgba(255,210,63,0)');
      zone.addColorStop(0.5, `rgba(255,210,63,${alpha})`);
      zone.addColorStop(1, 'rgba(255,210,63,0)');
      shredder.rect(SHREDDER_LINE_X - 46, FLOOR_TOP, 92, STAGE_H - FLOOR_TOP).fill({ fill: zone });
      // Shredder bin: floor device standing at the back lane (262).
      const bx = SHREDDER_LINE_X;
      const by = BACK_LANE_Y - 20;
      contactShadow(shredder, bx, BACK_LANE_Y, 18);
      shredder.roundRect(bx - 13, by, 26, 20, 4).fill({ color: 0xffd23f }).stroke(outline(3));
      shredder.roundRect(bx - 8, by + 5, 16, 3.5, 1.5).fill({ color: OUTLINE });
      shredder.moveTo(bx - 6, by).lineTo(bx - 4, by - 7).lineTo(bx + 4, by - 7).lineTo(bx + 6, by).closePath().fill({ color: 0xf8fafc }).stroke(outline(2.5));
    },
    tick(time: number): void {
      // Oil-lamp flicker (cheap alpha wobble, every frame).
      lampGlows.forEach((glow, i) => {
        const base = i % 2 === 0 ? 0.2 : 0.1;
        glow.alpha = base + Math.sin(time * 7.3 + i * 2.1) * 0.022 + Math.sin(time * 13.7 + i) * 0.008;
      });
      const bucket = Math.floor(time * 8);
      if (bucket === lastDynTick || !def) return;
      lastDynTick = bucket;
      drawDynLights(def.id === 'it' ? dynFloor : dyn, def.id, time);
    },
    destroy(): void {
      container.destroy({ children: true });
    },
  };
}
