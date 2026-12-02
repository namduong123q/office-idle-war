// Pixel VFX & Combat Primitives for Office Idle War
// 100% Deterministic Hand-Crafted Pixel Primitives matching Dungeon Inc Style Reference

export type VfxKind =
  | 'magma_burst'
  | 'paper_tornado'
  | 'espresso_vortex'
  | 'heal_sparkles'
  | 'shield_ring'
  | 'stamp_slam'
  | 'robot_signal';

export interface ActivePixelVfx {
  id: string;
  kind: VfxKind;
  x: number;
  y: number;
  progress: number; // 0..1
  durationSec: number;
  scale?: number;
}

const OUTLINE = '#09040F';

function px(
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

function pxBox(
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

// 1. Magma Punch Burst (Fighter / Brawler)
export function drawPixelMagmaBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  const radius = Math.round(prog * 36);
  // Expanding fiery concentric shock waves
  ctx.strokeStyle = '#FF7A00';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Core blast
  if (prog < 0.6) {
    const coreR = Math.max(3, Math.round((1 - prog / 0.6) * 16));
    pxBox(ctx, -coreR, -coreR * 0.7, coreR * 2, coreR * 1.4, '#FFD23F');
    px(ctx, -coreR * 0.5, -coreR * 0.4, coreR, coreR * 0.8, '#FFFDF7');
  }

  // 8 flying magma ember rocks
  const count = 8;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + prog * 1.5;
    const dist = prog * 44 + (i % 3) * 6;
    const ex = Math.cos(ang) * dist;
    const ey = Math.sin(ang) * (dist * 0.55);
    const sz = Math.max(2, Math.round((1 - prog) * 6));
    pxBox(ctx, ex - sz / 2, ey - sz / 2, sz, sz, i % 2 === 0 ? '#FF7A00' : '#E53935');
  }

  ctx.restore();
}

// 2. Paper Tornado (Shooter / Admin / Marketing)
export function drawPixelPaperTornado(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  const rotSpeed = prog * 14;
  // Swirling dust funnel rings
  ctx.strokeStyle = 'rgba(255, 253, 247, 0.45)';
  ctx.lineWidth = 2;
  for (let h = 0; h < 40; h += 10) {
    const r = (h / 40) * 26 + 10;
    ctx.beginPath();
    ctx.ellipse(0, -h, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Spinning rectangular document pages
  const papers = 10;
  for (let i = 0; i < papers; i++) {
    const t = (i / papers + prog * 1.8) % 1;
    const y = -t * 46;
    const r = (t * 22) + 8;
    const ang = (i * 1.2) + rotSpeed;
    const x = Math.cos(ang) * r;
    const paperColor = i % 3 === 0 ? '#FFB703' : i % 2 === 0 ? '#FFE89E' : '#FFFFFF';
    pxBox(ctx, x - 5, y - 3, 10, 6, paperColor);
  }

  ctx.restore();
}

// 3. Espresso Vortex (Support / Barista / Reception)
export function drawPixelEspressoVortex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  const rot = prog * 12;
  // Dark coffee swirl rings
  ctx.strokeStyle = '#5E2B14';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26 * prog + 8, (26 * prog + 8) * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16 * prog + 4, (16 * prog + 4) * 0.5, rot, 0, Math.PI * 1.6);
  ctx.stroke();

  // Tumbling coffee beans & steam puffs
  for (let b = 0; b < 6; b++) {
    const ang = b * 1.05 + rot;
    const dist = (b * 4 + prog * 18) % 24 + 6;
    const bx = Math.cos(ang) * dist;
    const by = Math.sin(ang) * dist * 0.5;
    pxBox(ctx, bx - 3, by - 2, 6, 4, '#381A08');
  }

  // Rising white steam
  const steamY = -prog * 32;
  px(ctx, -4, steamY, 3, 4, 'rgba(244, 236, 255, 0.75)');
  px(ctx, 3, steamY - 6, 4, 3, 'rgba(244, 236, 255, 0.6)');

  ctx.restore();
}

