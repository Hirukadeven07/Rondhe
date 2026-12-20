import { describe, expect, it } from '@jest/globals';

import { keyboardOverlap } from '../useKeyboardOverlap';

describe('keyboardOverlap', () => {
  it('is the whole keyboard when it is docked at the bottom', () => {
    expect(keyboardOverlap({ screenY: 538, height: 336 }, 874)).toBe(336);
  });

  it('allows for rounding at the bottom edge', () => {
    expect(keyboardOverlap({ screenY: 537.67, height: 335.67 }, 874)).toBe(336);
  });

  it('is 0 for a floating or split keyboard', () => {
    expect(keyboardOverlap({ screenY: 500, height: 250 }, 1194)).toBe(0);
  });

  it('is 0 for a keyboard that has gone below the screen', () => {
    expect(keyboardOverlap({ screenY: 874, height: 0 }, 874)).toBe(0);
  });
});
