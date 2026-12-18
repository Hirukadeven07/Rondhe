import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import type { Coordinate } from '@/lib/geo';

export type LocationStatus = 'loading' | 'denied' | 'ready';

type Located = { status: 'denied' } | { status: 'ready'; coordinate: Coordinate };

async function locate(): Promise<Located> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return { status: 'denied' };
    // A recent fix is fine for showing the map; fall back to a fresh one.
    const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
    const position = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { status: 'ready', coordinate: { latitude: position.coords.latitude, longitude: position.coords.longitude } };
  } catch {
    return { status: 'denied' };
  }
}

/** Asks for location access once and returns where the device is. */
export function useCurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('loading');
  const [coordinate, setCoordinate] = useState<Coordinate | null>(null);

  const apply = useCallback((result: Located) => {
    setStatus(result.status);
    if (result.status === 'ready') setCoordinate(result.coordinate);
    return result.status === 'ready' ? result.coordinate : null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    locate().then((result) => {
      if (!cancelled) apply(result);
    });
    return () => {
      cancelled = true;
    };
  }, [apply]);

  /** Looks again, e.g. after the user allowed access in Settings. */
  const refresh = useCallback(() => locate().then(apply), [apply]);

  return { status, coordinate, refresh };
}
