import {
  CountryId,
  DeskStyle,
  Direction,
  EnemyType,
  HeroAppearance,
  PetId,
} from '../types/game';
import { gridToScreen, TILE_H, TILE_W } from './isoMath';

const OUTLINE = '#09040F';

const DESK_PALETTES: Record<
  DeskStyle,
  { top: string; topHi: string; grain: string; front: string; side: string; leg: string }
> = {
  oak: {
    top: '#6E432C',
    topHi: '#855337',
    grain: '#52301E',
    front: '#4A2B1C',
    side: '#361E13',
    leg: '#1F2433',
  },
  white: {
    top: '#4F4466',
    topHi: '#62557D',
    grain: '#3E3552',
    front: '#342B47',
    side: '#251E34',
    leg: '#141926',
  },
  beech: {
    top: '#784E2A',
    topHi: '#926136',
    grain: '#5B3A1D',
    front: '#54351B',
    side: '#3D2512',
    leg: '#1E222E',
  },
  walnut: {
    top: '#4D2C28',
    topHi: '#633A34',
    grain: '#391F1C',
    front: '#331B19',
    side: '#241110',
    leg: '#141321',
  },
};

function p(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string
) {
  ctx.fillStyle = fill;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pOutline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke = OUTLINE,
  lw = 1.6
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
}

