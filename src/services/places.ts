// Finding a destination: place search as you type, through Photon.

import type { Coordinate } from '@/lib/geo';

import { fetchJson, PHOTON_URL } from './endpoints';

export type Place = Coordinate & {
  /** Short name, e.g. "town hall". */
  name: string;
  /** The name with enough address to tell places apart. */
  label: string;
};

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, string | undefined>;
};

/** Turns a Photon GeoJSON response into places, dropping unusable features. */
export function parsePhoton(json: unknown): Place[] {
  const features = (json as { features?: PhotonFeature[] } | null)?.features;
  if (!Array.isArray(features)) return [];
  const places: Place[] = [];
  const seen = new Set<string>();
  for (const feature of features) {
    const [longitude, latitude] = feature.geometry?.coordinates ?? [];
    const p = feature.properties ?? {};
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    const street = p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street;
    const name = p.name ?? street;
    if (!name) continue;
    const parts = [name, p.city ?? p.district ?? p.county, street !== name ? street : undefined, p.city ? p.district : undefined];
    const label = parts
      .filter((part, i): part is string => !!part && parts.indexOf(part) === i)
      .join(', ')
      .toLowerCase();
    if (seen.has(label)) continue;
    seen.add(label);
    places.push({ latitude: latitude as number, longitude: longitude as number, name: name.toLowerCase(), label });
  }
  return places;
}

/** Places matching `query`, nearest `near` first. */
export async function searchPlaces(query: string, near: Coordinate | null, signal?: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ q: query.trim(), limit: '6', lang: 'en' });
  if (near) {
    params.set('lat', near.latitude.toFixed(5));
    params.set('lon', near.longitude.toFixed(5));
  }
  return parsePhoton(await fetchJson('place search', `${PHOTON_URL}/api/?${params}`, { signal }));
}
