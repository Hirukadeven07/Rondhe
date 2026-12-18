// The app's entry point to the core logic. Uses the Rust core through the
// native module when it is linked and its library loaded (iOS and Android
// development and store builds), and the TypeScript twin in ./geo otherwise
// (Expo Go, web, an Android build made without Rust). Both pass the same
// fixtures, so callers can't tell which one ran, except through `backend`.

import RondheCore, { type RondheCoreNativeModule } from '../../modules/rondhe-core';
import { DEFAULT_DELTA, regionAround as regionAroundTs, type Coordinate, type Region } from './geo';
import { planWander as planWanderTs, type WanderCandidate } from './wander';

export type Core = {
  backend: 'rust' | 'typescript';
  regionAround(coordinate: Coordinate, delta?: number): Region;
  planWander(start: Coordinate, end: Coordinate, candidates: readonly WanderCandidate[], level: number): number[];
};

const isRustStatusError = (error: unknown): error is Error & { code: string } => {
  if (!(error instanceof Error) || !('code' in error)) return false;
  const { code } = error;
  return typeof code === 'string' && code.startsWith('ERR_RONDHE_STATUS_');
};

export function createCore(native: RondheCoreNativeModule | null): Core {
  if (!native?.isAvailable) {
    return { backend: 'typescript', regionAround: regionAroundTs, planWander: planWanderTs };
  }

  // Same error type as the TypeScript version.
  const call = <T>(fn: () => T): T => {
    try {
      return fn();
    } catch (error) {
      if (isRustStatusError(error)) throw new RangeError(error.message);
      throw error;
    }
  };

  return {
    backend: 'rust',
    regionAround(coordinate, delta = DEFAULT_DELTA) {
      const values = call(() => native.regionAround(coordinate.latitude, coordinate.longitude, delta));
      if (values.length !== 4) {
        throw new TypeError(`RondheCore.regionAround returned ${values.length} values, expected 4`);
      }
      const [latitude, longitude, latitudeDelta, longitudeDelta] = values;
      return { latitude, longitude, latitudeDelta, longitudeDelta };
    },
    planWander(start, end, candidates, level) {
      const flat = candidates.flatMap((c) => [c.latitude, c.longitude, c.weight]);
      const stops = call(() =>
        native.planWander(start.latitude, start.longitude, end.latitude, end.longitude, flat, level),
      );
      if (!stops.every((i) => Number.isInteger(i) && i >= 0 && i < candidates.length)) {
        throw new TypeError(`RondheCore.planWander returned an index outside the candidates: ${stops}`);
      }
      return stops;
    },
  };
}

export const core = createCore(RondheCore);
export const regionAround = core.regionAround;
export const planWander = core.planWander;
