// Pure map math, kept free of React Native imports so it is easy to test
// and has a one-to-one port in the Rust core (rust/). Both are checked
// against the same cases in fixtures/geo/.

export type Coordinate = {
  latitude: number;
  longitude: number;
};

// Structurally the same as react-native-maps' Region.
export type Region = Coordinate & {
  latitudeDelta: number;
  longitudeDelta: number;
};

export const DEFAULT_DELTA = 0.02;

// Shown until we know where the user is, or if they decline location access.
export const FALLBACK_REGION: Region = {
  latitude: 37.3349,
  longitude: -122.009,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// Into [-180, 180). In-range values are returned untouched: the modulo
// arithmetic would otherwise add float noise (-122.009 -> -122.00900000000001).
const wrapLongitude = (longitude: number) =>
  longitude >= -180 && longitude < 180
    ? longitude
    : ((((longitude + 180) % 360) + 360) % 360) - 180;

/**
 * A map region centred on `coordinate`, `delta` degrees across.
 *
 * Latitude is clamped to the poles, longitude wrapped into [-180, 180), and
 * the delta capped at the whole globe. Throws a RangeError for non-finite
 * input or a delta that is not positive.
 */
export function regionAround(coordinate: Coordinate, delta: number = DEFAULT_DELTA): Region {
  const { latitude, longitude } = coordinate;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new RangeError(`Coordinate must be finite, got ${latitude}, ${longitude}`);
  }
  if (!Number.isFinite(delta) || delta <= 0) {
    throw new RangeError(`Delta must be a positive number, got ${delta}`);
  }

  return {
    latitude: clamp(latitude, -90, 90),
    longitude: wrapLongitude(longitude),
    latitudeDelta: Math.min(delta, 180),
    longitudeDelta: Math.min(delta, 360),
  };
}

/** Mean Earth radius in metres (IUGG). */
export const EARTH_RADIUS_METERS = 6_371_008.8;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * Great-circle distance between two coordinates, in metres (haversine).
 * Throws a RangeError for a non-finite coordinate.
 */
export function distanceMeters(a: Coordinate, b: Coordinate): number {
  if (
    !Number.isFinite(a.latitude) ||
    !Number.isFinite(a.longitude) ||
    !Number.isFinite(b.latitude) ||
    !Number.isFinite(b.longitude)
  ) {
    throw new RangeError('Coordinate must be finite');
  }
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}
