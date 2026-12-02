/**
 * Facing system (owner correction, specs/animation.md):
 * Arena facing is a 180° ROTATION (the character turns around), NOT a mirror
 * flip — handedness must be preserved (a held item stays in the same
 * anatomical hand). A plain scaleX(-1) swaps hands on asymmetric sprites.
 *
 * Current placeholder sprites have no turned-around variants yet, so arena
 * rendering falls back to the mirror flip. When a character gains a real
 * turned-around sprite set, register its id in TURNED_SPRITES and the draw
 * functions will use variant 'turned' with no flip.
 */
export type FacingVariant = 'standard' | 'turned';

/** Sprite ids that have dedicated turned-around (180° rotation) artwork. */
export const TURNED_SPRITES: ReadonlySet<string> = new Set<string>([]);

export interface ResolvedFacing {
  variant: FacingVariant;
  /** Mirror-flip fallback; false once a turned sprite exists. */
  flip: boolean;
  /** Horizontal direction sign for dir-based draw functions. */
  dir: 1 | -1;
}

/**
 * Resolve how a sprite should face in the arena (opposite direction of the
 * office stage). Standard stage sprites face LEFT for staff / RIGHT for
 * inspectors; arena reverses that.
 */
export function resolveArenaFacing(spriteId: string): ResolvedFacing {
  if (TURNED_SPRITES.has(spriteId)) {
    return { variant: 'turned', flip: false, dir: 1 };
  }
  // Placeholder fallback: mirror flip (hands swap on asymmetric sprites —
  // known limitation until turned-around artwork lands).
  return { variant: 'standard', flip: true, dir: 1 };
}
