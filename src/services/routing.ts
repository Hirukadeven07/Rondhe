// Walking directions through a list of points, from OSRM's foot profile.

import { cumulativeDistances } from '@/lib/route';
import type { Coordinate } from '@/lib/geo';

import { fetchJson, OSRM_FOOT_URL, ServiceError } from './endpoints';

export type Maneuver =
  | 'depart'
  | 'straight'
  | 'slight right'
  | 'right'
  | 'sharp right'
  | 'uturn'
  | 'slight left'
  | 'left'
  | 'sharp left'
  | 'arrive';

export type Step = {
  maneuver: Maneuver;
  /** The street the step continues on, lower case; empty when unnamed. */
  street: string;
  /** Metres along the route line where the maneuver happens. */
  along: number;
  /** Which leg (between waypoints) it belongs to. */
  leg: number;
};

export type WalkRoute = {
  line: Coordinate[];
  /** Length of `line`, in metres. */
  distance: number;
  steps: Step[];
  /** Metres along the line at the end of each leg, i.e. at each waypoint after the start. */
  legEnds: number[];
};

const MODIFIERS: Record<string, Maneuver> = {
  uturn: 'uturn',
  'sharp right': 'sharp right',
  right: 'right',
  'slight right': 'slight right',
  straight: 'straight',
  'slight left': 'slight left',
  left: 'left',
  'sharp left': 'sharp left',
};

type OsrmStep = { distance: number; name?: string; maneuver: { type: string; modifier?: string } };
type OsrmLeg = { distance: number; steps: OsrmStep[] };
type OsrmResponse = {
  code: string;
  message?: string;
  routes?: { distance: number; geometry: { coordinates: [number, number][] }; legs: OsrmLeg[] }[];
};

/** Turns an OSRM route response (geojson geometry, with steps) into a WalkRoute. */
export function parseOsrm(json: unknown): WalkRoute {
  const response = json as OsrmResponse;
  const route = response?.routes?.[0];
  if (response?.code !== 'Ok' || !route) {
    throw new ServiceError('directions', response?.message ?? response?.code ?? 'no route');
  }
  const line = route.geometry.coordinates.map(([longitude, latitude]) => ({ latitude, longitude }));
  const lengths = cumulativeDistances(line);
  const distance = lengths[lengths.length - 1] ?? 0;
  // OSRM's own distances run slightly differently from the line's; scale
  // them onto the line so steps line up with where the walker is.
  const scale = route.distance > 0 ? distance / route.distance : 1;

  const steps: Step[] = [];
  const legEnds: number[] = [];
  let osrmAlong = 0;
  route.legs.forEach((leg, legIndex) => {
    leg.steps.forEach((step) => {
      const { type, modifier } = step.maneuver;
      const maneuver: Maneuver =
        type === 'depart' ? 'depart' : type === 'arrive' ? 'arrive' : (MODIFIERS[modifier ?? ''] ?? 'straight');
      steps.push({ maneuver, street: (step.name ?? '').toLowerCase(), along: osrmAlong * scale, leg: legIndex });
      osrmAlong += step.distance;
    });
    legEnds.push(Math.min(osrmAlong * scale, distance));
  });
  return { line, distance, steps, legEnds };
}

/** A walking route through `points`, in order. */
export async function fetchWalkingRoute(points: Coordinate[], signal?: AbortSignal): Promise<WalkRoute> {
  const path = points.map((p) => `${p.longitude.toFixed(6)},${p.latitude.toFixed(6)}`).join(';');
  const url = `${OSRM_FOOT_URL}/route/v1/foot/${path}?overview=full&geometries=geojson&steps=true`;
  return parseOsrm(await fetchJson('directions', url, { signal }));
}
