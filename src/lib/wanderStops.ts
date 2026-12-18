// The stops of the "wander" toggle: how far out of the way a walk may go.

import { maxWanderStops } from './wander';

/** Each stop's word, and the planner level (0 to 1) it stands for. */
export const WANDER_STOPS = [
  { word: 'a little', level: 0.25 },
  { word: 'a bit more', level: 0.5 },
  { word: 'a lot', level: 0.75 },
  { word: 'get lost', level: 1 },
] as const;

export const DEFAULT_WANDER_LEVEL = 0.5;

/** The stop nearest a level. */
export function wanderStopIndex(level: number): number {
  let best = 0;
  WANDER_STOPS.forEach((stop, i) => {
    if (Math.abs(stop.level - level) < Math.abs(WANDER_STOPS[best].level - level)) best = i;
  });
  return best;
}

const stops = (n: number) => (n === 1 ? '1 stop' : `${n} stops`);

/** The line beside the toggle: what the choice costs, once a walk is planned; otherwise what it allows. */
export function wanderDetail(
  level: number,
  planned?: { minutes: number; stops: number },
): { highlight?: string; text: string } {
  if (!planned) return { text: `up to ${stops(maxWanderStops(level))}` };
  if (planned.stops === 0) return { text: 'nothing nice nearby' };
  return { highlight: `+${planned.minutes} min`, text: stops(planned.stops) };
}
