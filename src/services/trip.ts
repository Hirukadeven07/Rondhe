// Plans a whole walk: finds the nice things near the way, lets the core
// pick which to visit, and asks for walking directions through them.

import { planWander } from '@/lib/core';
import { distanceMeters, type Coordinate } from '@/lib/geo';
import { WALKING_SPEED } from '@/theme';

import { boundsAround, findInterestingPlaces, inBounds, searchMargin, type InterestingPlace } from './interesting';
import type { Place } from './places';
import { fetchWalkingRoute, type WalkRoute } from './routing';
import { loadSuggestions, suggestionToPlace } from './suggestions';

export type Trip = {
  start: Coordinate;
  destination: Place;
  level: number;
  /** The places visited, in walking order. Leg i of the route ends at stop i. */
  stops: InterestingPlace[];
  route: WalkRoute;
  /** Length of the plain walking route, without stops, in metres. */
  directDistance: number;
};

/** Minutes the stops add to the walk, compared with going straight there. */
export const wanderMinutes = (trip: Pick<Trip, 'route' | 'directDistance'>) =>
  Math.max(0, Math.round((trip.route.distance - trip.directDistance) / WALKING_SPEED / 60));

/** Merges places closer than 30 m that share a name, keeping the heavier. */
export function dedupePlaces(places: InterestingPlace[]): InterestingPlace[] {
  const sorted = [...places].sort((a, b) => b.weight - a.weight);
  const kept: InterestingPlace[] = [];
  for (const place of sorted) {
    const twin = kept.some((k) => k.name === place.name && distanceMeters(k, place) < 30);
    if (!twin) kept.push(place);
  }
  return kept;
}

export type Candidates = {
  places: InterestingPlace[];
  /** False when the map search failed, so only your own suggestions are in. */
  complete: boolean;
};

/**
 * Everything worth a detour between start and end, for any level: your own
 * suggestions plus what OpenStreetMap knows. Suggestions still come back if
 * the map search fails, marked incomplete so the caller can say so and try
 * again later.
 */
export async function findCandidates(start: Coordinate, end: Coordinate, signal?: AbortSignal): Promise<Candidates> {
  const bounds = boundsAround(start, end, searchMargin(start, end));
  const [found, yours] = await Promise.all([
    findInterestingPlaces(bounds, signal).catch((error) => {
      if (signal?.aborted) throw error;
      console.warn(error);
      return null;
    }),
    loadSuggestions().then((all) => all.map(suggestionToPlace).filter((p) => inBounds(p, bounds))),
  ]);
  // The planner sorts by weight, so cap the pool to keep it quick.
  return { places: dedupePlaces([...yours, ...(found ?? [])]).slice(0, 300), complete: found !== null };
}

type PlanInput = {
  start: Coordinate;
  destination: Place;
  level: number;
  candidates: InterestingPlace[];
  signal?: AbortSignal;
};

export async function planTrip({ start, destination, level, candidates, signal }: PlanInput): Promise<Trip> {
  const stops = planWander(start, destination, candidates, level).map((i) => candidates[i]);
  const direct = fetchWalkingRoute([start, destination], signal);
  if (stops.length === 0) {
    const route = await direct;
    return { start, destination, level, stops, route, directDistance: route.distance };
  }
  const [plain, wander] = await Promise.allSettled([direct, fetchWalkingRoute([start, ...stops, destination], signal)]);
  if (plain.status === 'rejected') throw plain.reason;
  if (wander.status === 'rejected') {
    if (signal?.aborted) throw wander.reason;
    // Better a plain walk than none.
    console.warn(wander.reason);
    return { start, destination, level, stops: [], route: plain.value, directDistance: plain.value.distance };
  }
  return { start, destination, level, stops, route: wander.value, directDistance: plain.value.distance };
}
