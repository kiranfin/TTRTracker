import { FLUSH_DELAY_MS, INDEX_KEY, MAX_ENTRIES, MAX_PERSISTED_CHARS } from './constants';
import { storageKeyFor } from './helpers';
import type { Entry, IndexItem, ResponseCacheStorage } from './types';

/**
 * The entries of the cache: in memory, with an index and a delayed write to the device. Knows nothing about
 * freshness or requests.
 */
export function createEntryStore(deps: { storage: ResponseCacheStorage; now: () => number }) {
  const { storage, now } = deps;

  const memory = new Map<string, Entry>();
  const index = new Map<string, IndexItem>();
  // Entry marked stale by hand (e.g. "try again"): it is reloaded but stays as a fallback.
  const invalidated = new Set<string>();
  const dirty = new Set<string>();
  const removed = new Set<string>();

  let indexLoaded: Promise<void> | null = null;
  let flushTimer: ReturnType<typeof setTimeout> | null = null;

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

  function scheduleFlush() {
    if (flushTimer) return;

    flushTimer = setTimeout(() => {
      flushTimer = null;
      flush().catch(() => undefined);
    }, FLUSH_DELAY_MS);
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

  /** When the entry in memory was saved, undefined without one. */
  function getSavedAt(key: string) {
    return memory.get(key)?.savedAt;
  }

  /** Marks the entries below the path prefix (all without a prefix) as stale. */
  async function invalidate(prefix?: string) {
    await loadIndex();

    for (const [key, item] of index) {
      if (!prefix || item.path.startsWith(prefix)) {
        invalidated.add(key);
      }
    }
  }

  /** Deletes every entry, also on the device. */
  async function clear() {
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

  return {
    loadIndex,
    readEntry,
    save,
    getSavedAt,
    isInvalidated: (key: string) => invalidated.has(key),
    invalidate,
    clear,
    flush,
    stats,
  };
}
