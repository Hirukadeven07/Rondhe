import { describe, expect, it } from '@jest/globals';

import { colors, paperAt } from '@/theme';

describe('paperAt', () => {
  it('is the paper colour at the given opacity', () => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(colors.paper.slice(i, i + 2), 16));
    expect(paperAt(0.28)).toBe(`rgba(${r}, ${g}, ${b}, 0.28)`);
    expect(paperAt(0)).toBe(`rgba(${r}, ${g}, ${b}, 0)`);
  });

  it('is the icy blue paper', () => {
    expect(paperAt(1)).toBe('rgba(238, 249, 255, 1)');
  });
});
