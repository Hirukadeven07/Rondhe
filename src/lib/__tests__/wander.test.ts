import { describe, expect, test } from '@jest/globals';

import fixture from '../../../fixtures/wander/plan.json';
import type { RondheCoreNativeModule } from '../../../modules/rondhe-core';
import { createCore } from '../core';
import { regionAround } from '../geo';
import { planWander as planWanderTs, type WanderCandidate } from '../wander';

// JSON has no NaN or Infinity, so the fixture spells them as strings.
const num = (value: number | string): number => Number(value);
const point = (c: { latitude: number | string; longitude: number | string }) => ({
  latitude: num(c.latitude),
  longitude: num(c.longitude),
});
const candidates = (list: { latitude: number | string; longitude: number | string; weight: number }[]) =>
  list.map((c): WanderCandidate => ({ ...point(c), weight: num(c.weight) }));

class CodedError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// Behaves like the Kotlin and Swift modules: flat triples in, indices out,
// coded errors on a non-zero Rust status.
const fakeNative: RondheCoreNativeModule = {
  isAvailable: true,
  regionAround(latitude, longitude, delta) {
    const r = regionAround({ latitude, longitude }, delta);
    return [r.latitude, r.longitude, r.latitudeDelta, r.longitudeDelta];
  },
  planWander(startLatitude, startLongitude, endLatitude, endLongitude, flat, level) {
    const list: WanderCandidate[] = [];
    for (let i = 0; i < flat.length; i += 3) {
      list.push({ latitude: flat[i], longitude: flat[i + 1], weight: flat[i + 2] });
    }
    try {
      return planWanderTs(
        { latitude: startLatitude, longitude: startLongitude },
        { latitude: endLatitude, longitude: endLongitude },
        list,
        level,
      );
    } catch (error) {
      throw new CodedError('ERR_RONDHE_STATUS_4', (error as Error).message);
    }
  },
};

describe.each([
  ['typescript fallback', null],
  ['native module', fakeNative],
] as const)('planWander via %s', (_label, native) => {
  const { planWander } = createCore(native);
  const start = point(fixture.start);
  const end = point(fixture.end);
  const shared = candidates(fixture.candidates);

  test.each(fixture.cases)('$name', ({ level, expected }) => {
    expect(planWander(start, end, shared, level)).toEqual(expected);
  });

  test.each(fixture.extra)('$name', (c) => {
    expect(planWander(point(c.start), point(c.end), candidates(c.candidates), c.level)).toEqual(c.expected);
  });

  test.each(fixture.errors)('$name', (c) => {
    expect(() =>
      planWander(point(c.start), point(c.end), candidates(c.candidates), num(c.level)),
    ).toThrow(RangeError);
  });
});

test('rejects a native result that points outside the candidates', () => {
  const broken: RondheCoreNativeModule = { ...fakeNative, planWander: () => [5] };
  const core = createCore(broken);
  expect(() => core.planWander(point(fixture.start), point(fixture.end), [], 0.5)).toThrow(TypeError);
});
