// Shared bitmap font for high-frequency stage text (floating numbers,
// skill pills, specialty stars). BitmapText batches every glyph into a
// single draw call, unlike Text which costs one texture + draw each —
// that difference is what keeps the rooms stage under its draw-call
// budget while income/damage numbers stream constantly.

import { BitmapFont, TextStyle } from 'pixi.js';

export const FLOAT_FONT = 'RetronFloat';

const VN_CHARS =
  'àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ' +
  'ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ★';

let installed = false;
let installPromise: Promise<boolean> | null = null;

/**
 * Install the bitmap font once (after the webfont is ready so glyphs
 * bake with the real face). Resolves false when unavailable — callers
 * fall back to regular Text.
 */
export function ensureBitmapFonts(): Promise<boolean> {
  if (installed) return Promise.resolve(true);
  if (!installPromise) {
    installPromise = (async () => {
      try {
        if (document.fonts?.load) {
          await document.fonts.load('800 36px "SVN-Retron2000"');
        }
        BitmapFont.install({
          name: FLOAT_FONT,
          style: new TextStyle({
            fontFamily: '"SVN-Retron2000", sans-serif',
            fontSize: 36,
            fontWeight: '800',
            fill: 0xffffff,
            stroke: { color: 0x09040f, width: 7 },
          }),
          chars: [[' ', '~'], VN_CHARS],
          resolution: 2,
          // Baked text stays linear (exception to the nearest law):
          // glyphs are downscaled from the 2x atlas every frame.
          textureStyle: { scaleMode: 'linear' },
        });
        installed = true;
        return true;
      } catch (err) {
        console.warn('BitmapFont install failed; falling back to Text', err);
        return false;
      }
    })();
  }
  return installPromise;
}

export function bitmapFontsReady(): boolean {
  return installed;
}
