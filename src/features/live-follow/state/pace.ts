import type { MeetingScore } from '@/src/types/tttracker';
import { BEFORE_START_MS, deviceLivePollDelay, getPollWindowEnd } from '@/src/utils/liveMeetings';
import { isSimId, SIM_ERROR_DELAY_MS, SIM_GIVE_UP_EXTRA_MS, SIM_MIN_DELAY_MS } from '../simulator';
import type { Follow } from '../storage';
import { hasScoreStarted } from './score';

// Pure functions: the notification is built from the score of the backend, and it is decided when the next
// fetch comes and when following ends. No fetches, no React, so the headless task can use them.

const MINUTE_MS = 60 * 1000;

// Far before the start it is enough to check now and then (postponed, cancelled).
const MIN_EARLY_POLL_MS = MINUTE_MS;

const MAX_EARLY_POLL_MS = 5 * MINUTE_MS;

// After errors (network gone, dead zone, myTischtennis hiccups): 30 seconds, 1, then 2 minutes.
const ERROR_BACKOFF_MS = [30 * 1000, MINUTE_MS, 2 * MINUTE_MS];

// After this the loop aborts a fetch (it additionally has a native timeout of 15 seconds).
export const FETCH_TIMEOUT_MS = 20 * 1000;

// The task waits at most this long for the end of a pause, afterwards it checks anyway.
export const MAX_PAUSE_WAIT_MS = 5 * MINUTE_MS;

// A meeting that has only just been followed does not yet count as orphaned when list and service differ.
export const NEW_FOLLOW_GRACE_MS = 10 * 1000;

/** When following ends without the meeting being finished (never started or long ago). */
export function shouldGiveUp(follow: Follow, score: MeetingScore | null, now: number) {
  // The simulation ends by itself: following only gives up long after the expected end.
  if (follow.sim) {
    return now > (follow.startMs ?? follow.startedAt) + follow.sim.total * follow.sim.gameMs + SIM_GIVE_UP_EXTRA_MS;
  }

  const started = score ? hasScoreStarted(score) : false;

  if (follow.startMs === null) {
    // Without a known start the time when following began counts.
    return now > getPollWindowEnd(follow.startedAt, started);
  }

  return now > getPollWindowEnd(follow.startMs, started);
}

/** What sets the pace of the direct fetches: how many meetings are followed and the remaining quota. */
export type FollowPace = { follows: number; quotaRemaining: number | null };

/**
 * When the next fetch makes sense. Rare far before the start, afterwards at the pace of the direct fetches
 * (deviceLivePollDelay), after errors with a growing interval.
 */
export function nextFollowDelay(follow: Follow, score: MeetingScore | null, pace: FollowPace, now: number) {
  const started = score ? hasScoreStarted(score) : false;

  // The simulation asks at the pace of its matches, before the start so that the fetch comes shortly after
  // the start.
  if (follow.sim) {
    const base = Math.max(SIM_MIN_DELAY_MS, follow.sim.gameMs);

    return !started && follow.startMs !== null && follow.startMs > now ? Math.min(base, follow.startMs - now + 500) : base;
  }

  if (!started && follow.startMs !== null && now < follow.startMs - BEFORE_START_MS) {
    return Math.min(MAX_EARLY_POLL_MS, Math.max(MIN_EARLY_POLL_MS, follow.startMs - BEFORE_START_MS - now));
  }

  return deviceLivePollDelay(pace.follows, pace.quotaRemaining);
}

/** Interval after the nth error in a row (1 = first). The simulation tries again after only 10 seconds. */
export function errorBackoffDelay(failures: number, meetingId?: string) {
  if (isSimId(meetingId)) return SIM_ERROR_DELAY_MS;

  return ERROR_BACKOFF_MS[Math.min(Math.max(failures, 1), ERROR_BACKOFF_MS.length) - 1];
}
