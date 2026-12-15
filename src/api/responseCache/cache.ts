import AsyncStorage from '@react-native-async-storage/async-storage';
import { recordCacheEvent } from '../debugStats';
import { type ResponseCacheStorage, type Entry, type IndexItem, type ApiUpdateListener, type ErrorLike, type CachedGetRequest } from './types';
import { KIND_BUDGET_REASON, MEETING_PATH_PREFIX, INDEX_KEY, FLUSH_DELAY_MS, MAX_PERSISTED_CHARS, MAX_ENTRIES, REFRESH_RETRY_MS, STALE_MAX_AGE_MS } from './constants';
import { storageKeyFor, isTransientError, toStaleResponse, getRetryAfterMs, buildKey } from './helpers';
import { isCacheable, getFreshMs, allowsRevalidate } from './freshness';

export function createResponseCache(deps: { storage: ResponseCacheStorage; now?: () => number }) {
  const { storage } = deps;
  const now = deps.now ?? Date.now;

  const memory = new Map<string, Entry>();
  const index = new Map<string, IndexItem>();
  const inFlight = new Map<string, Promise<unknown>>();
  // Entry marked stale by hand (e.g. "try again"): it is reloaded but stays as a fallback.
  const invalidated = new Set<string>();
  const dirty = new Set<string>();
  const removed = new Set<string>();
  const listeners = new Set<ApiUpdateListener>();
  // After a failed background refresh, do not retry on every access.
  const refreshRetryAt = new Map<string, number>();

  let indexLoaded: Promise<void> | null = null;
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let pausedUntil = 0;
  // Pauses that only affect paths with this prefix.
  const scopedPausedUntil = new Map<string, number>();

  // End of the pause for a path: the general one and that of a matching prefix. Without a path only the
  // general one.
  function pausedUntilFor(path?: string) {
    let until = pausedUntil;

    if (path) {
      for (const [prefix, scopedUntil] of scopedPausedUntil) {
        if (path.startsWith(prefix)) until = Math.max(until, scopedUntil);
      }
    }

    return until;
  }

  function startPause(error: unknown, path: string, ms: number) {
    const { reason } = (error ?? {}) as ErrorLike;

    // Capped live scores only throttle match reports, not the whole cache.
    if (reason === KIND_BUDGET_REASON && path.startsWith(MEETING_PATH_PREFIX)) {
      scopedPausedUntil.set(MEETING_PATH_PREFIX, Math.max(scopedPausedUntil.get(MEETING_PATH_PREFIX) ?? 0, now() + ms));

      return;
    }

    pausedUntil = Math.max(pausedUntil, now() + ms);
  }

  function loadIndex() {
    indexLoaded ??= (async () => {
      try {
        const stored = await storage.getItem(INDEX_KEY);
        const parsed = stored ? (JSON.parse(stored) as Record<string, IndexItem>) : {};

        for (const [key, item] of Object.entries(parsed)) {
          // What is already in memory (newer) stays.
          if (!index.has(key) && typeof item?.savedAt === 'number' && typeof item.path === 'string') {
            index.set(key, item);
          }
        }
      } catch {
        // Without an index the cache starts empty.
      }
    })();

    return indexLoaded;
  }

  async function readEntry(key: string): Promise<Entry | null> {
    const cached = memory.get(key);

    if (cached) return cached;
    if (!index.has(key)) return null;

    try {
      const stored = await storage.getItem(storageKeyFor(key));
      const parsed = stored ? (JSON.parse(stored) as Entry) : null;

      if (parsed?.key === key && typeof parsed.savedAt === 'number') {
        memory.set(key, parsed);

        return parsed;
      }
    } catch {
      // A broken entry counts as missing.
    }

    return null;
  }

  function scheduleFlush() {
    if (flushTimer) return;

    flushTimer = setTimeout(() => {
      flushTimer = null;
      flush().catch(() => undefined);
    }, FLUSH_DELAY_MS);
  }

  async function flush() {
    const toWrite = [...dirty];
    const toRemove = [...removed];

    dirty.clear();
    removed.clear();

    try {
      if (toRemove.length > 0) {
        await storage.multiRemove(toRemove.map(storageKeyFor));
      }

      for (const key of toWrite) {
        const entry = memory.get(key);
        const serialized = entry ? JSON.stringify(entry) : null;

        if (serialized && serialized.length <= MAX_PERSISTED_CHARS) {
          await storage.setItem(storageKeyFor(key), serialized);
        }
      }

      await storage.setItem(INDEX_KEY, JSON.stringify(Object.fromEntries(index)));
    } catch {
      // A storage error never makes a request fail, the entry stays in memory.
    }
  }

  function drop(key: string) {
    memory.delete(key);
    invalidated.delete(key);
    dirty.delete(key);

    if (index.delete(key)) {
      removed.add(key);
    }
  }

  function evict() {
    if (index.size <= MAX_ENTRIES) return;

    const oldestFirst = [...index.entries()].sort(([, left], [, right]) => left.savedAt - right.savedAt);

    for (const [key] of oldestFirst) {
      if (index.size <= MAX_ENTRIES) break;

      drop(key);
    }
  }

  function save(key: string, path: string, data: unknown) {
    const entry: Entry = { key, path, savedAt: now(), data };

    memory.set(key, entry);
    invalidated.delete(key);
    removed.delete(key);
    index.set(key, { path, savedAt: entry.savedAt });
    dirty.add(key);

    evict();
    scheduleFlush();
  }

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
          save(key, path, data);
        }

        return data;
      } catch (error) {
        if (!isTransientError(error)) throw error;

        const retryAfterMs = getRetryAfterMs(error);

        if (retryAfterMs > 0) {
          startPause(error, path, retryAfterMs);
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

    const before = memory.get(key)?.savedAt;

    // Without a fallback: an error throws instead of delivering an old state. The old entry stays anyway.
    startLoad(key, request, null)
        .then(() => {
          // Only report if a new state was actually stored.
          if (memory.get(key)?.savedAt !== before) {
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
      await loadIndex();
      entry = await readEntry(key);
    } catch {
      entry = null;
    }

    const age = entry ? now() - entry.savedAt : Infinity;
    // The entry is only good as a fallback as long as it is not too old.
    const fallback = entry && age <= STALE_MAX_AGE_MS ? entry : null;

    const freshMs = entry ? Math.min(getFreshMs(path, entry.data), request.maxAgeMs ?? Infinity) : 0;
    const isFresh = entry && !invalidated.has(key) && age < freshMs;

    // 1. Fresh entry: return immediately.
    if (entry && isFresh) {
      recordCacheEvent('fresh');

      return entry.data as T;
    }

    // The backend just reported a 429: do not ask again until the end of the pause.
    if (fallback && now() < pausedUntilFor(path)) {
      recordCacheEvent('stale');

      return toStaleResponse(fallback) as T;
    }

    // Expired entry: return immediately and reload in the background (stale-while-revalidate).
    // After "try again" (invalidate) and for running matches it waits instead.
    if (fallback && !invalidated.has(key) && allowsRevalidate(path)) {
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
      await loadIndex();

      const entry = await readEntry(buildKey(baseUrl, path, params));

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
    pausedUntil = 0;
    scopedPausedUntil.clear();

    await loadIndex();

    for (const [key, item] of index) {
      if (!prefix || item.path.startsWith(prefix)) {
        invalidated.add(key);
      }
    }
  }

  /** Deletes the whole cache, also on the device. */
  async function clear() {
    pausedUntil = 0;
    scopedPausedUntil.clear();

    await loadIndex();

    for (const key of [...index.keys()]) {
      drop(key);
    }

    memory.clear();
    invalidated.clear();
    dirty.clear();

    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }

    await flush();
  }

  /** Number of entries and age of the oldest, for the debug area. */
  async function stats() {
    await loadIndex();

    let oldestSavedAt: number | null = null;

    for (const item of index.values()) {
      if (oldestSavedAt === null || item.savedAt < oldestSavedAt) oldestSavedAt = item.savedAt;
    }

    return { entries: index.size, oldestSavedAt };
  }

  /**
   * Until when the backend asked for quiet (0 without a pause). With a path the pause for only this path
   * counts too.
   */
  function getPausedUntil(path?: string) {
    return pausedUntilFor(path);
  }

  return { cachedGet, peek, invalidate, clear, flush, subscribe, getPausedUntil, stats };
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
