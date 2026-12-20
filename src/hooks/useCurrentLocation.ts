import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import type { Coordinate } from '@/lib/geo';
import { locate, type Located } from '@/services/locate';

export type LocationStatus = 'loading' | 'denied' | 'ready';

const OPTIONS: Location.LocationOptions = { accuracy: Location.Accuracy.Balanced };

/** Asks for location access once and returns where the device is. */
export function useCurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('loading');
  const [coordinate, setCoordinate] = useState<Coordinate | null>(null);

  const apply = useCallback((result: Located | null) => {
    if (!result) return null;
    setStatus(result.status);
    if (result.status === 'ready') setCoordinate(result.coordinate);
    return result.status === 'ready' ? result.coordinate : null;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    locate(Location, OPTIONS, controller.signal).then((result) => {
      if (!controller.signal.aborted) apply(result);
    });
    return () => controller.abort();
  }, [apply]);

  /** Looks again, e.g. after the user allowed access in Settings. */
  const refresh = useCallback(() => locate(Location, OPTIONS).then(apply), [apply]);

  return { status, coordinate, refresh };
}
