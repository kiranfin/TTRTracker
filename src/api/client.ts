import { getAccessToken } from '../storage/authToken';
import { recordBackendRequest } from './debugStats';
import { ensureApiTargetLoaded, getApiBaseUrlForTarget, getApiTarget } from './apiTarget';
import { fetchWithTimeout } from './fetchTimeout';
import { relayGet } from './relay';
import { cachedGet, peekCachedGet } from './responseCache';

export { clearApiCache, invalidateApiCache } from './responseCache';

// So lange wartet die App auf eine Antwort des Backends, bevor sie mit einem Fehler abbricht.
const REQUEST_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  status?: number;
  code?: string;
  details?: unknown;
  // Bei einem 429: so lange bittet das Backend zu warten.
  retryAfterSeconds?: number;
  // Bei einem 429 vom Backend: was gebremst hat (z.B. "kind_budget_exhausted" für gekappte Live Stände).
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
  // Zusätzliche Header, z.B. x-tt-relay für das Device Relay.
  headers?: Record<string, string>;
};

type ApiGetOptions = {
  authenticated?: boolean;
  // false schaltet den Zwischenspeicher für diesen Aufruf ab.
  cache?: boolean;
  // Höchstalter der Daten für diesen Aufruf (z.B. Startseite: 5 Minuten). Ältere Einträge der App werden im
  // Hintergrund neu geladen, und das Backend bekommt das Höchstalter als x-tt-max-age (gilt dort nur im Relay).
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
        // Beim Relay gehören die abzurufenden Requests dazu (relay.requests), der Relay Client liest sie hier.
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
  // Mit Höchstalter bekommt jeder GET dieses Aufrufs den Header, auch die Wiederholungen im Device Relay.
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

  // Öffentliche Daten holt bei einem Cache Miss im Backend das Gerät selbst (Device Relay), mit dem Server
  // als Fallback. Angemeldete Anfragen laufen wie bisher direkt über das Backend.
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

  // Die Basis URL gehört zum Cache Key, also muss das API Ziel schon geladen sein.
  await ensureApiTargetLoaded();

  return cachedGet<T>({ baseUrl: getApiBaseUrl(), path, params, load, maxAgeMs: options?.maxAgeMs });
}

/** Liest nur, was schon auf dem Gerät liegt (gleicher Pfad und gleiche Parameter wie apiGet), ohne Anfrage. */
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