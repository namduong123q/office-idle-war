// Factory for stage character views. Kept in its own module so
// CharacterView.ts (interface + SpriteCharacterView) does not import
// MannequinCharacterView, which itself imports SpriteCharacterView as
// its fallback — that pair formed an import cycle.

import type { CharacterView } from './CharacterView';
import { MannequinCharacterView } from './mannequin/MannequinCharacterView';

/** MannequinCharacterView renders actors with a mannequin rig set as
 *  articulated mannequins and delegates every other actor to
 *  SpriteCharacterView. */
export function createCharacterView(): CharacterView {
  return new MannequinCharacterView();
}
