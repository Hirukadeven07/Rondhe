// Lays out text in the Rondhe Hand alphabet, the same way the brand sheet
// (brand/rondhe-hand.html) does: each letter tilts and bobs a little, by a
// seeded amount, so a word looks written rather than typeset.

import { GLYPHS } from './glyphs';

/** One stroke, ready for an SVG <Path>, in glyph units. */
export type HandStroke = {
  d: string;
  /** SVG transform for the letter it belongs to. */
  transform: string;
};

export type HandLayout = {
  strokes: HandStroke[];
  /** viewBox of the laid-out text, in glyph units. */
  viewBox: { x: number; y: number; width: number; height: number };
};

/** Glyph units: ascender to descender plus a margin. */
export const HAND_LINE_TOP = 4;
export const HAND_LINE_HEIGHT = 166;
const SPACE = 30;
const SLANT = -5; // degrees, leans the letters forward

// Small seeded random so every letter wobbles the same way on every render.
function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const glyphFor = (ch: string) => GLYPHS[ch] ?? GLYPHS[ch.toLowerCase()] ?? GLYPHS[ch.toUpperCase()];

/** Lays out `text`; characters without a glyph are skipped. */
export function layoutHand(text: string, { gap = 1, pad = 14 }: { gap?: number; pad?: number } = {}): HandLayout {
  const strokes: HandStroke[] = [];
  let x = 0;
  [...text].forEach((ch, i) => {
    if (ch === ' ') {
      x += SPACE;
      return;
    }
    const glyph = glyphFor(ch);
    if (!glyph) return;
    const seed = ch.charCodeAt(0) * 7 + i * 13;
    const rot = (rand(seed) - 0.5) * 8; // +/- 4 deg
    const dy = (rand(seed + 17) - 0.5) * 7; // +/- 3.5 units
    const sx = 1 + (rand(seed + 31) - 0.5) * 0.08; // slight width change
    const transform =
      `translate(${x.toFixed(1)} ${dy.toFixed(1)}) rotate(${rot.toFixed(2)} ${glyph.w / 2} 100) ` +
      `translate(0 120) skewX(${SLANT}) scale(${sx.toFixed(3)} 1) translate(0 -120)`;
    for (const d of glyph.s) strokes.push({ d, transform });
    x += glyph.w + gap;
  });
  const width = Math.max(x - gap, 1);
  return {
    strokes,
    viewBox: { x: -pad, y: HAND_LINE_TOP, width: width + pad * 2, height: HAND_LINE_HEIGHT },
  };
}
