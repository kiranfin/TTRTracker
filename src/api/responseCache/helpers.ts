import { ENTRY_KEY_PREFIX, SECOND_MS, MAX_PAUSE_MS } from './constants';
import { type ErrorLike, type Entry, asRecord } from './types';

export function buildKey(baseUrl: string, path: string, params?: Record<string, string | number | undefined>) {
  const query = Object.entries(params ?? {})
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([name, value]) => [name, String(value)] as const)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
      .join('&');

  // With the base URL in the key, switching the API target does not mix data.
  return `${baseUrl.replace(/\/$/, '')}${path}${query ? `?${query}` : ''}`;
}

export function storageKeyFor(key: string) {
  // Short hash, the original key is in the entry and is checked on reading.
  let hash = 5381;

  for (let index = 0; index < key.length; index += 1) {
    hash = ((hash << 5) + hash + key.charCodeAt(index)) | 0;
  }

  return `${ENTRY_KEY_PREFIX}${(hash >>> 0).toString(16)}-${key.length}`;
}

// Transient: backend or myTischtennis throttles or hangs, or the network is missing. Everything else (400,
// 404, login) stays an error, even if an old state exists.
export function isTransientError(error: unknown) {
  const { name, status, code } = (error ?? {}) as ErrorLike;

  if (typeof status === 'number') {
    return status === 429 || status >= 500;
  }

  if (typeof code === 'string') {
    return code === 'RATE_LIMITED' || code.startsWith('UPSTREAM_');
  }

  // An ApiError without status is a configuration error (e.g. missing base URL), not a network error.
  return name !== 'ApiError';
}

export function getRetryAfterMs(error: unknown) {
  const { status, code, retryAfterSeconds } = (error ?? {}) as ErrorLike;

  if ((status === 429 || code === 'RATE_LIMITED') && typeof retryAfterSeconds === 'number' && retryAfterSeconds > 0) {
    return Math.min(retryAfterSeconds * SECOND_MS, MAX_PAUSE_MS);
  }

  return 0;
}

function toTimestamp(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : null;
}

// If the response has the shape { data, meta }, it is marked "stale", with the older state from
// meta.fetchedAt and savedAt. So getStaleSince shows the hint without further changes.
export function toStaleResponse(entry: Entry): unknown {
  const response = asRecord(entry.data);
  const meta = asRecord(response?.meta);

  if (!response || !meta) return entry.data;

  const fetchedAt = toTimestamp(meta.fetchedAt);
  const staleSince = fetchedAt === null ? entry.savedAt : Math.min(fetchedAt, entry.savedAt);

  return {
    ...response,
    meta: { ...meta, source: 'stale', fetchedAt: new Date(staleSince).toISOString() },
  };
}
