import { describe, expect, test } from '@jest/globals';

import distanceFixture from '../../../fixtures/geo/distance.json';
import fixture from '../../../fixtures/route/progress.json';
import { distanceMeters, type Coordinate } from '../geo';
import { cumulativeDistances, progressAlong } from '../route';

const num = (value: number | string): number => Number(value);
const point = (c: { latitude: number | string; longitude: number | string }): Coordinate => ({
  latitude: num(c.latitude),
  longitude: num(c.longitude),
});
const lineOf = (line: string | unknown[]): Coordinate[] =>
  typeof line === 'string'
    ? fixture.lines[line as keyof typeof fixture.lines].map(point)
    : (line as Coordinate[]);

describe('distanceMeters', () => {
  test.each(distanceFixture.cases)('$name', ({ from, to, expected }) => {
    expect(Math.abs(distanceMeters(point(from), point(to)) - expected)).toBeLessThan(1e-6);
  });

  test.each(distanceFixture.errors)('$name', ({ from, to }) => {
    expect(() => distanceMeters(point(from), point(to))).toThrow(RangeError);
  });
});

describe('progressAlong', () => {
  test.each(fixture.cases)('$name', ({ line, position, fromSegment, expected }) => {
    const progress = progressAlong(lineOf(line), point(position), fromSegment);
    expect(Math.abs(progress.distanceAlong - expected.distanceAlong)).toBeLessThan(fixture.tolerance);
    expect(Math.abs(progress.distanceFromRoute - expected.distanceFromRoute)).toBeLessThan(fixture.tolerance);
    expect(progress.segment).toBe(expected.segment);
  });

  test.each(fixture.errors)('$name', ({ line, position, fromSegment }) => {
    expect(() => progressAlong(lineOf(line), point(position), fromSegment)).toThrow(RangeError);
  });
});

test('cumulativeDistances runs from zero to the full length', () => {
  const lengths = cumulativeDistances(lineOf('L'));
  expect(lengths[0]).toBe(0);
  expect(lengths[2]).toBeCloseTo(222.39, 1);
});
