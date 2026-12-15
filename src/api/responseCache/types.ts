export type FreshMs = number | ((response: unknown) => number);

export type Entry = {
  key: string;
  path: string;
  savedAt: number;
  data: unknown;
};

export type IndexItem = { path: string; savedAt: number };

export type ResponseCacheStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  multiRemove(keys: string[]): Promise<void>;
};

/** An entry was refreshed in the background. `path` without base URL, `params` the query parameters. */
export type ApiUpdateEvent = {
  path: string;
  params?: Record<string, string | number | undefined>;
};

export type ApiUpdateListener = (event: ApiUpdateEvent) => void;

export type CachedGetRequest<T> = {
  baseUrl: string;
  path: string;
  params?: Record<string, string | number | undefined>;
  load: () => Promise<T>;
  // Maximum age for this call. An older entry is treated like an expired one: shown immediately and reloaded
  // in the background. Not part of the cache key. Never longer than the freshness of the data kind.
  maxAgeMs?: number;
};

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
}

export type ErrorLike = { name?: unknown; status?: unknown; code?: unknown; retryAfterSeconds?: unknown; reason?: unknown };