// 4. Heal Sparkles (Support / Monk / Green)
export function drawPixelHealSparkles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  // Emerald spiral ribbon
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 3; a += 0.4) {
    const r = (a / (Math.PI * 3)) * 22;
    const y = -a * 10 - prog * 20;
    const x = Math.cos(a + prog * 8) * r;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 4-point pixel sparkles
  const sparkles = 5;
  for (let i = 0; i < sparkles; i++) {
    const ang = i * 1.25 + prog * 6;
    const dist = 12 + (i % 2) * 10;
    const sx = Math.cos(ang) * dist;
    const sy = -prog * 38 - (i * 6);
    // Draw 4-point cross
    px(ctx, sx - 1, sy - 3, 2, 7, '#6EE7B7');
    px(ctx, sx - 3, sy - 1, 7, 2, '#6EE7B7');
    px(ctx, sx - 0.5, sy - 0.5, 1, 1, '#FFFFFF');
  }

  ctx.restore();
}

// 5. Golden Shield Ring (Tank / Barrier)
export function drawPixelShieldRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  const radius = Math.min(32, 14 + prog * 24);
  // Glowing floor rune ring
  ctx.strokeStyle = '#FFD23F';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * 0.52, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 4 cardinal rune notches
  for (let n = 0; n < 4; n++) {
    const ang = (n / 4) * Math.PI * 2;
    const nx = Math.cos(ang) * radius;
    const ny = Math.sin(ang) * radius * 0.52;
    pxBox(ctx, nx - 2, ny - 2, 5, 4, '#FF7A00');
  }

  // Floating radiant shield crest
  const crestY = -28 + Math.sin(prog * 10) * 3;
  pxBox(ctx, -8, crestY - 10, 16, 18, '#FFB703', '#09040F', 2);
  px(ctx, -5, crestY - 7, 10, 12, '#FFD23F');
  px(ctx, -2, crestY - 4, 4, 6, '#FFFFFF');

  ctx.restore();
}

// 6. Stamp Slam (Stamp Officer / Demolition / Red Shock)
export function drawPixelStampSlam(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  if (prog < 0.4) {
    // Stamp coming down fast
    const stampY = -40 + (prog / 0.4) * 38;
    pxBox(ctx, -14, stampY - 14, 28, 14, '#DC2626', OUTLINE, 2.5);
    pxBox(ctx, -5, stampY - 26, 10, 12, '#991B1B', OUTLINE, 2);
    px(ctx, -11, stampY - 12, 22, 4, '#FCA5A5');
  } else {
    // Crushing impact shock waves + red sparks
    const impactProg = (prog - 0.4) / 0.6;
    const r = impactProg * 36 + 12;

    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 4 angular spike dust clouds
    const spikes = [
      { x: -r, y: 0 },
      { x: r, y: 0 },
      { x: 0, y: -r * 0.5 },
      { x: 0, y: r * 0.5 },
    ];
    for (const sp of spikes) {
      pxBox(ctx, sp.x - 4, sp.y - 3, 8, 6, '#FF7A00');
      px(ctx, sp.x - 2, sp.y - 1, 4, 2, '#FFD23F');
    }
  }

  ctx.restore();
}

// 7. Robot Signal Waves & Flame Aura (Audit Robot / Tech)
export function drawPixelRobotSignal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  // Concentric cyan radio brackets
  const wave1 = (prog * 38) % 36;
  const wave2 = ((prog * 38) + 14) % 36;

  ctx.strokeStyle = '#1CCAD8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -32, wave1, -Math.PI * 0.7, -Math.PI * 0.3);
  ctx.stroke();

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -32, wave2, -Math.PI * 0.75, -Math.PI * 0.25);
  ctx.stroke();

  // Flickering orange-blue pixel flames around base
  const flames = 6;
  for (let f = 0; f < flames; f++) {
    const fx = (f - 2.5) * 6;
    const fh = Math.abs(Math.sin(prog * 18 + f)) * 14 + 4;
    pxBox(ctx, fx - 2, -fh, 4, fh, f % 2 === 0 ? '#FF7A00' : '#1CCAD8');
  }

  ctx.restore();
}

