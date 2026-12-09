// Runtime-generated particle glyph sheet: every battle particle kind is
// baked once into a single canvas texture, so the ParticleContainer
// batches all particles into ONE draw call regardless of kind.
//
// Chuẩn nét: glyphs are drawn with smooth curves and flat fills (plus a
// soft baked cel highlight) — no jagged or wobbly ink. Glyphs are white;
// per-particle tint supplies the color, exactly like the Canvas2D VFX
// tinted its shapes.

import { Rectangle, Texture } from 'pixi.js';

export type GlyphKind =
  | 'spark'
  | 'glow'
  | 'plus'
  | 'star'
  | 'heart'
  | 'coin'
  | 'paper'
  | 'drop'
  | 'shard'
  | 'smoke'
  | 'note'
  | 'crescent';

const CELL = 96;
const COLS = 6;
const KINDS: GlyphKind[] = [
  'spark', 'glow', 'plus', 'star', 'heart', 'coin',
  'paper', 'drop', 'shard', 'smoke', 'note', 'crescent',
];

let glyphs: Map<GlyphKind, Texture> | null = null;

function drawGlyph(ctx: CanvasRenderingContext2D, kind: GlyphKind, cx: number, cy: number): void {
  const s = CELL * 0.36;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (kind) {
    case 'spark': {
      // Short tapered streak pointing +x (rotated to velocity at runtime).
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.16);
      ctx.quadraticCurveTo(s * 0.4, -s * 0.3, s, 0);
      ctx.quadraticCurveTo(s * 0.4, s * 0.3, -s, s * 0.16);
      ctx.quadraticCurveTo(-s * 0.5, 0, -s, -s * 0.16);
      ctx.fill();
      break;
    }
    case 'glow': {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'plus': {
      const w = s * 0.36;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -s / 2, w, s, w * 0.32);
      ctx.roundRect(-s / 2, -w / 2, s, w, w * 0.32);
      ctx.fill();
      break;
    }
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? s : s * 0.46;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.62);
      ctx.bezierCurveTo(-s * 1.05, -s * 0.05, -s * 0.52, -s * 0.95, 0, -s * 0.38);
      ctx.bezierCurveTo(s * 0.52, -s * 0.95, s * 1.05, -s * 0.05, 0, s * 0.62);
      ctx.fill();
      break;
    }
    case 'coin': {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = s * 0.1;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'paper': {
      ctx.beginPath();
      ctx.roundRect(-s * 0.62, -s * 0.45, s * 1.24, s * 0.9, s * 0.08);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = s * 0.07;
      for (const dy of [-0.18, 0.02, 0.22]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.42, s * dy);
        ctx.lineTo(s * 0.42, s * dy);
        ctx.stroke();
      }
      break;
    }
    case 'drop': {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.72, -s * 0.08, s * 0.56, s * 0.62, 0, s * 0.72);
      ctx.bezierCurveTo(-s * 0.56, s * 0.62, -s * 0.72, -s * 0.08, 0, -s);
      ctx.fill();
      break;
    }
    case 'shard': {
      ctx.beginPath();
      ctx.moveTo(-s * 0.62, s * 0.42);
      ctx.quadraticCurveTo(0, s * 0.2, s * 0.62, s * 0.3);
      ctx.quadraticCurveTo(s * 0.2, -s * 0.2, 0, -s * 0.74);
      ctx.quadraticCurveTo(-s * 0.3, -s * 0.1, -s * 0.62, s * 0.42);
      ctx.fill();
      break;
    }
    case 'smoke': {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
      g.addColorStop(0, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.4)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      for (const [dx, dy, r] of [[-0.3, 0.1, 0.55], [0.3, 0.05, 0.6], [0, -0.25, 0.5]] as const) {
        ctx.beginPath();
        ctx.arc(dx * s, dy * s, r * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'note': {
      ctx.font = `bold ${Math.round(s * 1.7)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♪', 0, s * 0.08);
      break;
    }
    case 'crescent': {
      // Crescent-moon slash arc, opening toward +x (mirrored by scaleX).
      const R = s * 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, R, -1.12, 1.12);
      ctx.arc(R * 0.44, 0, R * 0.82, 1.02, -1.02, true);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export function getGlyphTextures(): Map<GlyphKind, Texture> {
  if (glyphs) return glyphs;
  const rows = Math.ceil(KINDS.length / COLS);
  const canvas = document.createElement('canvas');
  canvas.width = COLS * CELL;
  canvas.height = rows * CELL;
  const ctx = canvas.getContext('2d')!;
  KINDS.forEach((kind, i) => {
    const cx = (i % COLS) * CELL + CELL / 2;
    const cy = Math.floor(i / COLS) * CELL + CELL / 2;
    drawGlyph(ctx, kind, cx, cy);
  });
  const base = Texture.from(canvas);
  // Exception to the nearest law: these glyphs are soft radial
  // gradients (lamp glow, flashes) drawn on canvas, not pixel art —
  // nearest would band them into blocks when scaled up.
  base.source.style.scaleMode = 'linear';
  base.source.style.update();
  glyphs = new Map();
  KINDS.forEach((kind, i) => {
    const frame = new Rectangle((i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL);
    glyphs!.set(kind, new Texture({ source: base.source, frame }));
  });
  return glyphs;
}

export function glyphTexture(kind: GlyphKind): Texture {
  return getGlyphTextures().get(kind)!;
}

/** Map a VfxSystem particle kind (+ optional Kenney tex name) to a glyph. */
export function glyphForParticle(kind: string, tex?: string): GlyphKind {
  switch (kind) {
    case 'plus': return 'plus';
    case 'star': return 'star';
    case 'heart': return 'heart';
    case 'coin': return 'coin';
    case 'paper': return 'paper';
    case 'drop': return 'drop';
    case 'shard': return 'shard';
    case 'note': return 'note';
    case 'tex':
      if (tex === 'smoke_01') return 'smoke';
      if (tex === 'magic_01') return 'glow';
      return 'glow';
    default: return 'spark';
  }
}

export function hexToNumber(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (m) return parseInt(m[1], 16);
  const m3 = /^#?([0-9a-f]{3})$/i.exec(hex.trim());
  if (m3) {
    const [r, g, b] = m3[1].split('');
    return parseInt(r + r + g + g + b + b, 16);
  }
  return 0xffffff;
}
