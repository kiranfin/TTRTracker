import type { TranslationKey, TranslationParams } from '../i18n';

// `meta` from the backend responses. source "stale" means: myTischtennis did not deliver, the backend returns
// the last known state from the cache.
export type ResponseMeta = {
  source?: string;
  fetchedAt?: string | number;
};

// The backend caches for rankings and estimate expire after one and a half hours at the latest. If a value is
// clearly older, it came from the emergency cache, even if the response itself was freshly computed.
const STALE_AFTER_MS = 2 * 60 * 60 * 1000;

function toTimestamp(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === '') return null;

  const timestamp = typeof value === 'number' ? value : Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : null;
}

/**
 * Time of the oldest state involved if the data should count as outdated, otherwise null.
 * `asOf` are further times from the data itself, e.g. when the club list was fetched.
 */
export function getStaleSince(
    meta: ResponseMeta | null | undefined,
    ...asOf: (string | number | null | undefined)[]
): number | null {
  const timestamps = [meta?.fetchedAt, ...asOf]
      .map(toTimestamp)
      .filter((value): value is number => value !== null);

  if (timestamps.length === 0) return null;

  const oldest = Math.min(...timestamps);

  if (meta?.source === 'stale' || Date.now() - oldest > STALE_AFTER_MS) return oldest;

  return null;
}

/** Oldest of several states, null if none is outdated. */
export function oldestStaleSince(...values: (number | null | undefined)[]): number | null {
  const stale = values.filter((value): value is number => typeof value === 'number');

  return stale.length > 0 ? Math.min(...stale) : null;
}

/**
 * Age of the displayed data. `since` is the time of the state, `stale` means: myTischtennis did not deliver
 * or the state is clearly older than the backend caches allow.
 */
export type Freshness = {
  since: number;
  stale: boolean;
};

/**
 * State of the data for the display "As of: X ago". Unlike getStaleSince it always returns a time as soon as
 * the backend knows one. `asOf` are further times from the data itself.
 */
export function getFreshness(
    meta: ResponseMeta | null | undefined,
    ...asOf: (string | number | null | undefined)[]
): Freshness | null {
  const timestamps = [meta?.fetchedAt, ...asOf]
      .map(toTimestamp)
      .filter((value): value is number => value !== null);

  if (timestamps.length === 0) return null;

  const since = Math.min(...timestamps);

  return { since, stale: getStaleSince(meta, ...asOf) !== null };
}

/** Like getFreshness, for responses whose type does not know `meta` (apiGet<unknown>). */
export function getResponseFreshness(response: unknown, ...asOf: (string | number | null | undefined)[]) {
  const meta = (typeof response === 'object' && response !== null ? (response as { meta?: ResponseMeta }).meta : undefined);

  return getFreshness(meta, ...asOf);
}

/** Oldest of several states. Outdated as soon as one of them is outdated. */
export function oldestFreshness(...values: (Freshness | null | undefined)[]): Freshness | null {
  const known = values.filter((value): value is Freshness => !!value);

  if (known.length === 0) return null;

  return {
    since: Math.min(...known.map((value) => value.since)),
    stale: known.some((value) => value.stale),
  };
}

/** Outdated state from a stored snapshot, e.g. the me snapshot. */
export function freshnessFromSavedAt(savedAt: number): Freshness {
  return { since: savedAt, stale: true };
}

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

type Translate = (key: TranslationKey, params?: TranslationParams) => string;

/** "5 minutes ago", "2 hours ago", "3 days ago". */
export function formatAge(t: Translate, since: number) {
  const ageMs = Math.max(0, Date.now() - since);

  if (ageMs < HOUR_MS) {
    const minutes = Math.max(1, Math.round(ageMs / MINUTE_MS));
    return t(minutes === 1 ? 'common.ageMinute' : 'common.ageMinutes', { count: minutes });
  }

  if (ageMs < DAY_MS) {
    const hours = Math.round(ageMs / HOUR_MS);
    return t(hours === 1 ? 'common.ageHour' : 'common.ageHours', { count: hours });
  }

  const days = Math.round(ageMs / DAY_MS);
  return t(days === 1 ? 'common.ageDay' : 'common.ageDays', { count: days });
}