function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.2
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function drawEmberLightPool(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  alpha = 0.34
) {
  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
  grad.addColorStop(0, `rgba(255, 175, 45, ${alpha})`);
  grad.addColorStop(0.5, `rgba(255, 107, 0, ${alpha * 0.45})`);
  grad.addColorStop(1, 'rgba(255, 107, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius, radius * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawTealLightPool(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  alpha = 0.28
) {
  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
  grad.addColorStop(0, `rgba(45, 212, 191, ${alpha})`);
  grad.addColorStop(0.55, `rgba(28, 202, 216, ${alpha * 0.4})`);
  grad.addColorStop(1, 'rgba(28, 202, 216, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius, radius * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.48
) {
  ctx.save();
  ctx.fillStyle = `rgba(9, 4, 15, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(Math.round(cx + 3), Math.round(cy + 2), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  owned: boolean
) {
  const { x, y } = gridToScreen(gx, gy);
  const isLight = (gx + gy) % 2 === 0;
  if (owned) {
    // Dark guild-hall slate-plum checkerboard stone tiles
    const fill = isLight ? '#46335C' : '#35244A';
    drawIsoDiamond(ctx, x, y, TILE_W, TILE_H, fill, '#140A21', 1.4);

    // Subtle moody rim highlight on top edge
    ctx.strokeStyle = 'rgba(176, 138, 224, 0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - TILE_W / 2 + 2, y);
    ctx.lineTo(x, y - TILE_H / 2 + 1.5);
    ctx.lineTo(x + TILE_W / 2 - 2, y);
    ctx.stroke();

    // Subtle flagstone cracks
    if ((gx * 7 + gy * 13) % 5 === 0) {
      p(ctx, x - 5, y - 1, 3, 1, 'rgba(9, 4, 15, 0.38)');
      p(ctx, x + 5, y + 3, 2, 1, 'rgba(255, 196, 107, 0.14)');
    }
  } else {
    const fill = isLight ? '#221633' : '#190F26';
    drawIsoDiamond(ctx, x, y, TILE_W, TILE_H, fill, 'rgba(9, 4, 15, 0.55)', 1);
  }
}

export function drawFloorSlabEdge(
  ctx: CanvasRenderingContext2D,
  minG: number,
  maxG: number
) {
  const slabDepth = 20;
  const bottomCorner = gridToScreen(maxG + 0.5, maxG + 0.5);
  const leftCorner = gridToScreen(minG - 0.5, maxG + 0.5);
  const rightCorner = gridToScreen(maxG + 0.5, minG - 0.5);

  ctx.beginPath();
  ctx.moveTo(leftCorner.x, leftCorner.y);
  ctx.lineTo(bottomCorner.x, bottomCorner.y);
  ctx.lineTo(bottomCorner.x, bottomCorner.y + slabDepth);
  ctx.lineTo(leftCorner.x, leftCorner.y + slabDepth);
  ctx.closePath();
  ctx.fillStyle = '#2B1B40';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(bottomCorner.x, bottomCorner.y);
  ctx.lineTo(rightCorner.x, rightCorner.y);
  ctx.lineTo(rightCorner.x, rightCorner.y + slabDepth);
  ctx.lineTo(bottomCorner.x, bottomCorner.y + slabDepth);
  ctx.closePath();
  ctx.fillStyle = '#1B102A';
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#6A4796';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftCorner.x, leftCorner.y);
  ctx.lineTo(bottomCorner.x, bottomCorner.y);
  ctx.lineTo(rightCorner.x, rightCorner.y);
  ctx.stroke();
}

export function drawCountryPlateau(
  ctx: CanvasRenderingContext2D,
  minG: number,
  maxG: number,
  plateauTop: string,
  plateauSide: string,
  accent: string,
  country: CountryId,
  time: number
) {
  const pad = 2.3;
  const topPt = gridToScreen(minG - pad, minG - pad);
  const leftPt = gridToScreen(minG - pad, maxG + pad);
  const rightPt = gridToScreen(maxG + pad, minG - pad);
  const bottomPt = gridToScreen(maxG + pad, maxG + pad);

  ctx.beginPath();
  ctx.moveTo(topPt.x, topPt.y);
  ctx.lineTo(rightPt.x, rightPt.y);
  ctx.lineTo(bottomPt.x, bottomPt.y);
  ctx.lineTo(leftPt.x, leftPt.y);
  ctx.closePath();
  ctx.fillStyle = '#221536';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Moody tint overlay for country theme
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = plateauTop;
  ctx.fill();
  ctx.restore();

  const cliffH = 42;
  ctx.beginPath();
  ctx.moveTo(leftPt.x, leftPt.y);
  ctx.lineTo(bottomPt.x, bottomPt.y);
  ctx.lineTo(bottomPt.x, bottomPt.y + cliffH);
  ctx.lineTo(leftPt.x, leftPt.y + cliffH);
  ctx.closePath();
  ctx.fillStyle = plateauSide;
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(bottomPt.x, bottomPt.y);
  ctx.lineTo(rightPt.x, rightPt.y);
  ctx.lineTo(rightPt.x, rightPt.y + cliffH);
  ctx.lineTo(bottomPt.x, bottomPt.y + cliffH);
  ctx.closePath();
  ctx.fillStyle = '#120A1E';
  ctx.fill();
  ctx.stroke();

  const spots: [number, number][] = [
    [minG - 1.4, minG + 1],
    [minG - 1.4, maxG - 1],
    [minG + 1.5, minG - 1.4],
    [maxG - 1.2, minG - 1.4],
    [maxG + 1.3, minG + 1.5],
    [maxG + 1.3, maxG - 1.5],
    [minG + 1.2, maxG + 1.3],
    [maxG - 1.5, maxG + 1.3],
  ];

  spots.forEach(([tx, ty], i) => {
    const pt = gridToScreen(tx, ty);
    drawContactShadow(ctx, pt.x, pt.y, 15, 7, 0.45);
    if (country === 'usa' || country === 'korea') {
      const h = 36 + (i % 3) * 10;
      pOutline(ctx, pt.x - 10, pt.y - h, 20, h, '#1C142B');
      for (let wy = 5; wy < h - 5; wy += 6) {
        p(ctx, pt.x - 6, pt.y - h + wy, 4, 3, i % 2 === 0 ? '#1CCAD8' : '#FF9F1C');
        p(ctx, pt.x + 2, pt.y - h + wy, 4, 3, '#FFB703');
      }
    } else {
      // Dark gnarled guild-hall trees / spires
      pOutline(ctx, pt.x - 3, pt.y - 18, 6, 18, '#2D1A18');
      const sway = Math.round(Math.sin(time * 1.4 + i) * 1);
      const canopy = country === 'japan' ? '#9D2A63' : accent;
      pOutline(ctx, pt.x - 15 + sway, pt.y - 34, 30, 18, canopy);
      p(ctx, pt.x - 10 + sway, pt.y - 40, 20, 8, '#170C26');
    }
  });
}

export function drawOfficeBackWalls(
  ctx: CanvasRenderingContext2D,
  minG: number,
  maxG: number,
  time: number
) {
  const wallH = 102;
  const nwTop = gridToScreen(minG - 0.5, minG - 0.5);
  const swCorner = gridToScreen(minG - 0.5, maxG + 0.5);
  const neCorner = gridToScreen(maxG + 0.5, minG - 0.5);

  // Back-left wall (deep plum brick/stone)
  ctx.beginPath();
  ctx.moveTo(swCorner.x, swCorner.y);
  ctx.lineTo(nwTop.x, nwTop.y);
  ctx.lineTo(nwTop.x, nwTop.y - wallH);
  ctx.lineTo(swCorner.x, swCorner.y - wallH);
  ctx.closePath();
  ctx.fillStyle = '#241638';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Dark iron/wood wainscoting
  ctx.beginPath();
  ctx.moveTo(swCorner.x, swCorner.y);
  ctx.lineTo(nwTop.x, nwTop.y);
  ctx.lineTo(nwTop.x, nwTop.y - 24);
  ctx.lineTo(swCorner.x, swCorner.y - 24);
  ctx.closePath();
  ctx.fillStyle = '#38211B';
  ctx.fill();
  ctx.stroke();

  // Back-right wall
  ctx.beginPath();
  ctx.moveTo(nwTop.x, nwTop.y);
  ctx.lineTo(neCorner.x, neCorner.y);
  ctx.lineTo(neCorner.x, neCorner.y - wallH);
  ctx.lineTo(nwTop.x, nwTop.y - wallH);
  ctx.closePath();
  ctx.fillStyle = '#2D1B44';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(nwTop.x, nwTop.y);
  ctx.lineTo(neCorner.x, neCorner.y);
  ctx.lineTo(neCorner.x, neCorner.y - 24);
  ctx.lineTo(nwTop.x, nwTop.y - 24);
  ctx.closePath();
  ctx.fillStyle = '#472921';
  ctx.fill();
  ctx.stroke();

  // Heavy iron girder top rim
  ctx.strokeStyle = '#09040F';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(swCorner.x, swCorner.y - wallH);
  ctx.lineTo(nwTop.x, nwTop.y - wallH);
  ctx.lineTo(neCorner.x, neCorner.y - wallH);
  ctx.stroke();

  // === BACK-LEFT WALL: Night-City Windows + Teal Glow + Humorous Sign + Clock + Bookshelf ===
  const winPositions = [0.22, 0.5];
  winPositions.forEach((t, idx) => {
    const wx = swCorner.x + (nwTop.x - swCorner.x) * t;
    const wy = swCorner.y + (nwTop.y - swCorner.y) * t - 50;
    drawNightCityWindowLeft(ctx, wx, wy, idx);
    drawTealLightPool(ctx, wx + 18, wy + 52, 42, 0.24);
  });

  // Humorous Dungeon-Inc sign on left wall: "AUDIT ALARM"
  const signLx = swCorner.x + (nwTop.x - swCorner.x) * 0.14;
  const signLy = swCorner.y + (nwTop.y - swCorner.y) * 0.14 - 72;
  drawWallSign(ctx, signLx, signLy, -0.5, 'AUDIT ALARM', '#134E4A', '#2DD4BF');

  // Round Skull/Guild Wall Clock
  const clockX = swCorner.x + (nwTop.x - swCorner.x) * 0.78;
  const clockY = swCorner.y + (nwTop.y - swCorner.y) * 0.78 - 72;
  ctx.save();
  ctx.fillStyle = '#FFE8B3';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(clockX, clockY, 11, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const secAng = time * 0.9;
  ctx.strokeStyle = '#09040F';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(clockX, clockY);
  ctx.lineTo(clockX + Math.cos(secAng) * 6, clockY + Math.sin(secAng) * 7);
  ctx.moveTo(clockX, clockY);
  ctx.lineTo(clockX, clockY - 7);
  ctx.stroke();
  ctx.restore();

  const shelfX = swCorner.x + (nwTop.x - swCorner.x) * 0.78;
  const shelfY = swCorner.y + (nwTop.y - swCorner.y) * 0.78 - 10;
  drawWallBookshelf(ctx, shelfX, shelfY);

  // === BACK-RIGHT WALL: Giant Cyan Data Screen + Pinboard + "0 DAYS W/O AUDIT" sign ===
  const screenX = nwTop.x + (neCorner.x - nwTop.x) * 0.36;
  const screenY = nwTop.y + (neCorner.y - nwTop.y) * 0.36 - 50;
  drawWallDataScreen(ctx, screenX, screenY, time);
  drawTealLightPool(ctx, screenX - 6, screenY + 46, 56, 0.25);

  const pinX = nwTop.x + (neCorner.x - nwTop.x) * 0.72;
  const pinY = nwTop.y + (neCorner.y - nwTop.y) * 0.72 - 52;
  drawWallPinboard(ctx, pinX, pinY);

  const signRx = nwTop.x + (neCorner.x - nwTop.x) * 0.88;
  const signRy = nwTop.y + (neCorner.y - nwTop.y) * 0.88 - 70;
  drawWallSign(ctx, signRx, signRy, 0.5, 'WATCH IT!', '#7F1D1D', '#FFD23F');

  // === EMBER-ORANGE PENDANT LAMPS ===
  [0.36, 0.64].forEach((t) => {
    const lx = swCorner.x + (nwTop.x - swCorner.x) * t;
    const ly = swCorner.y + (nwTop.y - swCorner.y) * t - wallH + 14;
    drawPendantLamp(ctx, lx, ly);
  });
  [0.22, 0.56, 0.86].forEach((t) => {
    const lx = nwTop.x + (neCorner.x - nwTop.x) * t;
    const ly = nwTop.y + (neCorner.y - nwTop.y) * t - wallH + 14;
    drawPendantLamp(ctx, lx, ly);
  });
}

function drawWallSign(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  skew: number,
  label: string,
  bg: string,
  fg: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, skew, 0, 1, 0, 0);
  ctx.rotate(-0.08);
  pOutline(ctx, -24, -10, 48, 18, bg, OUTLINE, 2);
  ctx.font = '800 8px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.fillText(label, 0, -1);
  ctx.restore();
}

function drawPendantLamp(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  p(ctx, cx - 1, cy - 14, 2.5, 14, '#09040F');
  pOutline(ctx, cx - 5, cy - 2, 10, 5, '#4A316B');
  pOutline(ctx, cx - 6, cy + 3, 12, 7, '#FF7A00');
  p(ctx, cx - 3, cy + 4, 6, 4, '#FFE3A3');
  drawEmberLightPool(ctx, cx, cy + 20, 42, 0.36);
}

function drawNightCityWindowLeft(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  seed: number
) {
  const w = 48;
  const h = 44;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, -0.5, 0, 1, 0, 0);
  pOutline(ctx, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, '#141B29');
  p(ctx, -w / 2, -h / 2, w, h, '#0B1528');
  const bHeights = seed % 2 === 0 ? [22, 31, 18, 28] : [27, 19, 32, 22];
  bHeights.forEach((bh, i) => {
    const bx = -w / 2 + 2 + i * 11;
    const by = h / 2 - bh;
    p(ctx, bx, by, 9, bh, '#060C18');
    for (let wy = by + 3; wy < h / 2 - 3; wy += 4) {
      if ((i + wy) % 3 !== 0) p(ctx, bx + 2, wy, 2, 2, '#FF9F1C');
      if ((i * 2 + wy) % 4 === 0) p(ctx, bx + 5, wy, 2, 2, '#2DD4BF');
    }
  });
  p(ctx, -1, -h / 2, 2.5, h, '#09040F');
  p(ctx, -w / 2, 0, w, 2.5, '#09040F');
  ctx.restore();
}

function drawWallDataScreen(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number
) {
  const w = 90;
  const h = 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  pOutline(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, '#192233');
  p(ctx, -w / 2, -h / 2, w, h, '#071D2B');
  for (let r = 0; r < 5; r++) {
    p(ctx, -w / 2 + 5, -h / 2 + 5 + r * 4, 14 + (r % 3) * 5, 2, '#1CCAD8');
  }
  const bars = [10, 16, 9, 19, 14, 22];
  bars.forEach((bh, i) => {
    const anim = Math.round(Math.sin(time * 2.4 + i) * 2);
    const hVal = Math.max(5, bh + anim);
    p(ctx, -w / 2 + 5 + i * 6, h / 2 - 4 - hVal, 4, hVal, i === 5 ? '#FF9F1C' : '#2DD4BF');
  });

  pOutline(ctx, 2, -h / 2 + 5, 38, h - 10, '#0C2D3E', '#1CCAD8', 1.2);
  ctx.strokeStyle = '#7CE8F8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const px = 5 + i * 5;
    const py = 12 - i * 3 + Math.sin(time * 2.1 + i) * 2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawWallPinboard(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  pOutline(ctx, -24, -16, 48, 32, '#4A281A');
  p(ctx, -21, -13, 42, 26, '#7C5332');
  pOutline(ctx, -17, -10, 14, 15, '#F4ECFF');
  p(ctx, -14, -7, 8, 2.5, '#D92B2B');
  p(ctx, -14, -3, 8, 1.5, '#334155');
  pOutline(ctx, 0, -9, 10, 9, '#FFD23F');
  pOutline(ctx, 12, -5, 8, 14, '#CBD5E1');
  pOutline(ctx, -4, 3, 10, 8, '#D92B2B');
  ctx.restore();
}

function drawWallBookshelf(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, -0.5, 0, 1, 0, 0);
  pOutline(ctx, -20, -40, 40, 40, '#4E2D1D');
  p(ctx, -17, -37, 34, 11, '#26140D');
  p(ctx, -17, -23, 34, 11, '#26140D');
  p(ctx, -17, -10, 34, 8, '#26140D');
  const binders = ['#1CCAD8', '#D92B2B', '#9333EA', '#FF9F1C', '#22C55E', '#3B82F6'];
  for (let i = 0; i < 6; i++) {
    p(ctx, -15 + i * 5, -36, 4, 10, binders[i]);
    p(ctx, -15 + i * 5, -22, 4, 10, binders[(i + 2) % 6]);
  }
  pOutline(ctx, -13, -9, 14, 7, '#8B5E34');
  // Glowing green potion & vine on top
  pOutline(ctx, 7, -47, 9, 7, '#334155');
  p(ctx, 4, -52, 15, 6, '#22C55E');
  ctx.restore();
}

export function drawBattleFloorRug(
  ctx: CanvasRenderingContext2D,
  minG: number,
  maxG: number,
  accent: string
) {
  // Flat walkable guild rug across center tiles (no vertical barriers)
  const nw = gridToScreen(minG + 0.55, minG + 0.55);
  const ne = gridToScreen(maxG - 0.55, minG + 0.55);
  const se = gridToScreen(maxG - 0.55, maxG - 0.55);
  const sw = gridToScreen(minG + 0.55, maxG - 0.55);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(nw.x, nw.y);
  ctx.lineTo(ne.x, ne.y);
  ctx.lineTo(se.x, se.y);
  ctx.lineTo(sw.x, sw.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(42, 18, 58, 0.72)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner gold trim border
  const inNw = gridToScreen(minG + 0.85, minG + 0.85);
  const inNe = gridToScreen(maxG - 0.85, minG + 0.85);
  const inSe = gridToScreen(maxG - 0.85, maxG - 0.85);
  const inSw = gridToScreen(minG + 0.85, maxG - 0.85);
  ctx.beginPath();
  ctx.moveTo(inNw.x, inNw.y);
  ctx.lineTo(inNe.x, inNe.y);
  ctx.lineTo(inSe.x, inSe.y);
  ctx.lineTo(inSw.x, inSw.y);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 210, 63, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function drawOfficeProps(
  ctx: CanvasRenderingContext2D,
  minG: number,
  maxG: number
) {
  // Back-left wall: heavy iron printer + file cabinet + spiky potted fern (strictly against wall)
  const leftMid = gridToScreen(minG + 0.15, 0.3);
  drawContactShadow(ctx, leftMid.x - 16, leftMid.y + 4, 16, 7, 0.45);
  pOutline(ctx, leftMid.x - 24, leftMid.y - 18, 18, 18, '#475569');
  p(ctx, leftMid.x - 21, leftMid.y - 22, 12, 4, '#94A3B8');
  p(ctx, leftMid.x - 22, leftMid.y - 12, 14, 4, '#1CCAD8');
  pOutline(ctx, leftMid.x - 26, leftMid.y - 30, 10, 9, '#334155');
  p(ctx, leftMid.x - 29, leftMid.y - 40, 16, 11, '#15803D');

  // Back-left corner: tall iron filing cabinet + water cooler
  const leftCorner = gridToScreen(minG + 0.1, minG + 0.35);
  drawContactShadow(ctx, leftCorner.x - 10, leftCorner.y + 4, 14, 6, 0.45);
  pOutline(ctx, leftCorner.x - 20, leftCorner.y - 28, 16, 28, '#334155');
  p(ctx, leftCorner.x - 17, leftCorner.y - 24, 10, 4, '#64748B');
  p(ctx, leftCorner.x - 17, leftCorner.y - 17, 10, 4, '#64748B');
  p(ctx, leftCorner.x - 17, leftCorner.y - 10, 10, 4, '#64748B');

  // Back-right corner: server rack + stacked crates against wall
  const boxSpot = gridToScreen(maxG - 0.45, minG + 0.25);
  drawContactShadow(ctx, boxSpot.x + 8, boxSpot.y + 3, 17, 7, 0.45);
  pOutline(ctx, boxSpot.x - 2, boxSpot.y - 28, 16, 28, '#1E293B');
  p(ctx, boxSpot.x + 1, boxSpot.y - 24, 10, 3, '#1CCAD8');
  p(ctx, boxSpot.x + 1, boxSpot.y - 18, 10, 3, '#FFB703');
  p(ctx, boxSpot.x + 1, boxSpot.y - 12, 10, 3, '#34D399');
  pOutline(ctx, boxSpot.x + 15, boxSpot.y - 14, 14, 14, '#7C4D2B');
  pOutline(ctx, boxSpot.x + 17, boxSpot.y - 25, 11, 11, '#9A6338');
  p(ctx, boxSpot.x + 20, boxSpot.y - 21, 5, 2, '#FFD23F');

  // Far right perimeter potted plant (strictly along outer edge)
  const rightPlant = gridToScreen(maxG - 0.15, maxG - 1.1);
  drawContactShadow(ctx, rightPlant.x + 10, rightPlant.y + 4, 11, 5, 0.45);
  pOutline(ctx, rightPlant.x + 5, rightPlant.y - 9, 10, 9, '#4A281A');
  p(ctx, rightPlant.x + 2, rightPlant.y - 20, 16, 12, '#166534');
}

export function drawBossDesk(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  time: number,
  options: { enemyClose?: boolean; celebrating?: boolean } = {}
) {
  const { x, y } = gridToScreen(gx, gy);

  drawEmberLightPool(ctx, x + 8, y + 2, 62, 0.42);
  drawContactShadow(ctx, x, y + 7, 39, 18, 0.52);

  // Layer 1: Dark leather overlord chair
  pOutline(ctx, x - 13, y - 43, 26, 26, '#3B1821');
  p(ctx, x - 9, y - 39, 18, 18, '#54222F');

  // Layer 2: Edgy Guild-Boss (exaggerated comic proportions, thick black outline, fierce brows, beard, glasses, 3/4 view at monitor)
  const bob = options.celebrating
    ? Math.round(Math.abs(Math.sin(time * 8)) * -3)
    : Math.round(Math.sin(time * 2.2) * 0.8);

  pOutline(ctx, x - 11, y - 27 + bob, 22, 17, '#1B142E');
  p(ctx, x - 3, y - 26 + bob, 6, 7, '#F4ECFF');
  p(ctx, x - 1.5, y - 24 + bob, 3, 9, '#D92B2B');
  // Big expressive head
  pOutline(ctx, x - 7, y - 41 + bob, 15, 14, '#EEB48C');
  // Dark hair & jagged beard
  p(ctx, x - 8, y - 44 + bob, 17, 5, '#2A1812');
  p(ctx, x - 6, y - 31 + bob, 13, 4, '#2A1812');
  // Glowing cyan/amber glasses looking toward monitor
  p(ctx, x - 1, y - 36 + bob, 9, 4, '#09040F');
  p(ctx, x, y - 35 + bob, 3, 2, '#FFD23F');
  p(ctx, x + 4, y - 35 + bob, 3, 2, '#FFD23F');

  const freeze = options.enemyClose;
  const hL = freeze ? 0 : Math.round(Math.sin(time * 15) * 1.6);
  const hR = freeze ? 0 : Math.round(Math.cos(time * 15) * 1.6);
  if (options.celebrating) {
    pOutline(ctx, x - 16, y - 37 + bob, 5, 10, '#1B142E');
    pOutline(ctx, x + 11, y - 37 + bob, 5, 10, '#1B142E');
    pOutline(ctx, x - 16, y - 40 + bob, 5, 4, '#EEB48C');
    pOutline(ctx, x + 11, y - 40 + bob, 5, 4, '#EEB48C');
  } else {
    pOutline(ctx, x - 13, y - 21 + bob, 4, 7, '#1B142E');
    pOutline(ctx, x + 9, y - 21 + bob, 4, 7, '#1B142E');
    pOutline(ctx, x - 8, y - 14 + hL, 4, 3, '#EEB48C');
    pOutline(ctx, x + 4, y - 14 + hR, 4, 3, '#EEB48C');
  }

  // Layer 3: Heavy Dark Walnut & Iron Executive Desk
  const dw = 74;
  const dh = 35;
  const deskY = y - 1;

  ctx.beginPath();
  ctx.moveTo(x - dw / 2, deskY);
  ctx.lineTo(x, deskY + dh / 2);
  ctx.lineTo(x, deskY + dh / 2 + 16);
  ctx.lineTo(x - dw / 2, deskY + 16);
  ctx.closePath();
  ctx.fillStyle = '#3B1E14';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x, deskY + dh / 2);
  ctx.lineTo(x + dw / 2, deskY);
  ctx.lineTo(x + dw / 2, deskY + 16);
  ctx.lineTo(x, deskY + dh / 2 + 16);
  ctx.closePath();
  ctx.fillStyle = '#29140E';
  ctx.fill();
  ctx.stroke();
  p(ctx, x + 10, deskY + 14, 4, 2, '#FFB703');
  p(ctx, x + 10, deskY + 20, 4, 2, '#FFB703');

  drawIsoDiamond(ctx, x, deskY, dw, dh, '#5A2F1F', OUTLINE, 2);
  drawIsoDiamond(ctx, x, deskY - 1, dw - 6, dh - 4, '#6E3C28');

  // Paper stacks
  pOutline(ctx, x - 24, deskY - 6, 12, 8, '#94A3B8');
  pOutline(ctx, x - 24, deskY - 10, 12, 5, '#E2E8F0');
  pOutline(ctx, x + 11, deskY - 3, 12, 8, '#94A3B8');
  pOutline(ctx, x + 11, deskY - 7, 12, 5, '#E2E8F0');

  // Pen cup
  pOutline(ctx, x + 1, deskY + 2, 6, 6, '#1E293B');
  p(ctx, x + 2, deskY - 1, 2, 4, '#D92B2B');
  p(ctx, x + 4, deskY - 1, 2, 4, '#1CCAD8');

  // Monitor back facing camera
  pOutline(ctx, x - 9, deskY - 22, 19, 14, '#1E293B');
  p(ctx, x - 7, deskY - 20, 15, 10, '#334155');
  p(ctx, x - 2, deskY - 8, 4, 6, '#09040F');

  // Glowing ember brass lamp
  p(ctx, x + 18, deskY - 20, 3, 13, '#B45309');
  pOutline(ctx, x + 13, deskY - 25, 12, 7, '#FF7A00');
  p(ctx, x + 15, deskY - 21, 8, 3, '#FFE3A3');
  drawEmberLightPool(ctx, x + 16, deskY - 9, 32, 0.5);

  // Steaming mug
  pOutline(ctx, x - 12, deskY + 2, 7, 6, '#F4ECFF');
  p(ctx, x - 11, deskY + 3, 5, 2, '#4A281A');
  const steam = (time * 14) % 10;
  ctx.fillStyle = `rgba(255, 227, 163, ${Math.max(0, 0.8 - steam / 12)})`;
  ctx.fillRect(Math.round(x - 10), Math.round(deskY - 2 - steam), 2, 2);
  ctx.fillRect(Math.round(x - 8), Math.round(deskY - 5 - ((steam + 5) % 10)), 2, 2);
}

export function drawEmployeeDesk(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  style: DeskStyle,
  rotation: Direction,
  heroAppearance: HeroAppearance | null,
  time: number,
  options: {
    damaged?: boolean;
    selected?: boolean;
    hpRatio?: number;
    showBars?: boolean;
    manaRatio?: number;
    stacks?: number;
    isAttacking?: boolean;
  } = {}
) {
  const { x, y } = gridToScreen(gx, gy);
  const pal = DESK_PALETTES[style];

  if (options.selected) {
    drawIsoDiamond(ctx, x, y, TILE_W - 4, TILE_H - 2, 'rgba(255, 183, 3, 0.25)', '#FFB703', 2.4);
  }

  if (heroAppearance && !options.damaged) {
    drawEmberLightPool(ctx, x + 6, y, 36, 0.26);
  }

  drawContactShadow(ctx, x, y + 6, 30, 14, 0.48);

  const backFacing = rotation === 2 || rotation === 3;
  const chairOffset =
    rotation === 0
      ? { cx: -11, cy: -11 }
      : rotation === 1
      ? { cx: 11, cy: -11 }
      : rotation === 2
      ? { cx: 11, cy: 10 }
      : { cx: -11, cy: 10 };

  const chairColor = heroAppearance?.chair ?? '#9E3259';

  const drawSeatedEmployee = () => {
    const ex = x + chairOffset.cx;
    const ey = y + chairOffset.cy;

    if (!heroAppearance) {
      p(ctx, ex - 2, ey - 8, 4, 8, '#1E293B');
      p(ctx, ex - 6, ey - 1, 12, 2, '#09040F');
      pOutline(ctx, ex - 8, ey - 23, 16, 15, '#4A2B5E');
      return;
    }

    const bob = options.isAttacking
      ? Math.round(Math.sin(time * 24) * -2)
      : Math.round(Math.sin(time * 3 + gx + gy) * 0.8);

    p(ctx, ex - 2, ey - 8, 4, 8, '#1E293B');
    p(ctx, ex - 6, ey - 1, 12, 2, '#09040F');
    pOutline(ctx, ex - 9, ey - 20, 18, 12, chairColor);

    p(ctx, ex - 6, ey - 8, 5, 8, heroAppearance.pants);
    p(ctx, ex + 1, ey - 8, 5, 8, heroAppearance.pants);
    pOutline(ctx, ex - 9, ey - 24 + bob, 18, 15, heroAppearance.shirt);

    if (backFacing && heroAppearance.deskItem === 'gauntlet') {
      pOutline(ctx, ex - 6, ey - 21 + bob, 12, 10, '#5B311B');
    }

    // Exaggerated edgy head with heavy black outline
    pOutline(ctx, ex - 7, ey - 37 + bob, 14, 13, heroAppearance.skin);
    pOutline(ctx, ex - 8, ey - 40 + bob, 16, 5, heroAppearance.hair);
    if (heroAppearance.hairStyle === 'ponytail') {
      pOutline(ctx, ex + 5, ey - 36 + bob, 5, 10, heroAppearance.hair);
    } else if (heroAppearance.hairStyle === 'curly') {
      pOutline(ctx, ex - 9, ey - 38 + bob, 18, 8, heroAppearance.hair);
    } else if (heroAppearance.hairStyle === 'spiky') {
      pOutline(ctx, ex - 7, ey - 44 + bob, 4, 4, heroAppearance.hair);
      pOutline(ctx, ex + 2, ey - 44 + bob, 4, 4, heroAppearance.hair);
    } else if (heroAppearance.hairStyle === 'bun') {
      pOutline(ctx, ex - 3, ey - 44 + bob, 6, 4, heroAppearance.hair);
    }

    if (!backFacing) {
      // Big expressive eyes + slanted brows
      p(ctx, ex - 5, ey - 32 + bob, 3, 3, '#FFFDF7');
      p(ctx, ex + 2, ey - 32 + bob, 3, 3, '#FFFDF7');
      p(ctx, ex - 4, ey - 31 + bob, 2, 2, '#09040F');
      p(ctx, ex + 2, ey - 31 + bob, 2, 2, '#09040F');
      if (heroAppearance.glasses) {
        p(ctx, ex - 5, ey - 33 + bob, 11, 4, 'rgba(45, 212, 191, 0.45)');
      }
    }
    if (heroAppearance.headphones) {
      pOutline(ctx, ex - 9, ey - 37 + bob, 3, 8, '#FF9F1C');
      pOutline(ctx, ex + 6, ey - 37 + bob, 3, 8, '#FF9F1C');
    }
    if (heroAppearance.hat === 'crown') {
      pOutline(ctx, ex - 5, ey - 44 + bob, 10, 4, '#FFD23F');
    }

    const hL = Math.round(Math.sin(time * 15 + gx) * 1.5);
    const hR = Math.round(Math.cos(time * 15 + gy) * 1.5);
    p(ctx, ex - 10, ey - 18 + bob, 3, 6, heroAppearance.shirt);
    p(ctx, ex + 7, ey - 18 + bob, 3, 6, heroAppearance.shirt);
    pOutline(ctx, ex - 7, ey - 13 + hL, 4, 3, heroAppearance.skin);
    pOutline(ctx, ex + 3, ey - 13 + hR, 4, 3, heroAppearance.skin);
  };

  const drawDeskBody = () => {
    const dw = 54;
    const dh = 27;
    const dy = y - 1;

    p(ctx, x - dw / 2 + 3, dy + 2, 3.5, 12, pal.leg);
    p(ctx, x + dw / 2 - 6, dy + 2, 3.5, 12, pal.leg);
    p(ctx, x - 1, dy + dh / 2 - 1, 3.5, 11, pal.leg);

    ctx.beginPath();
    ctx.moveTo(x - dw / 2, dy);
    ctx.lineTo(x, dy + dh / 2);
    ctx.lineTo(x, dy + dh / 2 + 6);
    ctx.lineTo(x - dw / 2, dy + 6);
    ctx.closePath();
    ctx.fillStyle = pal.front;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, dy + dh / 2);
    ctx.lineTo(x + dw / 2, dy);
    ctx.lineTo(x + dw / 2, dy + 6);
    ctx.lineTo(x, dy + dh / 2 + 6);
    ctx.closePath();
    ctx.fillStyle = pal.side;
    ctx.fill();
    ctx.stroke();

    drawIsoDiamond(ctx, x, dy, dw, dh, pal.top, OUTLINE, 1.8);
    drawIsoDiamond(ctx, x, dy - 1, dw - 6, dh - 4, pal.topHi);
    p(ctx, x - 8, dy - 2, 12, 1, pal.grain);

    const screenOn = Boolean(heroAppearance) && !options.damaged;
    const monX = x;
    const monY = dy - 17;
    pOutline(ctx, monX - 9, monY, 18, 12, '#1A2233');
    if (backFacing) {
      p(ctx, monX - 7, monY + 2, 14, 8, screenOn ? '#0F3647' : '#0F172A');
      if (screenOn) {
        p(ctx, monX - 6, monY + 3, 9, 2, '#2DD4BF');
        p(ctx, monX - 6, monY + 6, 11, 2, '#FFB703');
      }
    }

    p(ctx, x + 14, dy - 13, 2, 8, '#334155');
    pOutline(ctx, x + 11, dy - 17, 8, 5, '#FF7A00');
    if (screenOn) {
      p(ctx, x + 12, dy - 14, 5, 2, '#FFE3A3');
      drawEmberLightPool(ctx, x + 13, dy - 6, 20, 0.42);
    }

    pOutline(ctx, x - 15, dy - 2, 5, 5, '#E2E8F0');
    const item = heroAppearance?.deskItem;
    if (item === 'cactus') {
      pOutline(ctx, x + 10, dy, 5, 5, '#B45309');
      p(ctx, x + 11, dy - 4, 3, 5, '#22C55E');
    } else if (item === 'donut') {
      pOutline(ctx, x - 9, dy + 2, 6, 4, '#FF9F1C');
      p(ctx, x - 8, dy + 3, 4, 2, '#E11D74');
    } else if (item === 'gauntlet') {
      pOutline(ctx, x + 9, dy + 1, 6, 4, '#D92B2B');
    } else if (item === 'inkwell') {
      pOutline(ctx, x + 9, dy + 1, 5, 4, '#9333EA');
    } else if (item === 'shield') {
      pOutline(ctx, x + 9, dy, 6, 5, '#1CCAD8');
    } else if (item === 'blade') {
      p(ctx, x + 9, dy + 2, 7, 2, '#F4ECFF');
    }

    if (options.damaged) {
      ctx.strokeStyle = '#D92B2B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 10, dy - 4);
      ctx.lineTo(x + 8, dy + 4);
      ctx.moveTo(x + 6, dy - 5);
      ctx.lineTo(x - 5, dy + 5);
      ctx.stroke();
    }
  };

  if (backFacing) {
    drawDeskBody();
    drawSeatedEmployee();
  } else {
    drawSeatedEmployee();
    drawDeskBody();
  }

  if (options.showBars && heroAppearance) {
    drawCombatBars(
      ctx,
      x,
      y - 49,
      options.hpRatio ?? 1,
      options.manaRatio ?? 0,
      options.stacks ?? 0,
      true
    );
  }
}

export function drawHeroStanding(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  appearance: HeroAppearance,
  time: number,
  options: {
    hpRatio: number;
    manaRatio: number;
    stacks: number;
    isAttacking?: boolean;
    hitFlash?: boolean;
    knockedOut?: boolean;
    isMoving?: boolean;
    isSpecialty?: boolean;
    heroId?: string;
    role?: string;
    country?: CountryId;
    dir?: 1 | -1;
    /** 'turned' = dedicated 180°-rotation artwork (preserves handedness);
        'standard' = placeholder mirror flip. See canvas/facing.ts. */
    facingVariant?: 'standard' | 'turned';
    isCheering?: boolean;
    view?: 'side' | 'front';
  }
) {
  const { x, y } = gridToScreen(gx, gy);
  drawHeroStandingAt(ctx, x, y, 1, appearance, time, options);
}

/** Screen-space variant for the flat battle stage: feet at (sx, sy). */
export function drawHeroStandingAt(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  appearance: HeroAppearance,
  time: number,
  options: {
    hpRatio: number;
    manaRatio: number;
    stacks: number;
    isAttacking?: boolean;
    hitFlash?: boolean;
    knockedOut?: boolean;
    isMoving?: boolean;
    isSpecialty?: boolean;
    heroId?: string;
    role?: string;
    country?: CountryId;
    dir?: 1 | -1;
    facingVariant?: 'standard' | 'turned';
    isCheering?: boolean;
    view?: 'side' | 'front';
  }
) {
  const x = sx;
  const y = sy;
  const dir = options.dir ?? 1;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);

  // Contact shadow
  drawContactShadow(ctx, 0, 3, 15, 6, 0.52);

  if (options.knockedOut) {
    ctx.globalAlpha = 0.5;
    ctx.rotate(-dir * 1.35);
    ctx.translate(0, -6);
  }

  // Idle breath & walk dynamics with 1-frame delayed settling lag
  const isMoving = Boolean(options.isMoving);
  const breath = options.knockedOut ? 0 : Math.sin(time * 3.5) * 1.2;
  const walkBob = isMoving ? Math.abs(Math.sin(time * 9)) * 3 : 0;
  const legSwing = isMoving ? Math.sin(time * 9) * 4 : 0;
  const lagHair = Math.sin((time - 0.05) * (isMoving ? 9 : 3.5)) * (isMoving ? 3 : 1.2);
  const isAttack = Boolean(options.isAttacking);
  const attackReach = isAttack ? 8 : 0;
  const cheering = Boolean(options.isCheering);
  const cheerBounce = cheering ? Math.abs(Math.sin(time * 12)) * 5 : 0;

  const totalBob = Math.round(breath - walkBob - cheerBounce);

ctx.scale(options.view === 'front' ? 1 : dir, 1);

  // 1. Legs
  pOutline(ctx, -6 + legSwing * 0.5, -8, 5, 8, appearance.pants || '#1B142E');
  pOutline(ctx, 1 - legSwing * 0.5, -8, 5, 8, appearance.pants || '#1B142E');

  // 2. Torso / Shirt
  const shirtColor = options.hitFlash ? '#FFFFFF' : appearance.shirt;
  pOutline(ctx, -8, -22 + totalBob, 16, 14, shirtColor);

  // 3. Cultural Costume Overlays
  if (options.country === 'vietnam') {
    // Elegant emerald/red Ao Dai tunic tail & golden collar
    p(ctx, -7, -12 + totalBob, 14, 6, shirtColor);
    p(ctx, -2, -21 + totalBob, 4, 3, '#FFD23F');
  } else if (options.country === 'usa' && appearance.shirt) {
    // Denim vest outline / tie
    p(ctx, -2, -20 + totalBob, 4, 10, '#E53935');
  } else if (options.country === 'japan') {
    // Kimono wrap line & obi sash
    p(ctx, -8, -13 + totalBob, 16, 4, '#B91C1C');
  } else if (options.country === 'korea') {
    // Pop idol pastel lapels
    p(ctx, -6, -20 + totalBob, 3, 8, '#EC4899');
    p(ctx, 3, -20 + totalBob, 3, 8, '#EC4899');
  } else if (options.country === 'china') {
    // Martial tunic frogging
    p(ctx, -2, -18 + totalBob, 4, 2, '#FFD23F');
    p(ctx, -2, -14 + totalBob, 4, 2, '#FFD23F');
  } else if (options.country === 'brazil') {
    // Vibrant tropical sash
    p(ctx, -7, -13 + totalBob, 14, 3, '#16A34A');
  }

  // 4. Role Weapon / Item held
  ctx.save();
  if (cheering) {
    // Cheering arms raised high!
    pOutline(ctx, -10, -32 + totalBob, 4, 12, shirtColor);
    pOutline(ctx, 6, -32 + totalBob, 4, 12, shirtColor);
  } else if (appearance.deskItem === 'shield' || options.role === 'tank') {
    // Heavy protective shield forward
    pOutline(ctx, 6 + attackReach, -26 + totalBob, 7, 18, '#38BDF8', OUTLINE, 2);
    p(ctx, 8 + attackReach, -23 + totalBob, 3, 12, '#E0F2FE');
  } else if (appearance.deskItem === 'gauntlet' || options.role === 'brawler') {
    // Magma power fist
    pOutline(ctx, 7 + attackReach, -22 + totalBob, 9, 8, '#FF7A00', OUTLINE, 2);
    p(ctx, 8 + attackReach, -20 + totalBob, 4, 4, '#FFD23F');
  } else if (appearance.deskItem === 'blade' || options.role === 'assassin') {
    // Obsidian / steel katana blade
    pOutline(ctx, 8 + attackReach, -26 + totalBob, 4, 15, '#CBD5E1', OUTLINE, 1.8);
    p(ctx, 9 + attackReach, -24 + totalBob, 2, 11, '#FFFFFF');
  } else if (appearance.deskItem === 'tea' || options.role === 'support') {
    // Steaming coffee mug
    pOutline(ctx, 7 + attackReach, -20 + totalBob, 8, 8, '#FFB703', OUTLINE, 1.8);
    p(ctx, 8 + attackReach, -24 + totalBob, 2, 3, 'rgba(255,255,255,0.7)');
  } else {
    // Documents / stationery roll
    pOutline(ctx, 7 + attackReach, -21 + totalBob, 9, 6, '#FFFDF7', OUTLINE, 1.8);
  }
  ctx.restore();

  // 5. Head
  const skinColor = options.hitFlash ? '#FFFFFF' : appearance.skin;
  pOutline(ctx, -7, -35 + totalBob, 14, 13, skinColor);

  // Hair with lag physics
  pOutline(ctx, -8 + lagHair * 0.2, -38 + totalBob, 16, 5, appearance.hair);
  if (appearance.hairStyle === 'ponytail') {
    pOutline(ctx, -12 + lagHair * 0.6, -34 + totalBob, 5, 10, appearance.hair);
  } else if (appearance.hairStyle === 'spiky') {
    pOutline(ctx, -7, -42 + totalBob, 4, 5, appearance.hair);
    pOutline(ctx, 2, -42 + totalBob, 4, 5, appearance.hair);
  }

  // 6. Hats / Headgear
  if (appearance.hat === 'crown') {
    pOutline(ctx, -5, -42 + totalBob, 10, 5, '#FFD23F');
    p(ctx, -4, -41 + totalBob, 8, 2, '#FFE89E');
  } else if (appearance.hat === 'headband' || options.country === 'japan') {
    p(ctx, -7, -34 + totalBob, 14, 3, '#DC2626');
  } else if (appearance.hat === 'cap' || options.heroId === 'dragon_courier') {
    // Conical Nón Lá or courier cap
    pOutline(ctx, -10, -42 + totalBob, 20, 5, '#F59E0B');
    p(ctx, -4, -46 + totalBob, 8, 4, '#FBBF24');
  }

// Face (side profile faces RIGHT; front view keeps both eyes)
if (options.view === 'front') {
  p(ctx, -4, -30 + totalBob, 3, 3, '#FFFDF7');
  p(ctx, 2, -30 + totalBob, 3, 3, '#FFFDF7');
  p(ctx, -3, -29 + totalBob, 2, 2, '#09040F');
  p(ctx, 2, -29 + totalBob, 2, 2, '#09040F');
  if (appearance.glasses) {
    pOutline(ctx, -6, -32 + totalBob, 13, 6, 'rgba(28, 202, 216, 0.35)', '#09040F', 1.2);
  }
  if (appearance.headphones) {
    pOutline(ctx, -9, -32 + totalBob, 3, 7, '#FF7A00');
    pOutline(ctx, 6, -32 + totalBob, 3, 7, '#FF7A00');
  }
} else {
  p(ctx, -8, -37 + totalBob, 4, 9, appearance.hair);
  p(ctx, 8, -28 + totalBob, 2, 3, appearance.skin);
  p(ctx, -3, -29 + totalBob, 2, 3, appearance.skin);
  p(ctx, 3, -30 + totalBob, 3, 3, '#FFFDF7');
  p(ctx, 4, -29 + totalBob, 2, 2, '#09040F');
  p(ctx, 5, -24 + totalBob, 3, 2, '#09040F');
  if (appearance.glasses) {
    pOutline(ctx, 2, -32 + totalBob, 6, 6, 'rgba(28, 202, 216, 0.35)', '#09040F', 1.2);
    p(ctx, -6, -31 + totalBob, 8, 1, '#09040F');
  }
  if (appearance.headphones) {
    pOutline(ctx, -6, -32 + totalBob, 3, 7, '#FF7A00');
    p(ctx, -6, -38 + totalBob, 12, 2, '#FF7A00');
  }
}

  ctx.restore();

  // Floating combat status bars
  drawCombatBars(ctx, x, y - 48 * scale + totalBob * scale, options.hpRatio, options.manaRatio, options.stacks, true);
}

export function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  type: EnemyType,
  suitColor: string,
  accentColor: string,
  time: number,
  options: {
    hpRatio: number;
    buffed?: boolean;
    isBoss?: boolean;
    hitFlash?: boolean;
    flip?: boolean;
    facingVariant?: 'standard' | 'turned';
  }
) {
  const { x, y } = gridToScreen(gx, gy);
  drawEnemySpriteAt(ctx, x, y, 1, type, suitColor, accentColor, time, options);
}

/** Screen-space variant for the flat battle stage: feet at (sx, sy). */
export function drawEnemySpriteAt(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  baseScale: number,
  type: EnemyType,
  suitColor: string,
  accentColor: string,
  time: number,
  options: {
    hpRatio: number;
    buffed?: boolean;
    isBoss?: boolean;
    hitFlash?: boolean;
    flip?: boolean;
    facingVariant?: 'standard' | 'turned';
  }
) {
  const x = sx;
  const y = sy;
  const scale = baseScale * (options.isBoss ? 1.38 : 1);
  const flash = Boolean(options.hitFlash);

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  if (options.flip) ctx.scale(-1, 1);

  drawContactShadow(ctx, 0, 3, 15, 6, 0.55);

  const bob = Math.round(Math.abs(Math.sin(time * 8 + sx * 0.05)) * 2);
  const walk = Math.round(Math.sin(time * 8 + sx * 0.05) * 2);

  if (type === 'audit_robot') {
    // 1. Audit Robot (flame aura + red eyes + antennas + radio pulse)
    pOutline(ctx, -10, -28 + bob, 20, 22, flash ? '#FFFFFF' : '#3D4559', OUTLINE, 2);
    p(ctx, -7, -24 + bob, 14, 8, '#09040F');
    p(ctx, -5, -22 + bob, 3, 3, '#FF7A00');
    p(ctx, 2, -22 + bob, 3, 3, '#FF7A00');
    // Antennas
    p(ctx, -6, -36 + bob, 2, 8, '#CBD5E1');
    p(ctx, 4, -36 + bob, 2, 8, '#CBD5E1');
    pOutline(ctx, -8, -39 + bob, 5, 4, '#D92B2B');
    pOutline(ctx, 3, -39 + bob, 5, 4, '#D92B2B');
    // Pulsing cyan radar ring
    const rad = ((time * 28) % 36) + 8;
    ctx.strokeStyle = `rgba(28, 202, 216, ${Math.max(0, 1 - rad / 44)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rad, rad * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === 'audit_drone') {
    // 2. Audit Drone (quad rotor hovering with spinning blades & red lens)
    const hover = Math.sin(time * 12) * 4;
    pOutline(ctx, -12, -32 + hover, 24, 14, flash ? '#FFFFFF' : '#1E293B', OUTLINE, 2);
    p(ctx, -4, -28 + hover, 8, 6, '#EF4444');
    p(ctx, -2, -26 + hover, 4, 2, '#FFFFFF');
    // Spinning rotor blades
    const rotor = Math.sin(time * 40) * 12;
    p(ctx, -18 + rotor, -36 + hover, 14, 2, '#94A3B8');
    p(ctx, 4 - rotor, -36 + hover, 14, 2, '#94A3B8');
  } else if (type === 'stamp_officer') {
    // 3. Stamp Officer (riot police cap + giant red stamp shield)
    pOutline(ctx, -6, -8 + walk, 5, 8, '#09040F');
    pOutline(ctx, 1, -8 - walk, 5, 8, '#09040F');
    pOutline(ctx, -8, -24 + bob, 16, 16, flash ? '#FFFFFF' : suitColor);
    pOutline(ctx, -7, -36 + bob, 14, 12, '#CBD5E1');
    // Police peaked cap
    pOutline(ctx, -9, -42 + bob, 18, 6, '#1E293B');
    p(ctx, -3, -40 + bob, 6, 3, '#FFB703');
    // Giant red stamp held forward as a shield
    pOutline(ctx, 6, -28 + bob, 10, 20, '#DC2626', OUTLINE, 2);
    p(ctx, 8, -25 + bob, 6, 4, '#FCA5A5');
  } else if (type === 'undercover_auditor') {
    // 4. Undercover Auditor (trenchcoat + fedora + dark shades)
    pOutline(ctx, -7, -26 + bob, 14, 18, flash ? '#FFFFFF' : '#78350F');
    pOutline(ctx, -6, -37 + bob, 12, 11, '#CBD5E1');
    // Fedora
    pOutline(ctx, -11, -41 + bob, 22, 4, '#451A03');
    pOutline(ctx, -7, -46 + bob, 14, 6, '#5E2B14');
    // Dark sunglasses
p(ctx, 0, -34 + bob, 8, 3, '#09040F');
  } else if (type === 'chief_inspector') {
    // 5. Chief Inspector (navy cape + gold star + commander cap)
    pOutline(ctx, -8, -25 + bob, 16, 17, flash ? '#FFFFFF' : '#1E1B4B');
    // Flowing navy cape
    pOutline(ctx, -13, -24 + bob, 5, 18, '#312E81');
    // Peaked commander cap with gold star
    pOutline(ctx, -9, -43 + bob, 18, 7, '#0F172A');
    p(ctx, -2, -41 + bob, 4, 4, '#FFD23F');
    // Sinister stern face
    pOutline(ctx, -7, -36 + bob, 14, 12, '#E2E8F0');
    p(ctx, 1, -32 + bob, 4, 3, '#EF4444');
    p(ctx, 7, -29 + bob, 2, 3, '#E2E8F0');
  } else {
    // Default Tax Officer / Sprinter / Senior Inspector
    pOutline(ctx, -6, -8 + walk, 5, 8, '#09040F');
    pOutline(ctx, 1, -8 - walk, 5, 8, '#09040F');
    pOutline(ctx, -8, -23 + bob, 16, 15, flash ? '#FFFFFF' : suitColor);
p(ctx, 3, -22 + bob, 3, 9, accentColor);
    // Face & sinister red shades
    pOutline(ctx, -7, -35 + bob, 14, 12, '#CBD5E1');
    p(ctx, -6, -32 + bob, 12, 3, '#09040F');
p(ctx, 1, -31 + bob, 4, 2, '#EF4444');
p(ctx, 7, -28 + bob, 2, 3, '#CBD5E1');
    // Heavy tax briefcase
    pOutline(ctx, 7, -18 + bob, 9, 8, '#78350F');
  }

  ctx.restore();

  drawCombatBars(ctx, x, y - 48 * scale, options.hpRatio, 0, 0, false);
}


export function drawPetSprite(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  petId: PetId,
  time: number
) {
  const { x, y } = gridToScreen(gx, gy);
  drawPetSpriteAt(ctx, x, y, 1, petId, time);
}

/** Screen-space variant for the flat battle stage: feet at (sx, sy). */
export function drawPetSpriteAt(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  petId: PetId,
  time: number
) {
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  ctx.scale(scale, scale);
  const x = 0;
  const y = 0;
  drawContactShadow(ctx, x, y + 2, 11, 5, 0.45);
  const hop = Math.round(Math.abs(Math.sin(time * 5 + sx * 0.05)) * -2);

  if (petId === 'pepper') {
    pOutline(ctx, x - 8, y - 17 + hop, 16, 14, '#7E8BA3');
    p(ctx, x - 5, y - 14 + hop, 10, 5, '#09040F');
    p(ctx, x - 3, y - 13 + hop, 2, 2, '#2DD4BF');
    p(ctx, x + 1, y - 13 + hop, 2, 2, '#2DD4BF');
    p(ctx, x - 1, y - 21 + hop, 2, 4, '#FF9F1C');
  } else if (petId === 'pico') {
    pOutline(ctx, x - 8, y - 13 + hop, 16, 13, '#2DD4BF');
    p(ctx, x - 5, y - 11 + hop, 3, 3, '#FFFDF7');
    p(ctx, x + 2, y - 11 + hop, 3, 3, '#FFFDF7');
    p(ctx, x - 4, y - 10 + hop, 2, 2, '#09040F');
    p(ctx, x + 3, y - 10 + hop, 2, 2, '#09040F');
    pOutline(ctx, x - 4, y - 20 + hop, 8, 4, '#E2E8F0');
  } else {
    pOutline(ctx, x - 8, y - 12 + hop, 15, 9, '#D97706');
    pOutline(ctx, x - 6, y - 18 + hop, 10, 8, '#FFB703');
    p(ctx, x - 2, y - 15 + hop, 2, 2, '#09040F');
    p(ctx, x + 2, y - 15 + hop, 2, 2, '#09040F');
  }
  ctx.restore();
}

function drawCombatBars(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  hpRatio: number,
  manaRatio: number,
  stacks: number,
  isAlly: boolean
) {
  const bw = 30;
  // Angular segmented HP bar
  p(ctx, cx - bw / 2 - 1, topY - 1, bw + 2, 6, '#09040F');
  p(
    ctx,
    cx - bw / 2,
    topY,
    Math.max(0, bw * Math.min(1, hpRatio)),
    4,
    isAlly ? '#34C759' : '#D92B2B'
  );

  if (isAlly) {
    p(ctx, cx - bw / 2 - 1, topY + 5, bw + 2, 4, '#09040F');
    p(
      ctx,
      cx - bw / 2,
      topY + 6,
      Math.max(0, bw * Math.min(1, manaRatio)),
      2,
      '#1CCAD8'
    );
    if (stacks > 0) {
      for (let i = 0; i < Math.min(5, stacks); i++) {
        p(ctx, cx - 12 + i * 5, topY - 6, 4, 3, i === 4 ? '#FF7A00' : '#FFD23F');
      }
    }
  }
}

export function drawForegroundSilhouettes(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number
) {
  // Heavy black foreground silhouettes framing bottom-left & bottom-right corners (Dungeon Inc shot1 hallmark!)
  ctx.save();
  ctx.fillStyle = '#09040F';
  // Bottom-left jagged rock/crate/foliage silhouette
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  ctx.lineTo(0, viewH - 95);
  ctx.lineTo(38, viewH - 72);
  ctx.lineTo(75, viewH - 88);
  ctx.lineTo(118, viewH - 36);
  ctx.lineTo(165, viewH);
  ctx.closePath();
  ctx.fill();

  // Bottom-right jagged silhouette
  ctx.beginPath();
  ctx.moveTo(viewW, viewH);
  ctx.lineTo(viewW, viewH - 95);
  ctx.lineTo(viewW - 42, viewH - 68);
  ctx.lineTo(viewW - 84, viewH - 84);
  ctx.lineTo(viewW - 125, viewH - 32);
  ctx.lineTo(viewW - 170, viewH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawDuskMist(
  ctx: CanvasRenderingContext2D,
  minG: number,
  maxG: number,
  viewW: number,
  viewH: number,
  time: number
) {
  const boundsPts = [
    gridToScreen(minG - 0.5, minG - 0.5),
    gridToScreen(maxG + 0.5, minG - 0.5),
    gridToScreen(maxG + 0.5, maxG + 0.5),
    gridToScreen(minG - 0.5, maxG + 0.5),
  ];

  ctx.save();
  ctx.beginPath();
  ctx.rect(-viewW, -viewH, viewW * 3, viewH * 3);
  ctx.moveTo(boundsPts[0].x, boundsPts[0].y);
  ctx.lineTo(boundsPts[3].x, boundsPts[3].y);
  ctx.lineTo(boundsPts[2].x, boundsPts[2].y);
  ctx.lineTo(boundsPts[1].x, boundsPts[1].y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(13, 6, 24, 0.72)';
  ctx.fill('evenodd');

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const drift = Math.sin(time * 0.6 + i) * 8;
    const mx = Math.cos(angle) * ((maxG - minG + 2) * 34) + drift;
    const my = Math.sin(angle) * ((maxG - minG + 2) * 17) + drift * 0.4;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(94, 58, 142, 0.22)' : 'rgba(28, 202, 216, 0.12)';
    ctx.beginPath();
    ctx.ellipse(mx, my, 48, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
