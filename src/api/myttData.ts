import { clearLocalMyttCookie, getLocalMyttCookie, saveLocalMyttCookie } from '../storage/myttSession';
import {
  clearSnapshots,
  getSnapshot,
  saveSnapshot,
  toStaleResponse,
  type SnapshotKind,
} from '../storage/myttSnapshots';
import { ApiError } from './client';
import { isDevicePaused, pauseDevice } from './devicePause';

// Same duration as the freshness of the home screen: the same value is not fetched from myTischtennis more
// often.
const CACHE_TTL_MS = 30 * 60 * 1000;

// savedAt: when the value was fetched from myTischtennis. How old it may be is decided by the caller
// (maxAgeMs).
const cache = new Map<string, { value: unknown; savedAt: number }>();

// If the local session expires, it is skipped until the next login. Memory only, since after an app restart a
// single request is enough to detect it again.
let localSessionExpired = false;

export async function saveLocalMyttSession(cookie: string) {
  await saveLocalMyttCookie(cookie);
  localSessionExpired = false;
  cache.clear();
}

export async function clearLocalMyttSession() {
  await clearLocalMyttCookie();
  localSessionExpired = false;
  cache.clear();
  // The stored states belong to the connection and go with it.
  await clearSnapshots();
}

export async function hasLocalMyttSession() {
  const cookie = await getLocalMyttCookie();

  return Boolean(cookie) && !localSessionExpired;
}

function isExpiredError(error: unknown) {
  return error instanceof ApiError && error.code === 'MYTT_AUTH_EXPIRED';
}

function isRateLimitedError(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === 'MYTT_RATE_LIMITED';
}

function getRetryAfterMs(error: ApiError) {
  const value = (error.details as { retryAfterMs?: unknown } | undefined)?.retryAfterMs;

  return typeof value === 'number' ? value : 0;
}

type Snapshotted = { data?: { error?: unknown | null }; meta?: { fetchedAt?: string | number } };

function fetchedAtOf(value: unknown) {
  const fetchedAt = (value as Snapshotted).meta?.fetchedAt;
  const timestamp = typeof fetchedAt === 'number' ? fetchedAt : Date.parse(String(fetchedAt ?? ''));

  return Number.isFinite(timestamp) ? timestamp : Date.now();
}

/**
 * Data that needs a myTischtennis login is only fetched by the device: directly from myTischtennis with the cookie from the device, never through the backend. Without a cookie MYTT_ACCOUNT_REQUIRED is returned (the app then shows the public value and the hint to connect), with an expired cookie MYTT_AUTH_EXPIRED.
 *
 * With `snapshot` every successful request is stored on the device. If myTischtennis throttles or the network is missing, the function returns the last state as "stale" with the real data age.
 */
export async function withMyttSession<T>(params: {
  key: string;
  snapshot?: { kind: SnapshotKind; nuid: string };
  direct: (cookie: string) => Promise<T>;
  // Maximum age of the value in milliseconds (default: CACHE_TTL_MS). 0 means: always fetch anew from
  // myTischtennis. Only with a set value and `snapshot` does the stored state on the device count as fresh
  // enough.
  maxAgeMs?: number;
}): Promise<T> {
  const cookie = await getLocalMyttCookie();

  if (!cookie) {
    throw new ApiError('Keine myTischtennis-Verbindung auf diesem Gerät.', 401, 'MYTT_ACCOUNT_REQUIRED');
  }

  if (localSessionExpired) {
    throw new ApiError('myTischtennis-Session ist abgelaufen.', 401, 'MYTT_AUTH_EXPIRED');
  }

  const maxAge = params.maxAgeMs ?? CACHE_TTL_MS;
  const cached = cache.get(params.key);

  if (cached && Date.now() - cached.savedAt < maxAge) return cached.value as T;

  if (params.maxAgeMs !== undefined && params.snapshot) {
    const stored = await getSnapshot<T>(params.snapshot.kind, params.snapshot.nuid);

    if (stored && typeof stored.checkedAt === 'number' && Date.now() - stored.checkedAt < maxAge) {
      cache.set(params.key, { value: stored.response, savedAt: stored.checkedAt });

      return stored.response;
    }
  }

  async function lastKnown(error: unknown): Promise<T> {
    const snapshot = params.snapshot ? await getSnapshot<T>(params.snapshot.kind, params.snapshot.nuid) : null;

    if (!snapshot) throw error;

    return toStaleResponse(snapshot);
  }

  // The pause applies to all requests of the device to myTischtennis (also the device relay), it is the same
  // IP.
  if (isDevicePaused()) {
    return lastKnown(
        new ApiError('myTischtennis ist gerade rate-limited. Bitte später erneut versuchen.', 429, 'MYTT_RATE_LIMITED'),
    );
  }

  try {
    const value = await params.direct(cookie);

    cache.set(params.key, { value, savedAt: Date.now() });

    if (params.snapshot && !(value as Snapshotted).data?.error) {
      saveSnapshot(params.snapshot.kind, params.snapshot.nuid, value, fetchedAtOf(value)).catch(() => undefined);
    }

    return value;
  } catch (error) {
    if (isExpiredError(error)) {
      localSessionExpired = true;
      cache.clear();

      throw error;
    }

    if (isRateLimitedError(error)) {
      pauseDevice(getRetryAfterMs(error));
    }

    // Rate limit, network error, outage at myTischtennis: better the last known state than an error.
    return lastKnown(error);
  }
}
