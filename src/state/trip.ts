// The planned walk, shared between the planning screen and the walk screen.
// Too big for route params, so it lives here.

import { useSyncExternalStore } from 'react';

import type { Trip } from '@/services/trip';

let current: Trip | null = null;
const listeners = new Set<() => void>();

export function setTrip(trip: Trip | null) {
  current = trip;
  listeners.forEach((listener) => listener());
}

export const getTrip = () => current;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useTrip = () => useSyncExternalStore(subscribe, getTrip, getTrip);
