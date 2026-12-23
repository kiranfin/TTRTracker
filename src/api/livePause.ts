import { ApiError } from './client';
import { getDevicePausedUntil, DEFAULT_PAUSE_MS } from './devicePause';
import { getApiPausedUntil } from './responseCache';

// Shared brake for live polling. A live score comes by two paths: directly from the phone at myTischtennis
// (myttLive) or through the backend. Each path has its own pause. Only when both pause, a request is
// pointless. The backend can be blocked for hours (verification at myTischtennis), the phone then still asks
// itself.

/** End of the backend pause for match reports (shared or the own one of a list), 0 without a pause. */
export function getBackendPausedUntil(ownPausedUntil = 0) {
  // The pause for match reports only (backend caps live scores) counts too.
  return Math.max(ownPausedUntil, getApiPausedUntil('/api/meetings/'));
}

/** From when one of the two paths is open again, 0 if already now. */
export function getLiveResumeAt(ownPausedUntil = 0) {
  const resumeAt = Math.min(getDevicePausedUntil(), getBackendPausedUntil(ownPausedUntil));

  return resumeAt > Date.now() ? resumeAt : 0;
}

/** On a 429 the end of the own pause (after Retry-After, otherwise five minutes), otherwise null. */
export function getPauseUntilFromError(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.status !== 429) return null;

  const ms = error.retryAfterSeconds && error.retryAfterSeconds > 0 ? error.retryAfterSeconds * 1000 : DEFAULT_PAUSE_MS;

  return Date.now() + ms;
}

/** Do both paths currently pause (phone and backend, with the given own backend pause)? */
export function isLivePaused(ownPausedUntil = 0) {
  return getLiveResumeAt(ownPausedUntil) > 0;
}

/** Does only the backend pause? Then only the phone asks. */
export function isBackendPaused(ownPausedUntil = 0) {
  return Date.now() < getBackendPausedUntil(ownPausedUntil);
}
