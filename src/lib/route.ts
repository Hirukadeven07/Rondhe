// Where the walker is along the route line. Pure, with a one-to-one port in
// the Rust core (rust/rondhe-core/src/route.rs); both are checked against
// the cases in fixtures/route/.

import { distanceMeters, EARTH_RADIUS_METERS, type Coordinate } from './geo';

export type RouteProgress = {
  /** Metres walked along the line, up to the point nearest the walker. */
  distanceAlong: number;
  /** Metres from the walker to that nearest point. */
  distanceFromRoute: number;
  /** Index of the segment (from point `segment` to `segment + 1`) it lies on. */
  segment: number;
};

/** Running length of the line at each of its points, in metres. */
export function cumulativeDistances(line: readonly Coordinate[]): number[] {
  const out = new Array<number>(line.length);
  let total = 0;
  for (let i = 0; i < line.length; i++) {
    if (i > 0) total += distanceMeters(line[i - 1], line[i]);
    out[i] = total;
  }
  return out;
}

/**
 * The point on `line` nearest `position`, searching from segment
 * `fromSegment` onwards so a route that doubles back on itself does not
 * jump the walker back to an earlier pass. Among segments that come within
 * a metre of the nearest, the earliest wins.
 *
 * Distances within a segment use a flat projection around the walker,
 * which is accurate to well under a metre over a city block.
 *
 * Throws a RangeError for an empty line, a non-finite coordinate, or a
 * `fromSegment` outside the line.
 */
export function progressAlong(
  line: readonly Coordinate[],
  position: Coordinate,
  fromSegment = 0,
): RouteProgress {
  if (line.length === 0) throw new RangeError('Line must have at least one point');
  if (!Number.isFinite(position.latitude) || !Number.isFinite(position.longitude)) {
    throw new RangeError('Coordinate must be finite');
  }
  const lastSegment = Math.max(0, line.length - 2);
  if (!Number.isInteger(fromSegment) || fromSegment < 0 || fromSegment > lastSegment) {
    throw new RangeError(`fromSegment must be between 0 and ${lastSegment}, got ${fromSegment}`);
  }
  const lengths = cumulativeDistances(line);

  if (line.length === 1) {
    return { distanceAlong: 0, distanceFromRoute: distanceMeters(line[0], position), segment: 0 };
  }

  // Metres east and north of the walker.
  const metersPerDegree = (EARTH_RADIUS_METERS * Math.PI) / 180;
  const cosLat = Math.cos((position.latitude * Math.PI) / 180);
  const project = (c: Coordinate) => ({
    x: (c.longitude - position.longitude) * metersPerDegree * cosLat,
    y: (c.latitude - position.latitude) * metersPerDegree,
  });

  let best: RouteProgress | null = null;
  for (let segment = fromSegment; segment < line.length - 1; segment++) {
    const a = project(line[segment]);
    const b = project(line[segment + 1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, -(a.x * dx + a.y * dy) / lengthSquared));
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    const distanceFromRoute = Math.sqrt(px * px + py * py);
    if (best === null || distanceFromRoute < best.distanceFromRoute - 1) {
      const segmentLength = lengths[segment + 1] - lengths[segment];
      best = { distanceAlong: lengths[segment] + t * segmentLength, distanceFromRoute, segment };
    }
  }
  return best!;
}
