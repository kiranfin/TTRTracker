import AsyncStorage from '@react-native-async-storage/async-storage';
import { recordCacheEvent } from '../debugStats';
import { type ResponseCacheStorage, type Entry, type ApiUpdateListener, type CachedGetRequest } from './types';
import { REFRESH_RETRY_MS, STALE_MAX_AGE_MS } from './constants';
import { isTransientError, toStaleResponse, getRetryAfterMs, buildKey } from './helpers';
import { isCacheable, getFreshMs, allowsRevalidate } from './freshness';
import { createEntryStore } from './entryStore';
import { createPauseTracker } from './pause';

/** Stale-while-revalidate cache for GET responses. Entries live in the entry store, 429 pauses in the tracker. */
export function createResponseCache(deps: { storage: ResponseCacheStorage; now?: () => number }) {
  const now = deps.now ?? Date.now;

  const store = createEntryStore({ storage: deps.storage, now });
  const pauses = createPauseTracker(now);
  const inFlight = new Map<string, Promise<unknown>>();
  const listeners = new Set<ApiUpdateListener>();
  // After a failed background refresh, do not retry on every access.
  const refreshRetryAt = new Map<string, number>();

  // Loads and stores. Simultaneous calls with the same key share one request.
  function startLoad<T>(key: string, request: CachedGetRequest<T>, fallback: Entry | null): Promise<T> {
    const { path, load } = request;

    const running = inFlight.get(key);

    if (running) {
      // The running request may be a background refresh that was started without a fallback.
      return (running as Promise<T>).catch((error) => {
        if (fallback && isTransientError(error)) return toStaleResponse(fallback) as T;

        throw error;
      });
    }

    const promise = (async () => {
      try {
        const data = await load();

        if (data !== null && data !== undefined) {
          store.save(key, path, data);
        }

        return data;
      } catch (error) {
        if (!isTransientError(error)) throw error;

        const retryAfterMs = getRetryAfterMs(error);

        if (retryAfterMs > 0) {
          pauses.startPause(error, path, retryAfterMs);
        }

        if (!fallback) throw error;

        return toStaleResponse(fallback) as T;
      }
    })();

    inFlight.set(key, promise);

    const clear = () => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
    };

    promise.then(clear, clear);

    return promise;
  }

  function refreshInBackground<T>(key: string, request: CachedGetRequest<T>) {
    if (inFlight.has(key)) return;

    const before = store.getSavedAt(key);

    // Without a fallback: an error throws instead of delivering an old state. The old entry stays anyway.
    startLoad(key, request, null)
        .then(() => {
          // Only report if a new state was actually stored.
          if (store.getSavedAt(key) !== before) {
            refreshRetryAt.delete(key);
            listeners.forEach((listener) => {
              try {
                listener({ path: request.path, params: request.params });
              } catch {
                // A faulty listener does not disturb the others.
              }
            });
          }
        })
        .catch(() => {
          refreshRetryAt.set(key, now() + REFRESH_RETRY_MS);
        });
  }

  async function cachedGet<T>(request: CachedGetRequest<T>): Promise<T> {
    const { baseUrl, path, params, load } = request;

    if (!isCacheable(path)) {
      return load();
    }

    const key = buildKey(baseUrl, path, params);
    let entry: Entry | null = null;

    try {
      await store.loadIndex();
      entry = await store.readEntry(key);
    } catch {
      entry = null;
    }

    const age = entry ? now() - entry.savedAt : Infinity;
    // The entry is only good as a fallback as long as it is not too old.
    const fallback = entry && age <= STALE_MAX_AGE_MS ? entry : null;

    const freshMs = entry ? Math.min(getFreshMs(path, entry.data), request.maxAgeMs ?? Infinity) : 0;
    const isFresh = entry && !store.isInvalidated(key) && age < freshMs;

    // 1. Fresh entry: return immediately.
    if (entry && isFresh) {
      recordCacheEvent('fresh');

      return entry.data as T;
    }

    // The backend just reported a 429: do not ask again until the end of the pause.
    if (fallback && now() < pauses.pausedUntilFor(path)) {
      recordCacheEvent('stale');

      return toStaleResponse(fallback) as T;
    }

    // Expired entry: return immediately and reload in the background (stale-while-revalidate).
    // After "try again" (invalidate) and for running matches it waits instead.
    if (fallback && !store.isInvalidated(key) && allowsRevalidate(path)) {
      if (now() >= (refreshRetryAt.get(key) ?? 0)) {
        refreshInBackground(key, request);
      }

      recordCacheEvent('stale');

      return fallback.data as T;
    }

    // 2. Load and store (attaches to a running request), 3. on a transient error deliver the old state.
    recordCacheEvent('load');

    return startLoad(key, request, fallback);
  }

  /** What is already on the device, no matter how old. Never loads and never throws. */
  async function peek<T>(
      baseUrl: string,
      path: string,
      params?: Record<string, string | number | undefined>,
  ): Promise<T | null> {
    if (!isCacheable(path)) return null;

    try {
      await store.loadIndex();

      const entry = await store.readEntry(buildKey(baseUrl, path, params));

      return entry ? (entry.data as T) : null;
    } catch {
      return null;
    }
  }

  /** Subscribes to background updates. Returns the function to unsubscribe. */
  function subscribe(listener: ApiUpdateListener) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  /**
   * Marks entries as stale so the next access really reloads (e.g. "try again"). `prefix` refers to the path
   * without base URL, e.g. "/api/players". Without a prefix it applies to all. The entries stay as a
   * fallback, and a running pause after a 429 ends.
   */
  async function invalidate(prefix?: string) {
    pauses.reset();

    await store.invalidate(prefix);
  }

  /** Deletes the whole cache, also on the device. */
  async function clear() {
    pauses.reset();

    await store.clear();
  }

  /**
   * Until when the backend asked for quiet (0 without a pause). With a path the pause for only this path
   * counts too.
   */
  function getPausedUntil(path?: string) {
    return pauses.pausedUntilFor(path);
  }

  return { cachedGet, peek, invalidate, clear, flush: store.flush, subscribe, getPausedUntil, stats: store.stats };
}

const defaultCache = createResponseCache({ storage: AsyncStorage });

export function cachedGet<T>(request: CachedGetRequest<T>) {
  return defaultCache.cachedGet(request);
}

/** Reads an entry from the device only (with the same path and parameters as the GET), without loading. */
export function peekCachedGet<T>(
    baseUrl: string,
    path: string,
    params?: Record<string, string | number | undefined>,
) {
  return defaultCache.peek<T>(baseUrl, path, params);
}

/** Reports when an entry was refreshed in the background. Returns the function to unsubscribe. */
export function subscribeApiUpdates(listener: ApiUpdateListener) {
  return defaultCache.subscribe(listener);
}

/** Statistics of the cache (entries, oldest entry), for the debug area. */
export function getApiCacheStats() {
  return defaultCache.stats();
}

/** End of the running pause after a 429 from the backend, 0 without a pause. */
export function getApiPausedUntil(path?: string) {
  return defaultCache.getPausedUntil(path);
}

export function invalidateApiCache(prefix?: string) {
  return defaultCache.invalidate(prefix).catch(() => undefined);
}

export function clearApiCache() {
  return defaultCache.clear().catch(() => undefined);
}
