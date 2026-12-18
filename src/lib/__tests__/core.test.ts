import { describe, expect, test } from '@jest/globals';

import fixture from '../../../fixtures/geo/region-around.json';
import type { RondheCoreNativeModule } from '../../../modules/rondhe-core';
import { createCore } from '../core';
import { regionAround as regionAroundTs, type Coordinate } from '../geo';

const num = (value: number | string): number => Number(value);
const toCoordinate = (c: { latitude: number | string; longitude: number | string }): Coordinate => ({
  latitude: num(c.latitude),
  longitude: num(c.longitude),
});

// Behaves like the Kotlin module: flat number array out, coded error on a
// non-zero Rust status.
class CodedError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
const fakeNative: RondheCoreNativeModule = {
  isAvailable: true,
  regionAround(latitude, longitude, delta) {
    try {
      const r = regionAroundTs({ latitude, longitude }, delta);
      return [r.latitude, r.longitude, r.latitudeDelta, r.longitudeDelta];
    } catch (error) {
      throw new CodedError('ERR_RONDHE_STATUS_1', (error as Error).message);
    }
  },
  planWander: () => [],
};

describe.each([
  ['typescript fallback', null],
  ['native module', fakeNative],
] as const)('regionAround via %s', (_label, native) => {
  const core = createCore(native);

  test('reports which backend it uses', () => {
    expect(core.backend).toBe(native ? 'rust' : 'typescript');
  });

  test.each(fixture.cases)('$name', ({ coordinate, delta, expected }) => {
    const region = core.regionAround(toCoordinate(coordinate), delta ?? undefined);
    expect(region.latitude).toBeCloseTo(expected.latitude, 9);
    expect(region.longitude).toBeCloseTo(expected.longitude, 9);
    expect(region.latitudeDelta).toBeCloseTo(expected.latitudeDelta, 9);
    expect(region.longitudeDelta).toBeCloseTo(expected.longitudeDelta, 9);
  });

  test.each(fixture.errors)('$name', ({ coordinate, delta }) => {
    expect(() => core.regionAround(toCoordinate(coordinate), delta ?? undefined)).toThrow(RangeError);
  });
});

describe('a native module without its Rust library', () => {
  test('falls back to TypeScript', () => {
    const unloaded: RondheCoreNativeModule = {
      isAvailable: false,
      regionAround() {
        throw new Error('must not be called');
      },
      planWander() {
        throw new Error('must not be called');
      },
    };
    const core = createCore(unloaded);
    expect(core.backend).toBe('typescript');
    expect(core.regionAround({ latitude: 0, longitude: 190 }).longitude).toBe(-170);
  });
});

describe('native errors', () => {
  test('passes through errors that are not Rust status codes', () => {
    const broken: RondheCoreNativeModule = {
      isAvailable: true,
      regionAround() {
        throw new Error('JNI exploded');
      },
      planWander: () => [],
    };
    expect(() => createCore(broken).regionAround({ latitude: 0, longitude: 0 })).toThrow('JNI exploded');
  });

  test('rejects a malformed native result', () => {
    const short: RondheCoreNativeModule = { isAvailable: true, regionAround: () => [1, 2], planWander: () => [] };
    expect(() => createCore(short).regionAround({ latitude: 0, longitude: 0 })).toThrow(TypeError);
  });
});
