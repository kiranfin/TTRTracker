// Cache for GET responses of the backend, with stale-while-revalidate:
// - fresh entry: return immediately, no request
// - expired entry (up to 7 days): return immediately, reload in the background. When the response arrives, listeners (subscribeApiUpdates) learn about it, e.g. screens that then reread their data
// - nothing in memory: wait for the backend
// If the backend throttles (429, 5xx, no network), the cache returns the last state as "stale".

export const INDEX_KEY = 'tttracker.apiCache.index';

export const ENTRY_KEY_PREFIX = 'tttracker.apiCache.entry.';

export const MAX_ENTRIES = 200;

export const FLUSH_DELAY_MS = 2000;

// An entry that is older is no longer good as a fallback either (like CACHE_STALE_MAX_AGE_MS in the backend).
export const STALE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// Paths whose pause only affects themselves (backend caps live scores, everything else keeps running).
export const MEETING_PATH_PREFIX = '/api/meetings/';

// Reason in the 429 of the backend when only the match report kind is throttled.
export const KIND_BUDGET_REASON = 'kind_budget_exhausted';

// Longer pauses after a 429 make no sense, the myTischtennis quota expires within 30 minutes.
export const MAX_PAUSE_MS = 30 * 60 * 1000;

// Larger responses stay in memory only, AsyncStorage struggles with very large entries.
export const MAX_PERSISTED_CHARS = 500_000;

// After a failed background refresh do not retry for this long.
export const REFRESH_RETRY_MS = 60 * 1000;

export const SECOND_MS = 1000;

export const MINUTE_MS = 60 * SECOND_MS;

export const HOUR_MS = 60 * MINUTE_MS;

export const DAY_MS = 24 * HOUR_MS;
