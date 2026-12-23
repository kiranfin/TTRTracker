import { isDevicePaused, parseRetryAfterMs, pauseDevice } from '../devicePause';
import { noteQuota, runOnDevice } from '../deviceQueue';
import { type RelayRequest, type RelayResponse, type RelayTransport } from './types';
import { isRelayEnabled, splitRelay, relayRequestsFromError, asRecord } from './parse';

// Device relay: if the backend lacks data from myTischtennis, it describes the needed requests to the app.
// The app fetches them from its own IP (own quota) and uploads the raw responses. The backend alone still
// builds the URLs, parses and checks the data. The app only executes requests to myTischtennis, never sends
// cookies or tokens and uploads nothing on 429 or /verify. The captcha is never circumvented.

// Fixed in code, not taken from the backend: a manipulated backend cannot redirect the app.
const MYTT_ORIGIN = 'https://www.mytischtennis.de';

const MAX_ROUNDS = 4;

const MAX_REQUESTS_PER_ROUND = 4;

const MAX_REDIRECTS = 3;

const REQUEST_TIMEOUT_MS = 10_000;

const VERIFY_PAUSE_MS = 30 * 60 * 1000;

const RELAY_HEADERS = { 'x-tt-relay': '1' };

function isAllowed(request: RelayRequest) {
  try {
    return (
        (request.method === 'GET' || request.method === 'POST') &&
        typeof request.id === 'string' &&
        new URL(request.url).origin === MYTT_ORIGIN
    );
  } catch {
    return false;
  }
}

function safeHeaders(headers: Record<string, string> | undefined) {
  const result: Record<string, string> = {};

  for (const [name, value] of Object.entries(headers ?? {})) {
    const lower = name.toLowerCase();

    if (typeof value === 'string' && !['cookie', 'authorization', 'host', 'content-length'].includes(lower)) {
      result[name] = value;
    }
  }

  return result;
}

function isVerifyPath(url: string) {
  try {
    const { pathname } = new URL(url, MYTT_ORIGIN);

    return pathname === '/verify' || pathname.startsWith('/verify/');
  } catch {
    return false;
  }
}

type Fetched = { status: number; headers: Headers; url: string; body: string };

// A single request inside the shared queue of the device. The timeout only starts running at the start.
function send(url: string, method: 'GET' | 'POST', headers: Record<string, string>, body?: string) {
  return runOnDevice(async (): Promise<Fetched> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const startedAt = Date.now();

    try {
      const response = await fetch(url, {
        method,
        // credentials: 'omit' so on iOS the cookie store of the platform does not add headers.
        credentials: 'omit',
        headers,
        body: method === 'POST' ? body : undefined,
        signal: controller.signal,
      });

      // The response is still good, afterwards the device spares requests until the reset when the quota is
      // tight.
      noteQuota(response.headers.get('ratelimit'), { method, url, status: response.status, durationMs: Date.now() - startedAt });

      return {
        status: response.status,
        headers: response.headers,
        url: response.url || url,
        body: await response.text(),
      };
    } finally {
      clearTimeout(timer);
    }
  });
}

// myTischtennis answers a redirect on a ?_data= request with 204 and x-remix-redirect. The device follows it itself (like the backend: at most MAX_REDIRECTS, same origin only, then GET without body).
// null: no redirect. '': an unusable target.
function remixTarget(fetched: Fetched): string | null {
  const location = fetched.headers.get('x-remix-redirect');

  if (location === null) return null;

  try {
    return new URL(location, fetched.url).toString();
  } catch {
    return '';
  }
}

// If two backend calls run into the same miss at the same time (e.g. home and player page fetch the same
// rating), the device fetches it only once. A good response stays around briefly in case the second round
// starts a bit later. The backend keeps responses in its inbox for 2 minutes anyway, so the value is not too
// old.
const SHARED_RESULT_MS = 10_000;

const shared = new Map<string, Promise<RelayResponse | null>>();

function sharedKey(request: RelayRequest) {
  return `${request.method} ${request.url}\n${request.body ?? ''}`;
}

