import { describe, expect, test } from '@jest/globals';

import { GLYPHS } from '../glyphs';
import { layoutHand } from '../hand';
import { scribblePill } from '../scribble';

describe('layoutHand', () => {
  test('covers every lower-case letter and the punctuation the app uses', () => {
    for (const ch of 'abcdefghijklmnopqrstuvwxyz.?') expect(GLYPHS[ch]).toBeDefined();
  });

  test('lays out the same way every time', () => {
    expect(layoutHand('rondhe.')).toEqual(layoutHand('rondhe.'));
  });

  test('is as wide as its letters, spaces and padding', () => {
    const { viewBox, strokes } = layoutHand('a b', { gap: 0, pad: 10 });
    expect(viewBox.width).toBe(GLYPHS.a.w + 30 + GLYPHS.b.w + 20);
    expect(strokes).toHaveLength(GLYPHS.a.s.length + GLYPHS.b.s.length);
  });

  test('skips characters it has no glyph for', () => {
    expect(layoutHand('a~').strokes).toHaveLength(GLYPHS.a.s.length);
  });
});

describe('scribblePill', () => {
  test('is a single smooth stroke inside the box', () => {
    const d = scribblePill(240, 74);
    expect(d.startsWith('M')).toBe(true);
    const numbers = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const xs = numbers.filter((_, i) => i % 2 === 0);
    const ys = numbers.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeGreaterThan(-1);
    expect(Math.max(...xs)).toBeLessThan(241);
    expect(Math.min(...ys)).toBeGreaterThan(-1);
    expect(Math.max(...ys)).toBeLessThan(75);
  });
});
