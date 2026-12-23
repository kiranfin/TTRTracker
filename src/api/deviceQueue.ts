import { recordDeviceRequest, recordQuota } from './debugStats';
import { DEFAULT_PAUSE_MS, pauseDevice } from './devicePause';

// Shared queue for all requests the device makes to myTischtennis itself (login data in myttDirect and device
// relay in relay). All share the same IP and thus the same quota. At most MAX_CONCURRENT requests at once,
// starts at least MIN_INTERVAL_MS apart.

const MIN_INTERVAL_MS = 400;
const MAX_CONCURRENT = 2;
// If only this many requests remain in the myTischtennis quota, the device pauses afterwards.
const QUOTA_RESERVE = 20;

let active = 0;
let nextStartAt = 0;
const waiters: (() => void)[] = [];

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function acquire() {
  while (active >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => waiters.push(resolve));
  }

  active += 1;

  const startAt = Math.max(Date.now(), nextStartAt);

  nextStartAt = startAt + MIN_INTERVAL_MS;

  if (startAt > Date.now()) {
    await sleep(startAt - Date.now());
  }
}

function release() {
  active -= 1;
  waiters.shift()?.();
}

/** Runs a request to myTischtennis inside the shared queue. */
export async function runOnDevice<T>(task: () => Promise<T>): Promise<T> {
  await acquire();

  try {
    return await task();
  } finally {
    release();
  }
}

/** Remaining quota from the ratelimit header of myTischtennis, null without a header. */
export function parseQuota(header: string | null) {
  const remaining = header?.match(/\br=(\d+)/)?.[1];
  const resetSeconds = header?.match(/\bt=(\d+)/)?.[1];

  return remaining === undefined ? null : { remaining: Number(remaining), resetMs: Number(resetSeconds ?? 0) * 1000 };
}

/**
 * Reads the quota from the ratelimit header of a myTischtennis response. If almost nothing is left, the
 * device spares the quota until the reset. In development mode there is one log line per request (without
 * query and cookies) so requests per screen can be counted.
 */
export function noteQuota(
    header: string | null,
    request?: { method: string; url: string; status?: number; durationMs?: number },
) {
  const quota = parseQuota(header);

  if (quota && header) recordQuota(header, quota.remaining, quota.resetMs > 0 ? Math.round(quota.resetMs / 1000) : undefined);
  if (request) recordDeviceRequest(request);

  if (__DEV__ && request) {
    let pathname = request.url;

    try {
      pathname = new URL(request.url).pathname;
    } catch {
      // The URL then stays unchanged in the log.
    }

    console.log('[myTT]', request.method, pathname, `r=${quota?.remaining ?? '?'}`);
  }

  if (quota && quota.remaining < QUOTA_RESERVE) {
    pauseDevice(quota.resetMs > 0 ? quota.resetMs : DEFAULT_PAUSE_MS);
  }
}
