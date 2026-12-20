import { describe, expect, it } from '@jest/globals';

import { keyboardOverlap } from '../useKeyboardOverlap';

const keyboard = { screenY: 538, height: 336 };

describe('keyboardOverlap', () => {
  it('is the whole keyboard for a full-screen view', () => {
    expect(keyboardOverlap({ y: 0, height: 874 }, keyboard)).toBe(336);
  });

  it('is the whole keyboard for a sheet that starts lower but reaches the bottom', () => {
    expect(keyboardOverlap({ y: 62, height: 812 }, keyboard)).toBe(336);
  });

  it('is only the covered part of a view that stops above the bottom', () => {
    // An iPad form sheet, centred on the screen.
    expect(keyboardOverlap({ y: 150, height: 500 }, { screenY: 600, height: 400 })).toBe(50);
  });

  it('is 0 when the keyboard is below the view', () => {
    expect(keyboardOverlap({ y: 100, height: 300 }, keyboard)).toBe(0);
  });

  it('takes the whole keyboard before the view is measured', () => {
    expect(keyboardOverlap(null, keyboard)).toBe(336);
    expect(keyboardOverlap({ y: 0, height: 0 }, keyboard)).toBe(336);
  });
});
