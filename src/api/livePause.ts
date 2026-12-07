import { ApiError } from './client';
import { getDevicePausedUntil, DEFAULT_PAUSE_MS } from './devicePause';
import { getApiPausedUntil } from './responseCache';

// Gemeinsame Bremse für das Live Polling. Ein Live Stand kommt auf zwei Wegen: direkt vom Handy bei myTischtennis
// (myttLive) oder über das Backend. Jeder Weg hat seine eigene Pause. Erst wenn beide pausieren, lohnt kein Abruf.
// Das Backend kann für Stunden gesperrt sein (Verifizierung bei myTischtennis), das Handy fragt dann trotzdem selbst.

/** Ende der Pause des Backends für Spielberichte (geteilt oder die eigene einer Liste), 0 ohne Pause. */
export function getBackendPausedUntil(ownPausedUntil = 0) {
  // Auch die Pause nur für Spielberichte (Backend kappt Live Stände) zählt.
  return Math.max(ownPausedUntil, getApiPausedUntil('/api/meetings/'));
}

/** Ab wann wieder einer der beiden Wege offen ist, 0 wenn schon jetzt. */
export function getLiveResumeAt(ownPausedUntil = 0) {
  const resumeAt = Math.min(getDevicePausedUntil(), getBackendPausedUntil(ownPausedUntil));

  return resumeAt > Date.now() ? resumeAt : 0;
}

/** Bei einem 429 das Ende der eigenen Pause (nach Retry-After, sonst fünf Minuten), sonst null. */
export function getPauseUntilFromError(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.status !== 429) return null;

  const ms = error.retryAfterSeconds && error.retryAfterSeconds > 0 ? error.retryAfterSeconds * 1000 : DEFAULT_PAUSE_MS;

  return Date.now() + ms;
}

/** Pausieren gerade beide Wege (Handy und Backend, mit der übergebenen eigenen Pause des Backends)? */
export function isLivePaused(ownPausedUntil = 0) {
  return getLiveResumeAt(ownPausedUntil) > 0;
}

/** Pausiert nur das Backend? Dann fragt nur noch das Handy. */
export function isBackendPaused(ownPausedUntil = 0) {
  return Date.now() < getBackendPausedUntil(ownPausedUntil);
}
