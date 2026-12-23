import { type LiveMatchLike } from './types';

const MINUTE_MS = 60 * 1000;

const HOUR_MS = 60 * MINUTE_MS;

// From when before the start and for how long after it a meeting counts as possibly running.
// A team match rarely lasts longer than 5 hours, the rest is a buffer for late entries.
export const BEFORE_START_MS = 15 * MINUTE_MS;

// "Follow live" is available from this time before the start (match page, widget, reminder).
export const FOLLOW_BEFORE_START_MS = HOUR_MS;

const AFTER_START_MS = 8 * HOUR_MS;

// If a meeting has no score yet after the start (schedule says "planned", the report is empty), it is only
// checked for a short while. It is then probably postponed or cancelled.
export const NO_SCORE_AFTER_START_MS = 90 * MINUTE_MS;

// Without a time the whole day counts.
const DAY_MS = 24 * HOUR_MS;

/** Start of the meeting in local time (date "2026-10-26", time "20:00"), null without a date. */
export function getMatchStartMs(match: Pick<LiveMatchLike, 'date' | 'time'>): number | null {
  const date = match.date?.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!date) return null;

  const time = match.time?.match(/^(\d{1,2}):(\d{2})/);

  return new Date(
      Number(date[1]),
      Number(date[2]) - 1,
      Number(date[3]),
      time ? Number(time[1]) : 0,
      time ? Number(time[2]) : 0,
  ).getTime();
}

/** End of the period in which it is still polled after the start: long with a score, short without. */
export function getPollWindowEnd(startMs: number, hasStarted: boolean) {
  return startMs + (hasStarted ? AFTER_START_MS : NO_SCORE_AFTER_START_MS);
}

/** Does the meeting already have a score (running according to the schedule or the match report)? */
function hasScore(match: LiveMatchLike) {
  return match.status === 'live';
}

/** Period in which polling is worthwhile: shortly before the start until a few hours after. */
function isInLiveWindow(match: LiveMatchLike, now: number) {
  const start = getMatchStartMs(match);

  if (start === null) return false;

  const end = match.time ? getPollWindowEnd(start, hasScore(match)) : start + DAY_MS;

  return now >= start - BEFORE_START_MS && now <= end;
}

/** Can this meeting be running right now? Then a look at the match report is worthwhile. */
export function isLiveCandidate(match: LiveMatchLike, now: number) {
  if (!match.id) return false;
  if (match.status !== 'live' && match.status !== 'scheduled') return false;

  return isInLiveWindow(match, now);
}

/**
 * Whether anything could be due in this list at all (within the next day until the end of the period after the start). Checked roughly so screens with only past or far away matches never start polling.
 * The list should already contain the live score (applyOverlay) because it extends the window.
 */
export function mayHaveLiveMatches(matches: LiveMatchLike[], now: number) {
  return matches.some((match) => {
    if (!match.id || (match.status !== 'live' && match.status !== 'scheduled')) return false;

    const start = getMatchStartMs(match);

    if (start === null || start - now > DAY_MS) return false;

    return now <= (match.time ? getPollWindowEnd(start, hasScore(match)) : start + DAY_MS);
  });
}

/**
 * Running ones first, then those with the nearest start. Limited because every meeting is a separate request
 * and myTischtennis only allows a quota per half hour.
 */
export function pickLiveCandidates<T extends LiveMatchLike>(matches: T[], now: number, limit: number) {
  const seen = new Set<string>();

  return matches
      .filter((match) => {
        if (!isLiveCandidate(match, now) || seen.has(match.id!)) return false;

        seen.add(match.id!);

        return true;
      })
      .sort((left, right) => {
        const leftLive = left.status === 'live' ? 0 : 1;
        const rightLive = right.status === 'live' ? 0 : 1;

        if (leftLive !== rightLive) return leftLive - rightLive;

        return Math.abs((getMatchStartMs(left) ?? now) - now) - Math.abs((getMatchStartMs(right) ?? now) - now);
      })
      .slice(0, limit);
}
