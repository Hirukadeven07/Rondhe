// What the walk screen shows, worked out from where the walker is on the
// planned route.

import type { RouteProgress } from '@/lib/route';

import type { Step } from './routing';
import type { Trip } from './trip';

/** Further than this from the line, in metres, counts as off the route. */
export const OFF_ROUTE_METERS = 45;
/** Closer than this to the end, in metres, counts as arrived. */
export const ARRIVED_METERS = 25;
/** A stop counts as reached this many metres before its point on the line. */
const STOP_REACHED_METERS = 20;
/** A maneuver counts as done this many metres before its point on the line. */
const STEP_DONE_METERS = 8;

export type WalkView = {
  /** The next turn, or the arrival at the next stop or the destination. */
  nextStep: Step | null;
  /** What the next step is called on screen: the street, the stop, or the destination. */
  nextStepLabel: string;
  toNextStep: number;
  /** Index into trip.stops of the next stop, or null when only the destination is left. */
  nextStop: number | null;
  toNextStop: number;
  remaining: number;
  offRoute: boolean;
  arrived: boolean;
};

export function walkView(trip: Trip, progress: RouteProgress): WalkView {
  const { route, stops, destination } = trip;
  const along = progress.distanceAlong;
  const remaining = Math.max(0, route.distance - along);

  const nextStep =
    route.steps.find((s) => s.maneuver !== 'depart' && s.along > along + STEP_DONE_METERS) ??
    route.steps[route.steps.length - 1] ??
    null;

  let nextStepLabel = nextStep?.street || 'the path';
  if (nextStep?.maneuver === 'arrive') {
    nextStepLabel = nextStep.leg < stops.length ? stops[nextStep.leg].name : destination.name;
  }

  const stopIndex = route.legEnds.findIndex((end, i) => i < stops.length && end > along + STOP_REACHED_METERS);
  const nextStop = stopIndex === -1 ? null : stopIndex;
  const toNextStop = nextStop === null ? remaining : route.legEnds[nextStop] - along;

  return {
    nextStep,
    nextStepLabel,
    toNextStep: nextStep ? Math.max(0, nextStep.along - along) : remaining,
    nextStop,
    toNextStop: Math.max(0, toNextStop),
    remaining,
    offRoute: progress.distanceFromRoute > OFF_ROUTE_METERS,
    arrived: remaining < ARRIVED_METERS,
  };
}
