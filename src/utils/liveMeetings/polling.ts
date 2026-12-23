import type { MeetingScoreMeta } from '@/src/types/tttracker';

// Ask again after this time at the earliest, even if the score expires right away according to the backend.
export const MIN_LIVE_POLL_MS = 15 * 1000;

// Look again at the latest then, even with a score that stays fresh for a long time (e.g. before the start).
export const MAX_LIVE_POLL_MS = 120 * 1000;

// Without usable information from the backend and after an old score ("stale").
export const DEFAULT_LIVE_POLL_MS = 30 * 1000;

// Small buffer after the expiry so the backend then reloads for sure instead of still delivering the old
// score.
const POLL_BUFFER_MS = 3 * 1000;

// A score on the device must be at least this old for a scheduled fetch to really ask the backend.
// The time is already computed after the expiry, the age on the device (from saving) is a different one.
export const LIVE_REFETCH_AGE_MS = 5 * 1000;

// Running meetings that someone follows or has open are asked by the phone itself at myTischtennis
// (myttLive). The quota applies per IP (360 per 30 minutes) and is shared with the rest of the app: one
// meeting every 20 seconds (90 requests), several together at most about 120. If the quota gets tight, only
// every minute.
const DEVICE_LIVE_POLL_MS = 20 * 1000;

const DEVICE_LIVE_POLL_PER_MEETING_MS = 15 * 1000;

const LOW_QUOTA = 120;

const LOW_QUOTA_POLL_MS = 60 * 1000;

/** Interval between two direct fetches of a meeting, with `meetings` meetings polled at the same time. */
export function deviceLivePollDelay(meetings: number, quotaRemaining: number | null) {
  if (quotaRemaining !== null && quotaRemaining < LOW_QUOTA) return LOW_QUOTA_POLL_MS;

  return Math.max(DEVICE_LIVE_POLL_MS, Math.max(1, meetings) * DEVICE_LIVE_POLL_PER_MEETING_MS);
}

function toMs(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;

  const parsed = Date.parse(value);

  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * When the next fetch of a running match makes sense: shortly after the backend may reload the score
 * (fetchedAt + cacheTtlMs + buffer), between 15 and 120 seconds. Before that only the same score would come
 * back. After an old score ("stale", the backend did not reach myTischtennis) and without information: 30
 * seconds.
 */
export function nextLivePollDelay(meta: MeetingScoreMeta | null | undefined, now: number) {
  const fetchedAt = toMs(meta?.fetchedAt);
  const ttl = meta?.cacheTtlMs;

  if (meta?.source === 'stale' || fetchedAt === null || typeof ttl !== 'number' || !Number.isFinite(ttl) || ttl <= 0) {
    return DEFAULT_LIVE_POLL_MS;
  }

  return Math.min(MAX_LIVE_POLL_MS, Math.max(MIN_LIVE_POLL_MS, fetchedAt + ttl + POLL_BUFFER_MS - now));
}
