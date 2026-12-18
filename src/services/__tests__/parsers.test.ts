import { describe, expect, test } from '@jest/globals';

import { boundsAround, classify, inBounds, parseOverpass, searchMargin } from '../interesting';
import { parsePhoton } from '../places';
import { parseOsrm } from '../routing';
import { dedupePlaces } from '../trip';

describe('parsePhoton', () => {
  test('labels places in lower case with enough address to tell them apart', () => {
    const places = parsePhoton({
      features: [
        {
          geometry: { coordinates: [79.8608, 6.9157] },
          properties: { name: 'Town Hall', street: 'De Soysa Circus', city: 'Colombo', district: 'Cinnamon Gardens' },
        },
        { geometry: { coordinates: [79.8582, 6.9271] }, properties: { street: 'Galle Road', housenumber: '42', city: 'Colombo' } },
        { geometry: { coordinates: [0, 0] }, properties: {} },
        { properties: { name: 'nowhere' } },
      ],
    });
    expect(places).toEqual([
      {
        latitude: 6.9157,
        longitude: 79.8608,
        name: 'town hall',
        label: 'town hall, colombo, de soysa circus, cinnamon gardens',
      },
      { latitude: 6.9271, longitude: 79.8582, name: '42 galle road', label: '42 galle road, colombo' },
    ]);
  });

  test('drops duplicate labels and survives junk', () => {
    const feature = { geometry: { coordinates: [1, 2] }, properties: { name: 'Pier', city: 'X' } };
    expect(parsePhoton({ features: [feature, feature] })).toHaveLength(1);
    expect(parsePhoton(null)).toEqual([]);
    expect(parsePhoton({ features: 'no' })).toEqual([]);
  });
});

describe('classify', () => {
  test.each([
    [{ tourism: 'viewpoint' }, 'view', 3.5],
    [{ tourism: 'artwork' }, 'art', 3],
    [{ historic: 'ruins' }, 'history', 3],
    [{ historic: 'memorial' }, 'history', 1.5],
    [{ amenity: 'place_of_worship', religion: 'christian' }, 'worship', 2],
    [{ leisure: 'park' }, 'park', 2.5],
    [{ amenity: 'fountain' }, 'water', 2.5],
    [{ amenity: 'marketplace' }, 'market', 2],
    [{ tourism: 'attraction' }, 'curious', 2],
    [{ tourism: 'museum', wikidata: 'Q1' }, 'history', 4.5],
  ])('%j is %s worth %d', (tags, kind, weight) => {
    expect(classify(tags)).toEqual({ kind, weight });
  });

  test.each([[{ amenity: 'bank' }], [{ historic: 'yes' }], [{ shop: 'bakery' }], [{}]])('%j is not worth a walk', (tags) => {
    expect(classify(tags)).toBeNull();
  });
});

describe('parseOverpass', () => {
  test('reads nodes and way centres, and drops unnamed parks', () => {
    const places = parseOverpass({
      elements: [
        { type: 'node', id: 1, lat: 6.91, lon: 79.86, tags: { amenity: 'place_of_worship', name: "St. Andrew's Church" } },
        { type: 'way', id: 2, center: { lat: 6.92, lon: 79.87 }, tags: { leisure: 'park', name: 'Viharamahadevi Park' } },
        { type: 'way', id: 3, center: { lat: 6.93, lon: 79.88 }, tags: { leisure: 'park' } },
        { type: 'node', id: 4, lat: 6.94, lon: 79.89, tags: { tourism: 'artwork' } },
        { type: 'node', id: 5, tags: { tourism: 'viewpoint' } },
      ],
    });
    expect(places.map((p) => [p.id, p.name, p.kind])).toEqual([
      ['osm:node/1', "st. andrew's church", 'worship'],
      ['osm:way/2', 'viharamahadevi park', 'park'],
      ['osm:node/4', 'a piece of art', 'art'],
    ]);
  });
});

describe('search area', () => {
  const a = { latitude: 6.9, longitude: 79.85 };
  const b = { latitude: 6.91, longitude: 79.86 };

  test('covers both ends with the margin around them', () => {
    const bounds = boundsAround(a, b, 1000);
    expect(inBounds(a, bounds) && inBounds(b, bounds)).toBe(true);
    expect(bounds.north - 6.91).toBeCloseTo(1000 / 111_195, 6);
    expect(inBounds({ latitude: 7, longitude: 79.85 }, bounds)).toBe(false);
  });

  test('looks wider for longer trips, up to a cap', () => {
    expect(searchMargin(a, a)).toBe(950);
    expect(searchMargin(a, { latitude: 7.5, longitude: 80.5 })).toBe(3000);
  });
});

describe('parseOsrm', () => {
  const response = {
    code: 'Ok',
    routes: [
      {
        distance: 230,
        geometry: { coordinates: [[0, 0], [0, 0.001], [0.001, 0.001]] },
        legs: [
          {
            distance: 111,
            steps: [
              { distance: 111, name: 'Galle Road', maneuver: { type: 'depart' } },
              { distance: 0, name: 'Galle Road', maneuver: { type: 'arrive' } },
            ],
          },
          {
            distance: 119,
            steps: [
              { distance: 119, name: '', maneuver: { type: 'depart' } },
              { distance: 0, name: '10th Lane', maneuver: { type: 'turn', modifier: 'right' } },
              { distance: 0, name: '', maneuver: { type: 'arrive' } },
            ],
          },
        ],
      },
    ],
  };

  test('builds the line, and puts steps and leg ends on it', () => {
    const route = parseOsrm(response);
    expect(route.line).toEqual([
      { latitude: 0, longitude: 0 },
      { latitude: 0.001, longitude: 0 },
      { latitude: 0.001, longitude: 0.001 },
    ]);
    expect(route.distance).toBeCloseTo(222.39, 1);
    expect(route.steps.map((s) => s.maneuver)).toEqual(['depart', 'arrive', 'depart', 'right', 'arrive']);
    expect(route.steps[3].street).toBe('10th lane');
    // OSRM said 230 m; its 111 m mark scales onto the 222 m line.
    expect(route.legEnds[0]).toBeCloseTo((111 * route.distance) / 230, 6);
    expect(route.legEnds[1]).toBeCloseTo(route.distance, 6);
  });

  test('throws on a failed route', () => {
    expect(() => parseOsrm({ code: 'NoRoute', message: 'Impossible route' })).toThrow('Impossible route');
  });
});

describe('dedupePlaces', () => {
  test('keeps the heavier of two same-named places close together', () => {
    const base = { latitude: 6.9, longitude: 79.85, name: 'clock tower', kind: 'history' as const };
    const kept = dedupePlaces([
      { ...base, id: 'a', weight: 2 },
      { ...base, id: 'b', weight: 4, latitude: 6.9001 },
      { ...base, id: 'c', weight: 1, latitude: 6.91 },
    ]);
    expect(kept.map((p) => p.id)).toEqual(['b', 'c']);
  });
});
