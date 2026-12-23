import { type FreshMs, asRecord } from './types';
import { DAY_MS, HOUR_MS, MINUTE_MS } from './constants';

// Freshness times like the default values of the policies in the backend (src/policies.ts), never shorter than needed there. The backend extends them by schedule, the app does not know the schedule here and stays with the short variant. It only decides how often the background asks again, display is immediate. What is not in the table (e.g. /health) is not cached.
// The third field switches stale-while-revalidate off (running matches must be right on opening).
const FRESHNESS_RULES: [RegExp, FreshMs, boolean?][] = [
  [/^\/api\/search\//, DAY_MS],
  [/^\/api\/players\/[^/]+\/rating$/, HOUR_MS],
  [/^\/api\/clubs\/[^/]+\/[^/]+\/teams$/, 12 * HOUR_MS],
  [/^\/api\/clubs\/[^/]+\/[^/]+\/players$/, 6 * HOUR_MS],
  [/^\/api\/clubs\/[^/]+\/[^/]+\/info$/, 12 * HOUR_MS],
  [/^\/api\/clubs\/[^/]+\/[^/]+\/schedule$/, HOUR_MS],
  [/^\/api\/leagues\/[^/]+\/[^/]+\/[^/]+\/table$/, 15 * MINUTE_MS],
  [/^\/api\/leagues\/[^/]+\/[^/]+\/[^/]+\/schedule$/, HOUR_MS],
  [/^\/api\/teams\/[^/]+\/players$/, 6 * HOUR_MS],
  [/^\/api\/teams\/.+\/infos$/, 12 * HOUR_MS],
  // simple-schedule before the shared rule: hardly changes during the day (as in the backend).
  [/^\/api\/teams\/.+\/simple-schedule$/, HOUR_MS],
  [/^\/api\/teams\/.+\/(schedule|balances)$/, 5 * MINUTE_MS],
  [/^\/api\/events(\/[^/]+)?$/, 30 * MINUTE_MS],
  // Andro ranking and section around the own place: cached for 12 hours in the backend, shorter here for pull
  // to refresh.
  [/^\/api\/rankings\/andro$/, HOUR_MS],
  [/^\/api\/rankings\/andro\/placement$/, HOUR_MS],
  // Full match report and slim score share the rule (the same cache entry in the backend).
  [/^\/api\/meetings\/[^/]+\/(live|score)$/, getMeetingFreshMs, false],
];

function getMeetingFreshMs(response: unknown) {
  // /live: { data: { data: Bericht } }, /score: { data: Spielstand }
  const outer = asRecord(asRecord(response)?.data);
  const data = asRecord(outer?.data) ?? outer;

  if (data?.live === true) return MINUTE_MS;

  return data?.is_completed === true ? 7 * DAY_MS : 2 * MINUTE_MS;
}

export function getFreshMs(path: string, response: unknown) {
  // The backend itself only delivered an older state: ask again soon.
  if (asRecord(asRecord(response)?.meta)?.source === 'stale') return 0;

  const rule = FRESHNESS_RULES.find(([pattern]) => pattern.test(path));

  if (!rule) return 0;

  return typeof rule[1] === 'function' ? rule[1](response) : rule[1];
}

export function isCacheable(path: string) {
  return FRESHNESS_RULES.some(([pattern]) => pattern.test(path));
}

export function allowsRevalidate(path: string) {
  return FRESHNESS_RULES.find(([pattern]) => pattern.test(path))?.[2] !== false;
}
