import { describe, expect, it } from '@jest/globals';

import { TICK_CENTRE, TICK_CENTRE_LENGTH, TICK_OUTLINE } from '../tick';

const points = (d: string) =>
  d
    .replace(/[MZ]/g, '')
    .split('L')
    .map((p) => p.trim().split(/\s+/).map(Number));

describe('the tick', () => {
  it('is a closed outline inside its 200 x 120 grid', () => {
    expect(TICK_OUTLINE.startsWith('M')).toBe(true);
    expect(TICK_OUTLINE.trim().endsWith('Z')).toBe(true);
    for (const [x, y] of points(TICK_OUTLINE)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(200);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(120);
    }
  });

  it('has a centre line no longer than the dash that hides it', () => {
    const pts = points(TICK_CENTRE);
    let length = 0;
    for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    expect(length).toBeLessThanOrEqual(TICK_CENTRE_LENGTH);
    expect(length).toBeGreaterThan(TICK_CENTRE_LENGTH * 0.9);
  });

  it('runs left to right, ending at the tip in the top right', () => {
    const pts = points(TICK_CENTRE);
    expect(pts[0][0]).toBeLessThan(pts[pts.length - 1][0]);
    expect(pts[pts.length - 1][1]).toBeLessThan(pts[0][1]);
  });
});
