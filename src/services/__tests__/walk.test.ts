import { describe, expect, test } from '@jest/globals';

import { formatClock, formatDistance, formatDuration } from '@/lib/format';
import { progressAlong } from '@/lib/route';

import { parseOsrm } from '../routing';
import type { Trip } from '../trip';
import { walkView } from '../walk';

// A 222 m L-shaped walk: north to a stop at the corner, then east to the end.
const route = parseOsrm({
  code: 'Ok',
  routes: [
    {
      distance: 222.39,
      geometry: { coordinates: [[0, 0], [0, 0.001], [0.001, 0.001]] },
      legs: [
        {
          distance: 111.195,
          steps: [
            { distance: 111.195, name: 'First Street', maneuver: { type: 'depart' } },
            { distance: 0, name: '', maneuver: { type: 'arrive' } },
          ],
        },
        {
          distance: 111.195,
          steps: [
            { distance: 0, name: '', maneuver: { type: 'depart' } },
            { distance: 111.195, name: 'Second Street', maneuver: { type: 'turn', modifier: 'right' } },
            { distance: 0, name: '', maneuver: { type: 'arrive' } },
          ],
        },
      ],
    },
  ],
});

const trip: Trip = {
  start: { latitude: 0, longitude: 0 },
  destination: { latitude: 0.001, longitude: 0.001, name: 'the end', label: 'the end' },
  level: 0.4,
  stops: [{ id: 's', latitude: 0.001, longitude: 0, name: 'the corner', kind: 'curious', weight: 2 }],
  route,
  directDistance: 160,
};

const at = (latitude: number, longitude: number) => walkView(trip, progressAlong(route.line, { latitude, longitude }));

describe('walkView', () => {
  test('at the start, heads for the stop', () => {
    const view = at(0, 0);
    expect(view.nextStep?.maneuver).toBe('arrive');
    expect(view.nextStepLabel).toBe('the corner');
    expect(view.nextStop).toBe(0);
    expect(view.toNextStop).toBeCloseTo(111.2, 0);
    expect(view.offRoute).toBe(false);
    expect(view.arrived).toBe(false);
  });

  test('past the stop, turns right onto the next street and heads for the end', () => {
    const view = at(0.001, 0.0002);
    expect(view.nextStep?.maneuver).toBe('arrive');
    expect(view.nextStepLabel).toBe('the end');
    expect(view.nextStop).toBeNull();
    expect(view.remaining).toBeCloseTo(89, 0);
  });

  test('knows when the walker strays or arrives', () => {
    expect(at(0.0005, 0.001).offRoute).toBe(true);
    expect(at(0.001, 0.00099).arrived).toBe(true);
  });
});

describe('formatting', () => {
  test.each([
    [3, '10 m'],
    [184, '180 m'],
    [949, '950 m'],
    [1234, '1.2 km'],
    [9900, '9.9 km'],
    [12_600, '13 km'],
  ])('%d m reads %s', (meters, text) => {
    expect(formatDistance(meters)).toBe(text);
  });

  test('durations switch to hours at an hour', () => {
    expect(formatDuration(45 * 60)).toEqual({ value: '45', unit: 'min' });
    expect(formatDuration(132 * 60)).toEqual({ value: '2:12', unit: 'hrs' });
    expect(formatDuration(60 * 60)).toEqual({ value: '1:00', unit: 'hr' });
  });

  test('the arrival clock adds the time left', () => {
    expect(formatClock(new Date(2026, 11, 18, 11, 42), 132 * 60)).toBe('13:54');
  });
});
