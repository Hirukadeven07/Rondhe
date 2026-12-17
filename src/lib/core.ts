// The app's entry point to the core logic. Uses the Rust core through the
// native module when it is linked and its library loaded (iOS and Android
// development and store builds), and the TypeScript twin in ./geo otherwise
// (Expo Go, web, an Android build made without Rust). Both pass the same
// fixtures, so callers can't tell which one ran, except through `backend`.

import RondheCore, { type RondheCoreNativeModule } from '../../modules/rondhe-core';
import { DEFAULT_DELTA, regionAround as regionAroundTs, type Coordinate, type Region } from './geo';

export type Core = {
  backend: 'rust' | 'typescript';
  regionAround(coordinate: Coordinate, delta?: number): Region;
};

const isRustStatusError = (error: unknown): error is Error & { code: string } => {
  if (!(error instanceof Error) || !('code' in error)) return false;
  const { code } = error;
  return typeof code === 'string' && code.startsWith('ERR_RONDHE_STATUS_');
};

export function createCore(native: RondheCoreNativeModule | null): Core {
  if (!native?.isAvailable) {
    return { backend: 'typescript', regionAround: regionAroundTs };
  }

  return {
    backend: 'rust',
    regionAround(coordinate, delta = DEFAULT_DELTA) {
      let values: number[];
      try {
        values = native.regionAround(coordinate.latitude, coordinate.longitude, delta);
      } catch (error) {
        // Same error type as the TypeScript version.
        if (isRustStatusError(error)) throw new RangeError(error.message);
        throw error;
      }
      if (values.length !== 4) {
        throw new TypeError(`RondheCore.regionAround returned ${values.length} values, expected 4`);
      }
      const [latitude, longitude, latitudeDelta, longitudeDelta] = values;
      return { latitude, longitude, latitudeDelta, longitudeDelta };
    },
  };
}

export const core = createCore(RondheCore);
export const regionAround = core.regionAround;
