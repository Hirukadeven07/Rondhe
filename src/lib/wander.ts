// Picks the interesting stops a walk should take in on its way to the
// destination. Pure and deterministic, with a one-to-one port in the Rust
// core (rust/rondhe-core/src/wander.rs); both are checked against the cases
// in fixtures/wander/.

import { distanceMeters, type Coordinate } from './geo';

/** A place the walk could pass. A higher weight means more worth the detour. */
export type WanderCandidate = Coordinate & { weight: number };

/** Most stops a single walk takes in, at the highest level. */
export const MAX_WANDER_STOPS = 10;

/** The most stops a walk at this level (0 to 1) may take in. */
export const maxWanderStops = (level: number) => Math.min(MAX_WANDER_STOPS, Math.ceil(level * MAX_WANDER_STOPS));

/** Extra walking allowed at level 1 for a short trip, in metres. */
export const MIN_DETOUR_METERS = 1500;

/** Stops closer than this to each other, or to the start or end, are skipped. */
export const MIN_SPACING_METERS = 80;

const isFiniteCoordinate = (c: Coordinate) => Number.isFinite(c.latitude) && Number.isFinite(c.longitude);

/**
 * The stops to visit between `start` and `end`, as indices into
 * `candidates`, in the order they are walked.
 *
 * `level` runs from 0 (go straight there: no stops) to 1 (properly lost).
 * It sets both the extra distance allowed, `level * max(direct, 1500 m)`,
 * and the number of stops, `ceil(level * 10)`. Candidates are taken by
 * weight, highest first, and among equal weights by how little they bend
 * the walk; each goes into the cheapest gap in the walk so far if the
 * extra distance still fits the budget.
 *
 * Distances are straight lines: real streets add a similar share to every
 * option, so the ranking holds even though the totals run short.
 *
 * Throws a RangeError for a non-finite coordinate, a level outside [0, 1],
 * or a weight that is not a positive number.
 */
export function planWander(
  start: Coordinate,
  end: Coordinate,
  candidates: readonly WanderCandidate[],
  level: number,
): number[] {
  if (!isFiniteCoordinate(start) || !isFiniteCoordinate(end)) {
    throw new RangeError('Coordinate must be finite');
  }
  if (!Number.isFinite(level) || level < 0 || level > 1) {
    throw new RangeError(`Level must be between 0 and 1, got ${level}`);
  }
  for (const candidate of candidates) {
    if (!isFiniteCoordinate(candidate)) throw new RangeError('Coordinate must be finite');
    if (!Number.isFinite(candidate.weight) || candidate.weight <= 0) {
      throw new RangeError(`Weight must be a positive number, got ${candidate.weight}`);
    }
  }

  const maxStops = maxWanderStops(level);
  if (maxStops === 0) return [];

  const direct = distanceMeters(start, end);
  const budget = level * Math.max(direct, MIN_DETOUR_METERS);

  // How far each candidate bends the direct walk; outside the budget it can
  // never fit, so it is dropped up front.
  const ranked = candidates
    .map((candidate, index) => ({
      index,
      weight: candidate.weight,
      excess: distanceMeters(start, candidate) + distanceMeters(candidate, end) - direct,
    }))
    .filter(({ excess }) => excess <= budget)
    .sort((a, b) => b.weight - a.weight || a.excess - b.excess || a.index - b.index);

  // The walk so far: start, chosen stops, end. Entries are candidate
  // indices, with -1 for start and -2 for end.
  const path: number[] = [-1, -2];
  const at = (entry: number) => (entry === -1 ? start : entry === -2 ? end : candidates[entry]);
  let used = 0;

  for (const { index } of ranked) {
    if (path.length - 2 >= maxStops) break;
    const candidate = candidates[index];
    if (path.some((entry) => distanceMeters(at(entry), candidate) < MIN_SPACING_METERS)) continue;

    let bestGap = -1;
    let bestExtra = Infinity;
    for (let gap = 0; gap < path.length - 1; gap++) {
      const from = at(path[gap]);
      const to = at(path[gap + 1]);
      const extra = distanceMeters(from, candidate) + distanceMeters(candidate, to) - distanceMeters(from, to);
      if (extra < bestExtra) {
        bestExtra = extra;
        bestGap = gap;
      }
    }
    if (used + bestExtra > budget) continue;

    path.splice(bestGap + 1, 0, index);
    used += bestExtra;
  }

  return path.slice(1, -1);
}
