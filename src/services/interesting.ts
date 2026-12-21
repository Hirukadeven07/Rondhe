// The nice things a walk can pass: OpenStreetMap features found through the
// Overpass API, sorted into a few kinds with a weight for how much they are
// worth a detour.

import { distanceMeters, type Coordinate } from '@/lib/geo';
import { MIN_DETOUR_METERS } from '@/lib/wander';

import { fetchJson, OVERPASS_URL, ServiceError, wait } from './endpoints';

export type PlaceKind = 'history' | 'art' | 'view' | 'park' | 'water' | 'worship' | 'market' | 'curious' | 'yours';

export type InterestingPlace = Coordinate & {
  id: string;
  name: string;
  kind: PlaceKind;
  /** How much it is worth a detour; see planWander. */
  weight: number;
  /** Why it is worth seeing, when someone said. */
  note?: string;
};

type Tags = Record<string, string | undefined>;

const has = (value: string | undefined, ...options: string[]) => value !== undefined && options.includes(value);

/** What kind of place the tags describe and how much it is worth, or null if it is not worth a walk. */
export function classify(tags: Tags): { kind: PlaceKind; weight: number } | null {
  let result: { kind: PlaceKind; weight: number } | null = null;
  if (has(tags.tourism, 'viewpoint') || has(tags.man_made, 'lighthouse') || has(tags.natural, 'peak')) {
    result = { kind: 'view', weight: 3.5 };
  } else if (has(tags.tourism, 'artwork', 'gallery') || has(tags.amenity, 'arts_centre', 'theatre')) {
    result = { kind: 'art', weight: 3 };
  } else if (has(tags.tourism, 'museum')) {
    result = { kind: 'history', weight: 3 };
  } else if (tags.historic && !has(tags.historic, 'no', 'yes', 'milestone', 'boundary_stone')) {
    result = { kind: 'history', weight: has(tags.historic, 'memorial', 'wayside_shrine') ? 1.5 : 3 };
  } else if (has(tags.amenity, 'place_of_worship')) {
    result = { kind: 'worship', weight: 2 };
  } else if (has(tags.leisure, 'park', 'garden', 'nature_reserve') || has(tags.natural, 'tree')) {
    result = { kind: 'park', weight: 2.5 };
  } else if (has(tags.natural, 'water', 'beach') || has(tags.amenity, 'fountain') || has(tags.man_made, 'pier')) {
    result = { kind: 'water', weight: 2.5 };
  } else if (has(tags.amenity, 'marketplace')) {
    result = { kind: 'market', weight: 2 };
  } else if (has(tags.tourism, 'attraction') || has(tags.man_made, 'tower', 'water_tower')) {
    result = { kind: 'curious', weight: 2 };
  }
  if (!result) return null;
  // Places notable enough for an encyclopedia are worth more of a detour.
  if (tags.wikipedia || tags.wikidata) result.weight += 1.5;
  return result;
}

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Tags;
};

/** Turns an Overpass JSON response into places; unnamed ones only if they are art or a view. */
export function parseOverpass(json: unknown): InterestingPlace[] {
  const elements = (json as { elements?: OverpassElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const places: InterestingPlace[] = [];
  for (const element of elements) {
    const tags = element.tags ?? {};
    const latitude = element.lat ?? element.center?.lat;
    const longitude = element.lon ?? element.center?.lon;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    const found = classify(tags);
    if (!found) continue;
    const name = tags['name:en'] ?? tags.name;
    if (!name && found.kind !== 'art' && found.kind !== 'view') continue;
    places.push({
      id: `osm:${element.type}/${element.id}`,
      latitude: latitude as number,
      longitude: longitude as number,
      name: (name ?? (found.kind === 'art' ? 'a piece of art' : 'a view')).toLowerCase(),
      kind: found.kind,
      weight: found.weight,
      note: tags.description,
    });
  }
  return places;
}

export type Bounds = { south: number; west: number; north: number; east: number };

/** The box around start and end, grown by `margin` metres on every side. */
export function boundsAround(a: Coordinate, b: Coordinate, margin: number): Bounds {
  const dLat = margin / 111_195;
  const midLat = ((a.latitude + b.latitude) / 2) * (Math.PI / 180);
  const dLon = margin / (111_195 * Math.max(Math.cos(midLat), 0.01));
  return {
    south: Math.min(a.latitude, b.latitude) - dLat,
    west: Math.min(a.longitude, b.longitude) - dLon,
    north: Math.max(a.latitude, b.latitude) + dLat,
    east: Math.max(a.longitude, b.longitude) + dLon,
  };
}

export const inBounds = (c: Coordinate, b: Bounds) =>
  c.latitude >= b.south && c.latitude <= b.north && c.longitude >= b.west && c.longitude <= b.east;

/**
 * How far to look either side of the direct line: wide enough for the most
 * lost walk (whose detour can reach half its extra distance off the line),
 * capped so long trips do not ask for a whole city.
 */
export function searchMargin(start: Coordinate, end: Coordinate): number {
  const direct = distanceMeters(start, end);
  return Math.min(Math.max(direct, MIN_DETOUR_METERS) / 2 + 200, 3000);
}

function overpassQuery({ south, west, north, east }: Bounds) {
  const bbox = [south, west, north, east].map((v) => v.toFixed(5)).join(',');
  return `[out:json][timeout:25][bbox:${bbox}];
(
  nwr["tourism"~"^(viewpoint|artwork|gallery|museum|attraction)$"];
  nwr["historic"]["historic"!~"^(no|yes|milestone|boundary_stone)$"];
  nwr["amenity"~"^(place_of_worship|fountain|marketplace|arts_centre|theatre)$"]["name"];
  nwr["leisure"~"^(park|garden|nature_reserve)$"]["name"];
  nwr["natural"~"^(water|beach|peak)$"]["name"];
  node["natural"="tree"]["name"];
  nwr["man_made"~"^(lighthouse|pier|tower|water_tower)$"]["name"];
);
out center tags 400;`;
}

/** Statuses Overpass answers with when it is busy: worth one more try. */
const BUSY = [429, 502, 503, 504];

/**
 * Overpass answers 200 even when its own query timed out or ran out of
 * memory, with a remark saying so and the places it found so far, perhaps
 * none. With none, that is a failure, not an empty map.
 */
export function overpassFailure(json: unknown): string | null {
  const { remark, elements } = (json ?? {}) as { remark?: unknown; elements?: unknown };
  if (typeof remark !== 'string' || !/runtime error|timed out|out of memory/i.test(remark)) return null;
  return Array.isArray(elements) && elements.length > 0 ? null : remark;
}

/** Interesting places inside `bounds`. Tries once more after `retryAfterMs` if Overpass is busy. */
export async function findInterestingPlaces(bounds: Bounds, signal?: AbortSignal, retryAfterMs = 2000): Promise<InterestingPlace[]> {
  const ask = async () => {
    const json = await fetchJson(
      'nice things',
      OVERPASS_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(overpassQuery(bounds))}`,
        signal,
      },
      30000,
    );
    const failure = overpassFailure(json);
    if (failure) throw new ServiceError('nice things', failure, 504);
    return parseOverpass(json);
  };
  try {
    return await ask();
  } catch (error) {
    const busy = error instanceof ServiceError && error.status !== undefined && BUSY.includes(error.status);
    if (!busy || signal?.aborted) throw error;
    await wait(retryAfterMs, signal);
    return ask();
  }
}
