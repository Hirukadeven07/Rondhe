import type * as ExpoLocation from 'expo-location';

import type { Coordinate } from '@/lib/geo';

/** The parts of expo-location that `locate` uses, so tests can pass a fake. */
export type LocationApi = Pick<
  typeof ExpoLocation,
  'requestForegroundPermissionsAsync' | 'getLastKnownPositionAsync' | 'watchPositionAsync'
>;

export type Located = { status: 'denied' } | { status: 'ready'; coordinate: Coordinate };

const toCoordinate = ({ coords }: ExpoLocation.LocationObject): Coordinate => ({
  latitude: coords.latitude,
  longitude: coords.longitude,
});

/**
 * Asks for location access and finds the device.
 *
 * A fix from the last minute answers at once. Otherwise it listens for
 * updates until the first fix arrives, however long that takes: indoors,
 * just after the phone starts, or on a simulator. A one-shot request
 * (getCurrentPositionAsync) can stall or fail in those cases and never ask
 * again, which left the map on the fallback region for good.
 *
 * Resolves null if `signal` aborts first.
 */
export async function locate(
  api: LocationApi,
  options: ExpoLocation.LocationOptions,
  signal?: AbortSignal,
): Promise<Located | null> {
  try {
    const { status } = await api.requestForegroundPermissionsAsync();
    if (status !== 'granted') return { status: 'denied' };
  } catch {
    return { status: 'denied' };
  }
  if (signal?.aborted) return null;

  try {
    const last = await api.getLastKnownPositionAsync({ maxAge: 60_000 });
    if (last) return { status: 'ready', coordinate: toCoordinate(last) };
  } catch {
    // No cached fix: wait for a live one below.
  }
  if (signal?.aborted) return null;

  return new Promise((resolve) => {
    let subscription: ExpoLocation.LocationSubscription | null = null;
    let settled = false;
    const finish = (result: Located | null) => {
      if (settled) return;
      settled = true;
      subscription?.remove();
      signal?.removeEventListener('abort', onAbort);
      resolve(result);
    };
    const onAbort = () => finish(null);
    signal?.addEventListener('abort', onAbort);

    api
      .watchPositionAsync(options, (location) => finish({ status: 'ready', coordinate: toCoordinate(location) }))
      .then(
        (started) => {
          subscription = started;
          if (settled) started.remove();
        },
        // Location services are off, or access was taken back meanwhile.
        () => finish({ status: 'denied' }),
      );
  });
}
