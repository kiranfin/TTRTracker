import { createResponseCache } from './cache';
import type { ResponseCacheStorage } from './types';

jest.mock('../debugStats', () => ({ recordCacheEvent: jest.fn() }));

const BASE = 'https://api.test';
const TEAMS_PATH = '/api/clubs/1/2/teams';
const HOUR_MS = 60 * 60 * 1000;

function createStorage(initial: Record<string, string> = {}): ResponseCacheStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));

  return {
    data,
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => {
      data.set(key, value);
    },
    removeItem: async (key) => {
      data.delete(key);
    },
    multiRemove: async (keys) => {
      keys.forEach((key) => data.delete(key));
    },
  };
}

function setup() {
  const clock = { time: 1_000_000 };
  const storage = createStorage();
  const cache = createResponseCache({ storage, now: () => clock.time });

  return { clock, storage, cache };
}

function request(load: () => Promise<unknown>, path = TEAMS_PATH) {
  return { baseUrl: BASE, path, load };
}

describe('response cache', () => {
  it('does not cache paths without a freshness rule', async () => {
    const { cache } = setup();
    const load = jest.fn().mockResolvedValue({ data: 1 });

    await cache.cachedGet(request(load, '/health'));
    await cache.cachedGet(request(load, '/health'));

    expect(load).toHaveBeenCalledTimes(2);
  });

  it('serves a fresh entry without a request', async () => {
    const { cache } = setup();
    const load = jest.fn().mockResolvedValue({ data: 'first' });

    await cache.cachedGet(request(load));
    const second = await cache.cachedGet(request(load));

    expect(load).toHaveBeenCalledTimes(1);
    expect(second).toEqual({ data: 'first' });
  });

  it('returns an expired entry at once and reloads in the background', async () => {
    const { cache, clock } = setup();
    const listener = jest.fn();
    cache.subscribe(listener);

    await cache.cachedGet(request(jest.fn().mockResolvedValue({ data: 'old' })));
    clock.time += 13 * HOUR_MS;

    const reload = jest.fn().mockResolvedValue({ data: 'new' });
    const result = await cache.cachedGet(request(reload));
    await new Promise((resolve) => setImmediate(resolve));

    expect(result).toEqual({ data: 'old' });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ path: TEAMS_PATH, params: undefined });
    expect(await cache.peek(BASE, TEAMS_PATH)).toEqual({ data: 'new' });
  });

  it('falls back to the old state with a stale marker when the backend throttles', async () => {
    const { cache, clock } = setup();

    await cache.cachedGet(request(jest.fn().mockResolvedValue({ data: 'old', meta: { source: 'live' } })));
    await cache.invalidate(TEAMS_PATH);
    clock.time += 1000;

    const failing = jest.fn().mockRejectedValue({ name: 'ApiError', status: 429, retryAfterSeconds: 60 });
    const result = (await cache.cachedGet(request(failing))) as { data: string; meta: { source: string } };

    expect(result.data).toBe('old');
    expect(result.meta.source).toBe('stale');
    expect(cache.getPausedUntil(TEAMS_PATH)).toBe(clock.time + 60_000);
  });

  it('rethrows errors that are not transient', async () => {
    const { cache } = setup();

    await cache.cachedGet(request(jest.fn().mockResolvedValue({ data: 'old' })));
    await cache.invalidate();

    const notFound = jest.fn().mockRejectedValue({ name: 'ApiError', status: 404 });

    await expect(cache.cachedGet(request(notFound))).rejects.toMatchObject({ status: 404 });
  });

  it('shares one request between simultaneous calls', async () => {
    const { cache } = setup();
    let resolveLoad: (value: unknown) => void = () => undefined;
    const load = jest.fn(() => new Promise((resolve) => (resolveLoad = resolve)));

    const first = cache.cachedGet(request(load));
    const second = cache.cachedGet(request(load));
    await new Promise((resolve) => setImmediate(resolve));
    resolveLoad({ data: 1 });

    expect(await first).toEqual(await second);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('only pauses match reports when the kind budget is used up', async () => {
    const { cache, clock } = setup();
    const meetingPath = '/api/meetings/42/live';

    await cache.cachedGet(request(jest.fn().mockResolvedValue({ data: { data: { live: true } } }), meetingPath));
    clock.time += 5 * 60 * 1000;

    const throttled = jest
      .fn()
      .mockRejectedValue({ name: 'ApiError', status: 429, retryAfterSeconds: 30, reason: 'kind_budget_exhausted' });
    await cache.cachedGet(request(throttled, meetingPath));

    expect(cache.getPausedUntil(meetingPath)).toBe(clock.time + 30_000);
    expect(cache.getPausedUntil(TEAMS_PATH)).toBe(0);
    expect(cache.getPausedUntil()).toBe(0);
  });

  it('ends a pause on invalidate and counts entries in the stats', async () => {
    const { cache, clock } = setup();

    await cache.cachedGet(request(jest.fn().mockResolvedValue({ data: 1 })));
    await cache.invalidate();
    await cache.cachedGet(request(jest.fn().mockRejectedValue({ name: 'ApiError', status: 429, retryAfterSeconds: 10 })));
    expect(cache.getPausedUntil()).toBe(clock.time + 10_000);

    await cache.invalidate();

    expect(cache.getPausedUntil()).toBe(0);
    expect((await cache.stats()).entries).toBe(1);
  });

  it('persists entries on flush and reads them back in a new cache', async () => {
    const { cache, storage, clock } = setup();

    await cache.cachedGet(request(jest.fn().mockResolvedValue({ data: 'saved' })));
    await cache.flush();

    const second = createResponseCache({ storage, now: () => clock.time });
    const load = jest.fn();

    expect(await second.cachedGet(request(load))).toEqual({ data: 'saved' });
    expect(load).not.toHaveBeenCalled();
  });

  it('clears memory and storage', async () => {
    const { cache, storage } = setup();

    await cache.cachedGet(request(jest.fn().mockResolvedValue({ data: 1 })));
    await cache.flush();
    await cache.clear();

    expect((await cache.stats()).entries).toBe(0);
    expect([...storage.data.keys()].filter((key) => key.includes('.entry.'))).toHaveLength(0);
  });
});
