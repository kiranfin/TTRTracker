import { ApiError } from './client';
import { getDevicePausedUntil, isDevicePaused, parseRetryAfterMs, pauseDevice } from './devicePause';
import { noteQuota, parseQuota } from './deviceQueue';
import { xhrFetch } from './xhrFetch';

// Live Stand einer Begegnung direkt von myTischtennis, abgerufen vom Gerät selbst.
//
// Laufende Spiele fragt nur das Handy ab: mit seiner eigenen IP und seinem eigenen Kontingent, so wie die Seite von
// myTischtennis im Browser. Der Server würde bei so häufigen Abrufen gesperrt (Verifizierung), und dann bekämen alle
// Nutzer nur noch alte Stände. Der Abruf läuft über xhrFetch, also auch im Hintergrund ohne JS Timer. Pausen und
// Kontingent teilt er sich mit dem Device Relay und den Login Daten (devicePause, noteQuota).

// Fest im Code: nur diese Adresse wird gefragt, nie eine aus Daten oder vom Backend.
const MYTT_ORIGIN = 'https://www.mytischtennis.de';
const REQUEST_TIMEOUT_MS = 15 * 1000;
// Leitet myTischtennis auf die Verifizierung um, bleibt das Gerät so lange ruhig (wie das Device Relay).
const VERIFY_PAUSE_MS = 30 * 60 * 1000;
// Benachrichtigung und offene Spielseite fragen oft fast gleichzeitig: dann gilt ein Abruf für beide.
const SHARE_MS = 8 * 1000;

/** Gleiche Form wie die Antwort von /api/meetings/:id/live des Backends, damit alle Leser sie verstehen. */
export type DeviceLiveResponse = {
  data: unknown;
  meta: { source: 'device'; fetchedAt: string };
  // Restkontingent von myTischtennis für diese IP, null ohne Angabe
  quotaRemaining: number | null;
};

type Shared = { startedAt: number; promise: Promise<DeviceLiveResponse> };

const shared = new Map<string, Shared>();

function pausedError(until: number) {
  return new ApiError(
      'myTischtennis ist gerade rate-limited. Bitte später erneut versuchen.',
      429,
      'MYTT_RATE_LIMITED',
      undefined,
      Math.max(1, Math.ceil((until - Date.now()) / 1000)),
  );
}

function isVerifyUrl(url: string | undefined) {
  if (!url) return false;

  try {
    const { pathname } = new URL(url, MYTT_ORIGIN);

    return pathname === '/verify' || pathname.startsWith('/verify/');
  } catch {
    return false;
  }
}

async function load(meetingId: string): Promise<DeviceLiveResponse> {
  if (isDevicePaused()) throw pausedError(getDevicePausedUntil());

  const url = `${MYTT_ORIGIN}/api/meeting/${encodeURIComponent(meetingId)}/live`;
  const startedAt = Date.now();
  const response = await xhrFetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json', 'Accept-Language': 'de-DE,de;q=0.9' },
    timeoutMs: REQUEST_TIMEOUT_MS,
  });

  const quotaHeader = response.headers.get('ratelimit');

  noteQuota(quotaHeader, { method: 'GET', url, status: response.status, durationMs: Date.now() - startedAt });

  if (response.status === 429) {
    pauseDevice(parseRetryAfterMs(response.headers.get('retry-after')));

    throw pausedError(getDevicePausedUntil());
  }

  if (isVerifyUrl(response.url)) {
    pauseDevice(VERIFY_PAUSE_MS);

    throw pausedError(getDevicePausedUntil());
  }

  if (!response.ok) {
    throw new ApiError(`myTischtennis antwortet mit ${response.status}`, response.status, 'UPSTREAM_ERROR');
  }

  let data: unknown;

  try {
    data = JSON.parse(await response.text());
  } catch {
    throw new ApiError('Unerwartete Antwort von myTischtennis', 502, 'UPSTREAM_BAD_RESPONSE');
  }

  return {
    data,
    meta: { source: 'device', fetchedAt: new Date().toISOString() },
    quotaRemaining: parseQuota(quotaHeader)?.remaining ?? null,
  };
}

/** Wartet auf `promise`, gibt aber bei einem Abbruch sofort auf (der geteilte Abruf läuft für andere weiter). */
function untilAborted<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      const error = new Error('Aborted');

      error.name = 'AbortError';
      reject(error);
    };

    if (signal.aborted) {
      onAbort();
      return;
    }

    signal.addEventListener('abort', onAbort);
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

/** Der volle Spielbericht einer laufenden Begegnung, frisch von myTischtennis. */
export function fetchMeetingLiveFromDevice(meetingId: string, options?: { signal?: AbortSignal }) {
  const now = Date.now();
  const current = shared.get(meetingId);

  if (current && now - current.startedAt < SHARE_MS) return untilAborted(current.promise, options?.signal);

  const promise = load(meetingId);
  const entry = { startedAt: now, promise };

  shared.set(meetingId, entry);
  // Ein Fehler wird nicht geteilt, der nächste Aufruf versucht es neu.
  promise.catch(() => {
    if (shared.get(meetingId) === entry) shared.delete(meetingId);
  });

  return untilAborted(promise, options?.signal);
}
