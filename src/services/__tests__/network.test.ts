import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { fetchJson, ServiceError, wait } from '../endpoints';
import { findInterestingPlaces, overpassFailure } from '../interesting';
import { findCandidates } from '../trip';

jest.mock('../suggestions', () => ({
  loadSuggestions: async () => [],
  suggestionToPlace: () => {
    throw new Error('no suggestions in these tests');
  },
}));

type FetchArgs = [string, RequestInit | undefined];
const realFetch = globalThis.fetch;

/** A fetch that never answers, but rejects as fetch does when its signal aborts. */
const hangingFetch = (_url: string, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    const abort = () => {
      const error = new Error('Aborted');
      error.name = 'AbortError';
      reject(error);
    };
    if (init?.signal?.aborted) abort();
    else init?.signal?.addEventListener('abort', abort);
  });

const answer = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body } as Response);

const mockFetch = (impl: (...args: FetchArgs) => Promise<Response>) => {
  const fn = jest.fn(impl);
  globalThis.fetch = fn as unknown as typeof fetch;
  return fn;
};

afterEach(() => {
  globalThis.fetch = realFetch;
  jest.useRealTimers();
});

describe('fetchJson', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  test('times out even when the caller passes its own signal', async () => {
    mockFetch(hangingFetch);
    const caller = new AbortController();
    const result = fetchJson('nice things', 'https://example.test', { signal: caller.signal }, 1000);
    jest.advanceTimersByTime(1000);
    await expect(result).rejects.toThrow('nice things: timed out');
  });

  test("says cancelled when the caller's signal aborts", async () => {
    mockFetch(hangingFetch);
    const caller = new AbortController();
    const result = fetchJson('directions', 'https://example.test', { signal: caller.signal }, 1000);
    caller.abort();
    await expect(result).rejects.toThrow('directions: cancelled');
  });

  test('is cancelled at once by a signal that has already aborted', async () => {
    const fetchSpy = mockFetch(hangingFetch);
    const caller = new AbortController();
    caller.abort();
    await expect(fetchJson('directions', 'https://example.test', { signal: caller.signal })).rejects.toThrow('cancelled');
    expect(fetchSpy.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });

  test('keeps the HTTP status on the error', async () => {
    mockFetch(() => answer(429, {}));
    const error = await fetchJson('nice things', 'https://example.test').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceError);
    expect((error as ServiceError).status).toBe(429);
  });
});

describe('wait', () => {
  test('rejects when its signal aborts', async () => {
    const controller = new AbortController();
    const waiting = wait(60_000, controller.signal);
    controller.abort();
    await expect(waiting).rejects.toThrow('cancelled');
  });
});

describe('overpassFailure', () => {
  test('is the remark when Overpass ran out of time and found nothing', () => {
    const remark = 'runtime error: Query timed out in "query" at line 3 after 26 seconds.';
    expect(overpassFailure({ remark, elements: [] })).toBe(remark);
  });

  test('is null for partial results, an ordinary empty answer, or no remark', () => {
    expect(overpassFailure({ remark: 'runtime error: out of memory', elements: [{}] })).toBeNull();
    expect(overpassFailure({ elements: [] })).toBeNull();
    expect(overpassFailure(null)).toBeNull();
  });
});

const bounds = { south: 6.9, west: 79.84, north: 6.93, east: 79.87 };
const fountain = { type: 'node', id: 1, lat: 6.91, lon: 79.85, tags: { amenity: 'fountain', name: 'Fountain' } };

describe('findInterestingPlaces', () => {
  test('tries once more when Overpass is busy', async () => {
    const fetchSpy = mockFetch(
      jest
        .fn<(...args: FetchArgs) => Promise<Response>>()
        .mockImplementationOnce(() => answer(429, {}))
        .mockImplementationOnce(() => answer(200, { elements: [fountain] })),
    );
    const places = await findInterestingPlaces(bounds, undefined, 0);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(places.map((p) => p.name)).toEqual(['fountain']);
  });

  test('fails when Overpass says its query timed out', async () => {
    const remark = 'runtime error: Query timed out';
    mockFetch(() => answer(200, { remark, elements: [] }));
    await expect(findInterestingPlaces(bounds, undefined, 0)).rejects.toThrow(remark);
  });

  test('does not try again after a client error', async () => {
    const fetchSpy = mockFetch(() => answer(400, {}));
    await expect(findInterestingPlaces(bounds, undefined, 0)).rejects.toThrow('HTTP 400');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe('findCandidates', () => {
  const start = { latitude: 6.9115, longitude: 79.849 };
  const end = { latitude: 6.927, longitude: 79.845 };

  test('is complete when the map search works', async () => {
    mockFetch(() => answer(200, { elements: [fountain] }));
    const found = await findCandidates(start, end);
    expect(found.complete).toBe(true);
    expect(found.places).toHaveLength(1);
  });

  test('is incomplete, not empty-handed, when the map search fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch(() => answer(400, {}));
    const found = await findCandidates(start, end);
    expect(found).toEqual({ places: [], complete: false });
  });
});