// Master Dispatcher for Active Pixel VFX
export function renderActivePixelVfx(
  ctx: CanvasRenderingContext2D,
  vfx: ActivePixelVfx
) {
  switch (vfx.kind) {
    case 'magma_burst':
      drawPixelMagmaBurst(ctx, vfx.x, vfx.y, vfx.progress, vfx.scale);
      break;
    case 'paper_tornado':
      drawPixelPaperTornado(ctx, vfx.x, vfx.y, vfx.progress, vfx.scale);
      break;
    case 'espresso_vortex':
      drawPixelEspressoVortex(ctx, vfx.x, vfx.y, vfx.progress, vfx.scale);
      break;
    case 'heal_sparkles':
      drawPixelHealSparkles(ctx, vfx.x, vfx.y, vfx.progress, vfx.scale);
      break;
    case 'shield_ring':
      drawPixelShieldRing(ctx, vfx.x, vfx.y, vfx.progress, vfx.scale);
      break;
    case 'stamp_slam':
      drawPixelStampSlam(ctx, vfx.x, vfx.y, vfx.progress, vfx.scale);
      break;
    case 'robot_signal':
      drawPixelRobotSignal(ctx, vfx.x, vfx.y, vfx.progress, vfx.scale);
      break;
  }
}

// Pixel Rank Badges (Bronze to Legend) matching Arena Reference
export function drawPixelRankBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rank: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Legend',
  size = 48
) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  const s = size / 48;
  ctx.scale(s, s);

  if (rank === 'Bronze') {
    // Weathered copper goblet with studs
    pxBox(ctx, -14, -18, 28, 26, '#92400E', OUTLINE, 2.5);
    pxBox(ctx, -12, -16, 24, 8, '#B45309');
    pxBox(ctx, -6, 8, 12, 10, '#78350F', OUTLINE, 2);
    pxBox(ctx, -10, 18, 20, 6, '#92400E', OUTLINE, 2);
  } else if (rank === 'Silver') {
    // Polished steel wing shield
    pxBox(ctx, -16, -18, 32, 28, '#64748B', OUTLINE, 2.5);
    px(ctx, -12, -15, 24, 6, '#CBD5E1');
    px(ctx, -8, -5, 16, 12, '#94A3B8');
    pxBox(ctx, -18, -12, 6, 16, '#475569');
    pxBox(ctx, 12, -12, 6, 16, '#475569');
  } else if (rank === 'Gold') {
    // Radiant gilded chalice with ruby jewel
    pxBox(ctx, -16, -20, 32, 28, '#FFB703', OUTLINE, 2.5);
    px(ctx, -13, -17, 26, 8, '#FFD23F');
    px(ctx, -11, -5, 22, 10, '#F59E0B');
    pxBox(ctx, -4, -6, 8, 8, '#E53935', OUTLINE, 2);
    pxBox(ctx, -8, 8, 16, 10, '#D97706', OUTLINE, 2);
    pxBox(ctx, -12, 18, 24, 6, '#FFB703', OUTLINE, 2);
  } else if (rank === 'Platinum') {
    // Cyan-infused titanium crest with dual wings
    pxBox(ctx, -18, -20, 36, 30, '#0284C7', OUTLINE, 2.5);
    px(ctx, -14, -16, 28, 8, '#38BDF8');
    px(ctx, -10, -4, 20, 12, '#BAE6FD');
    pxBox(ctx, -5, -8, 10, 10, '#E0F2FE', OUTLINE, 2);
    pxBox(ctx, -22, -14, 6, 18, '#0369A1');
    pxBox(ctx, 16, -14, 6, 18, '#0369A1');
  } else if (rank === 'Diamond') {
    // Floating faceted azure crystal with diamond halo
    pxBox(ctx, -14, -22, 28, 36, '#2563EB', OUTLINE, 2.5);
    px(ctx, -10, -18, 20, 12, '#60A5FA');
    px(ctx, -7, -2, 14, 12, '#93C5FD');
    px(ctx, -2, -14, 4, 22, '#EFF6FF');
    // Diamond halo star
    px(ctx, -18, -6, 4, 4, '#38BDF8');
    px(ctx, 14, -6, 4, 4, '#38BDF8');
  } else {
    // Legend: Crowned royal obsidian-gold imperial goblet with purple glow
    pxBox(ctx, -18, -16, 36, 30, '#581C87', OUTLINE, 3);
    px(ctx, -14, -12, 28, 10, '#A855F7');
    px(ctx, -10, 2, 20, 10, '#C084FC');
    // Gold crown on top
    pxBox(ctx, -16, -26, 32, 10, '#FFD23F', OUTLINE, 2);
    px(ctx, -14, -24, 28, 3, '#FFE89E');
    pxBox(ctx, -10, 14, 20, 10, '#FFB703', OUTLINE, 2);
    pxBox(ctx, -14, 22, 28, 6, '#D97706', OUTLINE, 2);
  }

  ctx.restore();
}
