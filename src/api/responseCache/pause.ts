import { KIND_BUDGET_REASON, MEETING_PATH_PREFIX } from './constants';
import type { ErrorLike } from './types';

/**
 * Remembers until when the backend asked for quiet after a 429: one general pause plus pauses that only
 * affect the paths below a prefix.
 */
export function createPauseTracker(now: () => number) {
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

  function reset() {
    pausedUntil = 0;
    scopedPausedUntil.clear();
  }

  return { pausedUntilFor, startPause, reset };
}
