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
    /** The HTTP status, when the service answered with an error. */
    readonly status?: number,
  ) {
    super(`${service}: ${message}`);
  }
}

/**
 * Fetches JSON, giving up after `timeoutMs` or when `init.signal` aborts,
 * whichever comes first: the timeout holds even when the caller passes its
 * own signal to cancel with.
 */
export async function fetchJson(service: string, url: string, init: RequestInit = {}, timeoutMs = 20000): Promise<unknown> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const outer = init.signal;
  const cancel = () => controller.abort();
  if (outer?.aborted) controller.abort();
  else outer?.addEventListener('abort', cancel);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT, ...init.headers },
    });
    if (!response.ok) throw new ServiceError(service, `HTTP ${response.status}`, response.status);
    return await response.json();
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    if (controller.signal.aborted) throw new ServiceError(service, timedOut ? 'timed out' : 'cancelled');
    throw new ServiceError(service, error instanceof Error ? error.message : String(error));
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', cancel);
  }
}

/** Resolves after `ms`, or rejects at once if `signal` aborts first. */
export function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ServiceError('wait', 'cancelled'));
    const done = () => {
      signal?.removeEventListener('abort', stop);
      resolve();
    };
    const timer = setTimeout(done, ms);
    function stop() {
      clearTimeout(timer);
      reject(new ServiceError('wait', 'cancelled'));
    }
    signal?.addEventListener('abort', stop, { once: true });
  });
}
