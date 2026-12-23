// Shared pause for all requests the device makes to myTischtennis itself (login data in myttDirect and device
// relay in relay). Both share the same IP and thus the same quota. Memory only: after an app restart a single
// request is enough to detect a throttle again.

// Without Retry-After the requests pause this long before the device tries again.
export const DEFAULT_PAUSE_MS = 5 * 60 * 1000;

let pausedUntil = 0;

export function pauseDevice(ms: number) {
  if (ms > 0) {
    pausedUntil = Math.max(pausedUntil, Date.now() + ms);
  }
}

/** End of the pause, 0 without a pause. */
export function getDevicePausedUntil() {
  return pausedUntil;
}

export function isDevicePaused() {
  return Date.now() < pausedUntil;
}

/** Duration from a Retry-After header (seconds or date), otherwise the default pause. */
export function parseRetryAfterMs(header: string | null) {
  if (!header) return DEFAULT_PAUSE_MS;

  const seconds = Number(header);

  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;

  const date = Date.parse(header);

  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : DEFAULT_PAUSE_MS;
}
