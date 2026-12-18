import { describe, expect, test } from '@jest/globals';

import { GLYPHS } from '../glyphs';
import { layoutHand } from '../hand';
import { scribblePill } from '../scribble';
import { WORDMARK_GROUPS, WORDMARK_INK, WORDMARK_SLANT, WORDMARK_STROKE } from '../wordmark';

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

// Jest runs in Node; the app's TypeScript setup has no Node types.
declare const __dirname: string;

describe('wordmark', () => {
  // Read the banner itself, so the app's wordmark cannot drift from it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require('fs') as { readFileSync(path: string, encoding: 'utf8'): string };
  const banner = readFileSync(`${__dirname}/../../../brand/rondhe-banner.svg`, 'utf8');

  test('draws the same strokes, tilts, colour and weight as the banner', () => {
    const bannerGroups = [...banner.matchAll(/<g transform="(translate\(\d+ 0\) rotate[^"]*)">(.*?)<\/g>/g)].map(
      ([, transform, body]) => ({
        transform,
        strokes: [...body.matchAll(/<path d="([^"]*)"\/>/g)].map(([, d]) => d),
      }),
    );
    expect(bannerGroups).toHaveLength(3);
    expect(WORDMARK_GROUPS).toEqual(bannerGroups);
    expect(banner).toContain(`stroke="${WORDMARK_INK}" stroke-width="${WORDMARK_STROKE}"`);
    expect(banner).toContain(`<g transform="${WORDMARK_SLANT}">`);
  });
});
