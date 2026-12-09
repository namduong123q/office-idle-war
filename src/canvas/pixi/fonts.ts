// GPU bitmap fonts for battle text (damage numbers, skill names, banners).
// Two installed fonts mirror the game's type system:
//   PixiRetron  — SVN-Retron2000 (numbers, floats, labels)
//   PixiSchool  — SVN-SchoolBackyard (banners, room signs)
// Glyphs are baked white with a thick dark stroke (chuẩn nét: chữ viền đen
// đậm sạch) and tinted per instance, so every BitmapText shares one atlas
// texture and batches into a single draw call.

import { BitmapFont, BitmapText, Text, TextStyle } from 'pixi.js';

export const FONT_RETRON = 'PixiRetron';
export const FONT_SCHOOL = 'PixiSchool';

// ASCII + full Vietnamese precomposed set + battle punctuation.
const VI_CHARS =
  'àáâãèéêìíòóôõùúýăđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ' +
  'ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐÊÔƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ';
const CHARS: (string | string[])[] = [
  ['a', 'z'],
  ['A', 'Z'],
  ['0', '9'],
  ' !?.,:;+-−×/()[]%★⚠▼▲♥♪\'"',
  VI_CHARS,
];

let fontsReady = false;
let fontsPromise: Promise<boolean> | null = null;

async function loadWebFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('700 32px "SVN-Retron2000"'),
      document.fonts.load('400 32px "SVN-Retron2000"'),
      document.fonts.load('700 40px "SVN-SchoolBackyard"'),
      document.fonts.load('400 40px "SVN-SchoolBackyard"'),
    ]);
  } catch {
    // Font load failure → BitmapFont falls back to a system sans; the
    // battle stays readable and the DOM UI still uses the real fonts.
  }
}

export function ensureBattleFonts(): Promise<boolean> {
  if (fontsPromise) return fontsPromise;
  fontsPromise = (async () => {
    await loadWebFonts();
    try {
      BitmapFont.install({
        name: FONT_RETRON,
        style: {
          fontFamily: 'SVN-Retron2000',
          fontSize: 34,
          fontWeight: '700',
          fill: '#ffffff',
          stroke: { color: '#09040F', width: 6, join: 'round' },
        },
        chars: CHARS,
        resolution: 2,
        padding: 6,
        textureStyle: { scaleMode: 'linear' }, // text exception, see bitmapFont.ts
      });
      BitmapFont.install({
        name: FONT_SCHOOL,
        style: {
          fontFamily: 'SVN-SchoolBackyard',
          fontSize: 44,
          fontWeight: '700',
          fill: '#ffffff',
          stroke: { color: '#09040F', width: 7, join: 'round' },
        },
        chars: CHARS,
        resolution: 2,
        padding: 6,
        textureStyle: { scaleMode: 'linear' }, // text exception, see bitmapFont.ts
      });
      fontsReady = true;
    } catch (err) {
      console.warn('BitmapFont install failed, falling back to Text', err);
      fontsReady = false;
    }
    return fontsReady;
  })();
  return fontsPromise;
}

export function battleFontsReady(): boolean {
  return fontsReady;
}

export interface BattleTextHandle {
  /** Display object to add to the stage. */
  view: BitmapText | Text;
  setText(text: string): void;
  setTint(color: number): void;
  setFontSize(size: number): void;
  measureWidth(): number;
}

/**
 * Create a battle text (BitmapText when fonts installed, else Text).
 * Anchor is centered (0.5, 0.5) — callers position by center.
 */
export function makeBattleText(font: string, size: number, tint = 0xffffff): BattleTextHandle {
  if (fontsReady) {
    const view = new BitmapText({
      text: '',
      style: { fontFamily: font, fontSize: size, fill: '#ffffff' },
    });
    view.anchor.set(0.5);
    view.tint = tint;
    let lastSize = size;
    let lastTint = tint;
    return {
      view,
      setText: (t) => {
        if (view.text !== t) view.text = t;
      },
      setTint: (c) => {
        if (c !== lastTint) {
          lastTint = c;
          view.tint = c;
        }
      },
      setFontSize: (s) => {
        const r = Math.round(s);
        if (r !== lastSize) {
          lastSize = r;
          view.style.fontSize = r;
        }
      },
      measureWidth: () => view.width,
    };
  }
  const family = font === FONT_SCHOOL ? '"SVN-SchoolBackyard", sans-serif' : '"SVN-Retron2000", sans-serif';
  const style = new TextStyle({
    fontFamily: family,
    fontSize: size,
    fontWeight: '700',
    fill: '#ffffff',
    stroke: { color: '#09040F', width: 5, join: 'round' },
  });
  const view = new Text({ text: '', style, textureStyle: { scaleMode: 'linear' } });
  view.anchor.set(0.5);
  view.tint = tint;
  let lastSize = size;
  let lastTint = tint;
  return {
    view,
    setText: (t) => {
      if (view.text !== t) view.text = t;
    },
    setTint: (c) => {
      if (c !== lastTint) {
        lastTint = c;
        view.tint = c;
      }
    },
    setFontSize: (s) => {
      const r = Math.round(s);
      if (r !== lastSize) {
        lastSize = r;
        view.style.fontSize = r;
      }
    },
    measureWidth: () => view.width,
  };
}