function fetchShared(request: RelayRequest): Promise<RelayResponse | null> {
  const key = sharedKey(request);
  const pending = shared.get(key);

  // The id belongs to the respective caller, the rest of the response is the same.
  if (pending) return pending.then((result) => (result ? { ...result, id: request.id } : null));

  const promise = fetchOne(request);

  shared.set(key, promise);
  promise.then((result) => {
    if (!result) {
      shared.delete(key);
      return;
    }

    setTimeout(() => {
      if (shared.get(key) === promise) shared.delete(key);
    }, SHARED_RESULT_MS);
  });

  return promise;
}

// null: the device is throttled itself or the request went wrong. Then nothing is uploaded.
async function fetchOne(request: RelayRequest): Promise<RelayResponse | null> {
  const headers = safeHeaders(request.headers);

  try {
    let fetched = await send(request.url, request.method, headers, request.body);

    for (let hops = 0; ; hops += 1) {
      const redirect = remixTarget(fetched);

      if (fetched.status === 429) {
        pauseDevice(parseRetryAfterMs(fetched.headers.get('retry-after')));

        return null;
      }

      if (isVerifyPath(fetched.url) || (redirect !== null && isVerifyPath(redirect))) {
        pauseDevice(VERIFY_PAUSE_MS);

        return null;
      }

      if (redirect === null) {
        // The last response is uploaded under the original request.id.
        return {
          id: request.id,
          status: fetched.status,
          contentType: fetched.headers.get('content-type') ?? '',
          body: fetched.body,
          finalUrl: fetched.url,
          ...(fetched.headers.has('x-remix-error') ? { remixError: true } : {}),
        };
      }

      // Too many hops or a target outside myTischtennis: the server fetches it itself.
      if (hops >= MAX_REDIRECTS || !redirect || new URL(redirect).origin !== MYTT_ORIGIN) {
        return null;
      }

      fetched = await send(redirect, 'GET', headers);
    }
  } catch {
    return null;
  }
}

// One round: fetch all requests. null on any problem, then the fallback applies.
async function runRound(requests: RelayRequest[]): Promise<RelayResponse[] | null> {
  if (requests.length > MAX_REQUESTS_PER_ROUND || !requests.every(isAllowed)) {
    return null;
  }

  const results = await Promise.all(requests.map(fetchShared));
  const responses = results.filter((result): result is RelayResponse => result !== null);

  return responses.length === requests.length ? responses : null;
}

/**
 * GET through the device relay. The backend either returns the data right away or the requests the device should fetch from myTischtennis. Then the responses are uploaded and the GET is repeated (at most MAX_ROUNDS rounds, because some data needs several fetches in sequence).
 *
 * Fallback on any problem (device throttled, network error, upload rejected): an old state the backend already delivered, otherwise the normal GET without header, where the server fetches itself.
 */
export async function relayGet<T>(transport: RelayTransport<T>): Promise<T> {
  if (!isRelayEnabled() || isDevicePaused()) {
    return transport.get();
  }

  let stale: T | undefined;
  let hasStale = false;
  let requests: RelayRequest[];

  try {
    const first = splitRelay(await transport.get(RELAY_HEADERS));

    if (!first.requests) return first.clean;

    stale = first.clean;
    hasStale = true;
    requests = first.requests;
  } catch (error) {
    const pending = relayRequestsFromError(error);

    if (!pending) throw error;

    requests = pending;
  }

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const responses = await runRound(requests);

    if (!responses) break;

    try {
      const result = asRecord(await transport.upload({ responses }));

      if (!result || result.accepted === 0) break;
    } catch {
      break;
    }

    try {
      const next = splitRelay(await transport.get(RELAY_HEADERS));

      if (!next.requests) return next.clean;

      stale = next.clean;
      hasStale = true;
      requests = next.requests;
    } catch (error) {
      const pending = relayRequestsFromError(error);

      if (!pending) {
        // Another error (e.g. backend blocked): better the old state than an error.
        if (hasStale) return stale as T;

        throw error;
      }

      requests = pending;
    }
  }

  return hasStale ? (stale as T) : transport.get();
}
