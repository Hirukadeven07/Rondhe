import { requireOptionalNativeModule } from 'expo';

// The native side of the Rust core (rust/rondhe-ffi): Kotlin calls it over
// JNI, Swift through its C ABI. Not linked in Expo Go or on web, so this is
// null there; use src/lib/core.ts, which falls back to TypeScript.
export type RondheCoreNativeModule = {
  /** False when the native build did not include the Rust library. */
  isAvailable: boolean;
  /**
   * [latitude, longitude, latitudeDelta, longitudeDelta]. Throws an error
   * with code `ERR_RONDHE_STATUS_<n>` when Rust returns a non-zero status.
   */
  regionAround(latitude: number, longitude: number, delta: number): number[];
  /**
   * Indices of the chosen candidates, in walking order. `candidates` holds
   * [latitude, longitude, weight] triples. Throws like regionAround.
   */
  planWander(
    startLatitude: number,
    startLongitude: number,
    endLatitude: number,
    endLongitude: number,
    candidates: number[],
    level: number,
  ): number[];
};

export default requireOptionalNativeModule<RondheCoreNativeModule>('RondheCore');
