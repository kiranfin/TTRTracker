import { getAccessToken } from '../storage/authToken';
import { recordBackendRequest } from './debugStats';
import { ensureApiTargetLoaded, getApiBaseUrlForTarget, getApiTarget } from './apiTarget';
import { fetchWithTimeout } from './fetchTimeout';
import { relayGet } from './relay';
import { cachedGet, peekCachedGet } from './responseCache';

export { clearApiCache, invalidateApiCache } from './responseCache';

// How long the app waits for a backend response before it aborts with an error.
const REQUEST_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  status?: number;
  code?: string;
  details?: unknown;
  // On a 429: how long the backend asks to wait.
  retryAfterSeconds?: number;
  // On a 429 from the backend: what throttled (e.g. "kind_budget_exhausted" for capped live scores).
  reason?: string;

  constructor(
      message: string,
      status?: number,
      code?: string,
      details?: unknown,
      retryAfterSeconds?: number,
      reason?: string
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
    this.reason = reason;
  }
}

type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params?: Record<string, string | number | undefined>;
  body?: unknown;
  authenticated?: boolean;
  // Additional headers, e.g. x-tt-relay for the device relay.
  headers?: Record<string, string>;
};

type ApiGetOptions = {
  authenticated?: boolean;
  // false switches the cache off for this call.
  cache?: boolean;
  // Maximum age of the data for this call (e.g. home screen: 5 minutes). Older entries of the app are
  // reloaded in the background, and the backend receives the maximum age as x-tt-max-age (only applies there
  // in the relay).
  maxAgeMs?: number;
};

function extractError(data: unknown, fallback: string) {
  const value = data as any;

  return {
    message:
        value?.error?.message ||
        value?.message ||
        value?.data?.error?.message ||
        fallback,
    code:
        value?.error?.code ||
        value?.code ||
        value?.data?.error?.code,
    details:
        value?.error?.details ||
        value?.details ||
        value?.data?.error?.details,
    retryAfterSeconds:
        typeof value?.error?.retryAfterSeconds === 'number' ? (value.error.retryAfterSeconds as number) : undefined,
    reason: typeof value?.error?.reason === 'string' ? (value.error.reason as string) : undefined,
  };
}

function buildUrl(path: string, params?: Record<string, string | number | undefined>) {
  const apiBaseUrl = getApiBaseUrl();

  if (!apiBaseUrl) {
    throw new ApiError(
        getApiTarget() === 'local'
            ? 'Lokale Backend-Adresse unbekannt, EXPO_PUBLIC_LOCAL_API_BASE_URL in .env setzen'
            : 'EXPO_PUBLIC_API_BASE_URL fehlt in .env'
    );
  }

  const base = apiBaseUrl.replace(/\/$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const query = new URLSearchParams();

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      query.set(key, String(value));
    }
  });

  const qs = query.toString();
  return `${base}${cleanPath}${qs ? `?${qs}` : ''}`;
}

async function parseResponse(response: Response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiRequest<T>(
    path: string,
    options: ApiRequestOptions = {}
): Promise<T> {
  await ensureApiTargetLoaded();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (options.authenticated) {
    const token = await getAccessToken();

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const method = options.method ?? 'GET';
  const startedAt = Date.now();
  let response: Response;

  try {
    response = await fetchWithTimeout(
        buildUrl(path, options.params),
        {
          method,
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        },
        REQUEST_TIMEOUT_MS
    );
  } catch (networkError) {
    recordBackendRequest({ method, path, status: 'ERR', durationMs: Date.now() - startedAt });
    throw networkError;
  }

  recordBackendRequest({ method, path, status: response.status, durationMs: Date.now() - startedAt });

  const data = await parseResponse(response);

  if (!response.ok) {
    const error = extractError(data, `API-Fehler ${response.status}`);

    const retryAfterHeader = Number(response.headers.get('retry-after'));

    throw new ApiError(
        error.message,
        response.status,
        error.code,
        // With the relay, the requests to fetch belong to it (relay.requests), the relay client reads them
        // here.
        error.code === 'RELAY_REQUIRED' ? (data as { relay?: unknown } | null)?.relay : error.details,
        error.retryAfterSeconds ?? (Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : undefined),
        error.reason
    );
  }

  return data as T;
}

export async function apiGet<T>(
    path: string,
    params?: Record<string, string | number | undefined>,
    options?: ApiGetOptions
): Promise<T> {
  // With a maximum age every GET of this call gets the header, also the retries in the device relay.
  const maxAgeHeader: Record<string, string> =
      options?.maxAgeMs !== undefined && options.maxAgeMs > 0
          ? { 'x-tt-max-age': String(Math.ceil(options.maxAgeMs / 1000)) }
          : {};

  const loadPlain = (headers?: Record<string, string>) =>
      apiRequest<T>(path, {
        method: 'GET',
        params,
        authenticated: options?.authenticated,
        headers: { ...maxAgeHeader, ...headers },
      });

  // On a cache miss in the backend the device fetches public data itself (device relay), with the server as
  // fallback. Signed-in requests run directly through the backend as before.
  const load = () =>
      options?.authenticated
          ? loadPlain()
          : relayGet<T>({
            get: loadPlain,
            upload: (body) => apiRequest('/api/relay', { method: 'POST', body }),
          });

  // Angemeldete Anfragen (Login Daten) haben ihren eigenen Cache in myttData.
  if (options?.authenticated || options?.cache === false) {
    return load();
  }

  // The base URL is part of the cache key, so the API target must already be loaded.
  await ensureApiTargetLoaded();

  return cachedGet<T>({ baseUrl: getApiBaseUrl(), path, params, load, maxAgeMs: options?.maxAgeMs });
}

/** Only reads what is already on the device (same path and parameters as apiGet), without a request. */
export async function apiPeek<T>(path: string, params?: Record<string, string | number | undefined>) {
  await ensureApiTargetLoaded();

  return peekCachedGet<T>(getApiBaseUrl(), path, params);
}

export async function apiPost<T>(
    path: string,
    body?: unknown,
    options?: { authenticated?: boolean }
): Promise<T> {
  return apiRequest<T>(path, {
    method: 'POST',
    body,
    authenticated: options?.authenticated,
  });
}

export async function apiPut<T>(
    path: string,
    body?: unknown,
    options?: { authenticated?: boolean }
): Promise<T> {
  return apiRequest<T>(path, {
    method: 'PUT',
    body,
    authenticated: options?.authenticated,
  });
}

export async function apiDelete<T>(
    path: string,
    options?: { authenticated?: boolean; body?: unknown }
): Promise<T> {
  return apiRequest<T>(path, {
    method: 'DELETE',
    authenticated: options?.authenticated,
    body: options?.body,
  });
}

export function getApiBaseUrl() {
  return getApiBaseUrlForTarget(getApiTarget()) ?? '';
}