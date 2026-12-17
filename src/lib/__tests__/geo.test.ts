import { describe, expect, test } from '@jest/globals';

import fixture from '../../../fixtures/geo/region-around.json';
import { FALLBACK_REGION, regionAround, type Coordinate } from '../geo';

// JSON has no NaN or Infinity, so the fixture spells them as strings.
const num = (value: number | string): number => Number(value);

const toCoordinate = (c: { latitude: number | string; longitude: number | string }): Coordinate => ({
  latitude: num(c.latitude),
  longitude: num(c.longitude),
});

describe('regionAround', () => {
  test.each(fixture.cases)('$name', ({ coordinate, delta, expected }) => {
    const region = regionAround(toCoordinate(coordinate), delta ?? undefined);

    expect(region.latitude).toBeCloseTo(expected.latitude, 9);
    expect(region.longitude).toBeCloseTo(expected.longitude, 9);
    expect(region.latitudeDelta).toBeCloseTo(expected.latitudeDelta, 9);
    expect(region.longitudeDelta).toBeCloseTo(expected.longitudeDelta, 9);
  });

  test.each(fixture.errors)('$name', ({ coordinate, delta }) => {
    expect(() => regionAround(toCoordinate(coordinate), delta ?? undefined)).toThrow(RangeError);
  });
});

describe('FALLBACK_REGION', () => {
  test('is already a normalised region', () => {
    expect(regionAround(FALLBACK_REGION, FALLBACK_REGION.latitudeDelta)).toEqual(FALLBACK_REGION);
  });
});
