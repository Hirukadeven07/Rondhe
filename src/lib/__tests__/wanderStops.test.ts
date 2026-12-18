import { describe, expect, it } from '@jest/globals';

import { DEFAULT_WANDER_LEVEL, WANDER_STOPS, wanderDetail, wanderStopIndex } from '../wanderStops';

describe('wander stops', () => {
  it('runs from a little to get lost, ending at the planner maximum', () => {
    expect(WANDER_STOPS.map((s) => s.word)).toEqual(['a little', 'a bit more', 'a lot', 'get lost']);
    expect(WANDER_STOPS.at(-1)?.level).toBe(1);
  });

  it('starts on a stop', () => {
    expect(WANDER_STOPS[wanderStopIndex(DEFAULT_WANDER_LEVEL)].level).toBe(DEFAULT_WANDER_LEVEL);
  });

  it.each([
    [0, 0],
    [0.25, 0],
    [0.4, 1],
    [0.5, 1],
    [0.7, 2],
    [0.9, 3],
    [1, 3],
    [2, 3],
  ])('snaps level %p to stop %p', (level, index) => {
    expect(wanderStopIndex(level)).toBe(index);
  });

  it('says what a stop allows before a walk is planned', () => {
    expect(wanderDetail(0.25)).toEqual({ text: 'up to 3 stops' });
    expect(wanderDetail(1)).toEqual({ text: 'up to 10 stops' });
  });

  it('says what a planned walk costs', () => {
    expect(wanderDetail(0.5, { minutes: 15, stops: 3 })).toEqual({ highlight: '+15 min', text: '3 stops' });
    expect(wanderDetail(0.5, { minutes: 2, stops: 1 })).toEqual({ highlight: '+2 min', text: '1 stop' });
    expect(wanderDetail(0.5, { minutes: 0, stops: 0 })).toEqual({ text: 'nothing nice nearby' });
  });
});
