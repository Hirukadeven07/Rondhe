import { describe, expect, jest, test } from '@jest/globals';
import type * as ExpoLocation from 'expo-location';

import { locate, type LocationApi } from '../locate';

const fix = (latitude: number, longitude: number) =>
  ({ coords: { latitude, longitude }, timestamp: 0 }) as unknown as ExpoLocation.LocationObject;

/** A fake expo-location: `emit` sends an update to the running watch. */
function fakeApi({
  permission = 'granted',
  last = null,
  lastThrows = false,
  permissionThrows = false,
  watchThrows = false,
}: {
  permission?: string;
  last?: ExpoLocation.LocationObject | null;
  lastThrows?: boolean;
  permissionThrows?: boolean;
  watchThrows?: boolean;
} = {}) {
  let callback: ((location: ExpoLocation.LocationObject) => void) | null = null;
  const remove = jest.fn();
  const watch = jest.fn(async (_options: unknown, cb: (location: ExpoLocation.LocationObject) => void) => {
    if (watchThrows) throw new Error('Location services are disabled');
    callback = cb;
    return { remove };
  });
  const api = {
    requestForegroundPermissionsAsync: async () => {
      if (permissionThrows) throw new Error('no permission module');
      return { status: permission };
    },
    getLastKnownPositionAsync: async () => {
      if (lastThrows) throw new Error('no cached location');
      return last;
    },
    watchPositionAsync: watch,
  } as unknown as LocationApi;
  const emit = (location: ExpoLocation.LocationObject) => callback?.(location);
  return { api, watch, remove, emit };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('locate', () => {
  test('reports denied without watching when access is refused', async () => {
    const { api, watch } = fakeApi({ permission: 'denied' });
    await expect(locate(api, {})).resolves.toEqual({ status: 'denied' });
    expect(watch).not.toHaveBeenCalled();
  });

  test('reports denied when asking for access fails', async () => {
    const { api } = fakeApi({ permissionThrows: true });
    await expect(locate(api, {})).resolves.toEqual({ status: 'denied' });
  });

  test('answers from a recent fix without watching', async () => {
    const { api, watch } = fakeApi({ last: fix(6.93, 79.86) });
    await expect(locate(api, {})).resolves.toEqual({ status: 'ready', coordinate: { latitude: 6.93, longitude: 79.86 } });
    expect(watch).not.toHaveBeenCalled();
  });

  test('waits for the first live fix, then stops watching', async () => {
    const { api, remove, emit } = fakeApi();
    let result: unknown = 'pending';
    locate(api, {}).then((r) => (result = r));
    await flush();
    expect(result).toBe('pending');

    emit(fix(6.9275, 79.8615));
    await flush();
    expect(result).toEqual({ status: 'ready', coordinate: { latitude: 6.9275, longitude: 79.8615 } });
    expect(remove).toHaveBeenCalledTimes(1);

    emit(fix(1, 1)); // a late update changes nothing
    await flush();
    expect(result).toEqual({ status: 'ready', coordinate: { latitude: 6.9275, longitude: 79.8615 } });
  });

  test('still watches when reading the cached fix fails', async () => {
    const { api, emit } = fakeApi({ lastThrows: true });
    const pending = locate(api, {});
    await flush();
    emit(fix(6.9, 79.85));
    await expect(pending).resolves.toEqual({ status: 'ready', coordinate: { latitude: 6.9, longitude: 79.85 } });
  });

  test('reports denied when watching cannot start', async () => {
    const { api } = fakeApi({ watchThrows: true });
    await expect(locate(api, {})).resolves.toEqual({ status: 'denied' });
  });

  test('resolves null and stops watching when aborted', async () => {
    const { api, remove } = fakeApi();
    const controller = new AbortController();
    const pending = locate(api, {}, controller.signal);
    await flush();
    controller.abort();
    await expect(pending).resolves.toBeNull();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
