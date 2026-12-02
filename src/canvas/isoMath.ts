export const TILE_W = 88;
export const TILE_H = 44;

export interface IsoPoint {
  x: number;
  y: number;
}

export function gridToScreen(gx: number, gy: number): IsoPoint {
  return {
    x: Math.round((gx - gy) * (TILE_W / 2)),
    y: Math.round((gx + gy) * (TILE_H / 2)),
  };
}

export function screenToGrid(sx: number, sy: number): { gx: number; gy: number } {
  const halfW = TILE_W / 2;
  const halfH = TILE_H / 2;
  const gx = (sx / halfW + sy / halfH) / 2;
  const gy = (sy / halfH - sx / halfW) / 2;
  return { gx: Math.round(gx), gy: Math.round(gy) };
}

export function tileDepth(gx: number, gy: number): number {
  return gx + gy;
}
