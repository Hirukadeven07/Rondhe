// Free, keyless OpenStreetMap services. Each has a fair-use policy meant for
// light use: before a public release, move to a paid plan or a self-hosted
// instance and change the URLs here.
//
// - Photon (komoot): place search as you type. https://photon.komoot.io
// - Overpass API: the interesting places along the way. https://overpass-api.de
// - OSRM on routing.openstreetmap.de (FOSSGIS): walking directions.

export const PHOTON_URL = 'https://photon.komoot.io';
export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
export const OSRM_FOOT_URL = 'https://routing.openstreetmap.de/routed-foot';

/** Identifies the app to the services above, as their policies ask. */
export const USER_AGENT = 'Rondhe/1.0 (walking app)';

export class ServiceError extends Error {
  constructor(
    readonly service: string,
    message: string,
  ) {
    super(`${service}: ${message}`);
  }
}

export async function fetchJson(service: string, url: string, init: RequestInit = {}, timeoutMs = 20000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: init.signal ?? controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT, ...init.headers },
    });
    if (!response.ok) throw new ServiceError(service, `HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ServiceError(service, init.signal?.aborted ? 'cancelled' : 'timed out');
    }
    throw new ServiceError(service, error instanceof Error ? error.message : String(error));
  } finally {
    clearTimeout(timer);
  }
}
