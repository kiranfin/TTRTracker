import AsyncStorage from '@react-native-async-storage/async-storage';
import { recordCacheEvent } from './debugStats';

// Zwischenspeicher für GET Antworten des Backends, mit stale-while-revalidate:
// - frischer Eintrag: sofort zurück, keine Anfrage
// - abgelaufener Eintrag (bis 7 Tage): sofort zurück, im Hintergrund neu laden. Kommt die Antwort, erfahren
//   es Listener (subscribeApiUpdates), z.B. Screens, die dann ihre Daten neu lesen
// - nichts im Speicher: auf das Backend warten
// Bremst das Backend (429, 5xx, kein Netz), liefert der Speicher den letzten Stand als "stale".

const INDEX_KEY = 'tttracker.apiCache.index';
const ENTRY_KEY_PREFIX = 'tttracker.apiCache.entry.';

const MAX_ENTRIES = 200;
const FLUSH_DELAY_MS = 2000;
// Ein Eintrag, der älter ist, taugt auch als Notnagel nicht mehr (wie CACHE_STALE_MAX_AGE_MS im Backend).
const STALE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
// Pfade, deren Pause nur sie selbst betrifft (Backend kappt Live Stände, alles andere läuft weiter).
const MEETING_PATH_PREFIX = '/api/meetings/';
// Grund im 429 des Backends, wenn nur die Datenart Spielbericht gedrosselt ist.
const KIND_BUDGET_REASON = 'kind_budget_exhausted';
// Längere Pausen nach einem 429 sind nicht sinnvoll, das Kontingent von myTischtennis läuft in 30 Minuten ab.
const MAX_PAUSE_MS = 30 * 60 * 1000;
// Größere Antworten bleiben nur im Arbeitsspeicher, AsyncStorage tut sich mit sehr großen Einträgen schwer.
const MAX_PERSISTED_CHARS = 500_000;
// Nach einer fehlgeschlagenen Aktualisierung im Hintergrund so lange nicht erneut versuchen.
const REFRESH_RETRY_MS = 60 * 1000;

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

type FreshMs = number | ((response: unknown) => number);

// Frische Zeiten wie die Standardwerte der Policies im Backend (src/policies.ts), nie kürzer als dort nötig.
// Das Backend verlängert sie nach Spielplan noch, die App kennt den Spielplan hier nicht und bleibt bei der
// kurzen Variante. Sie bestimmt nur, wie oft im Hintergrund nachgefragt wird, angezeigt wird sofort.
// Was nicht in der Tabelle steht (z.B. /health), wird nicht zwischengespeichert.
// Das dritte Feld schaltet stale-while-revalidate ab (laufende Spiele müssen beim Öffnen stimmen).
const FRESHNESS_RULES: [RegExp, FreshMs, boolean?][] = [
  [/^\/api\/search\//, DAY_MS],
  [/^\/api\/players\/[^/]+\/rating$/, HOUR_MS],
  [/^\/api\/clubs\/[^/]+\/[^/]+\/teams$/, 12 * HOUR_MS],
  [/^\/api\/clubs\/[^/]+\/[^/]+\/players$/, 6 * HOUR_MS],
  [/^\/api\/clubs\/[^/]+\/[^/]+\/info$/, 12 * HOUR_MS],
  [/^\/api\/clubs\/[^/]+\/[^/]+\/schedule$/, HOUR_MS],
  [/^\/api\/leagues\/[^/]+\/[^/]+\/[^/]+\/table$/, 15 * MINUTE_MS],
  [/^\/api\/leagues\/[^/]+\/[^/]+\/[^/]+\/schedule$/, HOUR_MS],
  [/^\/api\/teams\/[^/]+\/players$/, 6 * HOUR_MS],
  [/^\/api\/teams\/.+\/infos$/, 12 * HOUR_MS],
  // simple-schedule vor der gemeinsamen Regel: ändert sich im Tagesverlauf kaum (wie im Backend).
  [/^\/api\/teams\/.+\/simple-schedule$/, HOUR_MS],
  [/^\/api\/teams\/.+\/(schedule|balances)$/, 5 * MINUTE_MS],
  [/^\/api\/events(\/[^/]+)?$/, 30 * MINUTE_MS],
  // Andro Rangliste und Ausschnitt um den eigenen Platz: im Backend 12 Stunden gecacht, hier kürzer für Pull to Refresh.
  [/^\/api\/rankings\/andro$/, HOUR_MS],
  [/^\/api\/rankings\/andro\/placement$/, HOUR_MS],
  // Voller Spielbericht und schlanker Spielstand teilen sich die Regel (im Backend derselbe Cache Eintrag).
  [/^\/api\/meetings\/[^/]+\/(live|score)$/, getMeetingFreshMs, false],
];

type Entry = {
  key: string;
  path: string;
  savedAt: number;
  data: unknown;
};

type IndexItem = { path: string; savedAt: number };

export type ResponseCacheStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  multiRemove(keys: string[]): Promise<void>;
};

/** Ein Eintrag wurde im Hintergrund aktualisiert. `path` ohne Basis URL, `params` die Query Parameter. */
export type ApiUpdateEvent = {
  path: string;
  params?: Record<string, string | number | undefined>;
};

export type ApiUpdateListener = (event: ApiUpdateEvent) => void;

export type CachedGetRequest<T> = {
  baseUrl: string;
  path: string;
  params?: Record<string, string | number | undefined>;
  load: () => Promise<T>;
  // Höchstalter für diesen Aufruf. Ein älterer Eintrag wird wie ein abgelaufener behandelt: sofort gezeigt
  // und im Hintergrund neu geladen. Gehört nicht zum Cache Key. Nie länger als die Frische der Datenart.
  maxAgeMs?: number;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
}

function getMeetingFreshMs(response: unknown) {
  // /live: { data: { data: Bericht } }, /score: { data: Spielstand }
  const outer = asRecord(asRecord(response)?.data);
  const data = asRecord(outer?.data) ?? outer;

  if (data?.live === true) return MINUTE_MS;

  return data?.is_completed === true ? 7 * DAY_MS : 2 * MINUTE_MS;
}

function getFreshMs(path: string, response: unknown) {
  // Das Backend hat selbst nur einen älteren Stand geliefert: bald wieder nachfragen.
  if (asRecord(asRecord(response)?.meta)?.source === 'stale') return 0;

  const rule = FRESHNESS_RULES.find(([pattern]) => pattern.test(path));

  if (!rule) return 0;

  return typeof rule[1] === 'function' ? rule[1](response) : rule[1];
}

function isCacheable(path: string) {
  return FRESHNESS_RULES.some(([pattern]) => pattern.test(path));
}

function allowsRevalidate(path: string) {
  return FRESHNESS_RULES.find(([pattern]) => pattern.test(path))?.[2] !== false;
}

function buildKey(baseUrl: string, path: string, params?: Record<string, string | number | undefined>) {
  const query = Object.entries(params ?? {})
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([name, value]) => [name, String(value)] as const)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
      .join('&');

  // Mit der Basis URL im Key mischt ein Wechsel des API Ziels keine Daten.
  return `${baseUrl.replace(/\/$/, '')}${path}${query ? `?${query}` : ''}`;
}

function storageKeyFor(key: string) {
  // Kurzer Hash, der Originalschlüssel steht im Eintrag und wird beim Lesen geprüft.
  let hash = 5381;

  for (let index = 0; index < key.length; index += 1) {
    hash = ((hash << 5) + hash + key.charCodeAt(index)) | 0;
  }

  return `${ENTRY_KEY_PREFIX}${(hash >>> 0).toString(16)}-${key.length}`;
}

type ErrorLike = { name?: unknown; status?: unknown; code?: unknown; retryAfterSeconds?: unknown; reason?: unknown };

// Vorübergehend: Backend oder myTischtennis bremst oder hängt, oder das Netz fehlt. Alles andere
// (400, 404, Login) bleibt ein Fehler, auch wenn ein alter Stand da wäre.
function isTransientError(error: unknown) {
  const { name, status, code } = (error ?? {}) as ErrorLike;

  if (typeof status === 'number') {
    return status === 429 || status >= 500;
  }

  if (typeof code === 'string') {
    return code === 'RATE_LIMITED' || code.startsWith('UPSTREAM_');
  }

  // ApiError ohne Status ist ein Konfigurationsfehler (z.B. fehlende Basis URL), kein Netzwerkfehler.
  return name !== 'ApiError';
}

function getRetryAfterMs(error: unknown) {
  const { status, code, retryAfterSeconds } = (error ?? {}) as ErrorLike;

  if ((status === 429 || code === 'RATE_LIMITED') && typeof retryAfterSeconds === 'number' && retryAfterSeconds > 0) {
    return Math.min(retryAfterSeconds * SECOND_MS, MAX_PAUSE_MS);
  }

  return 0;
}

function toTimestamp(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : null;
}

// Hat die Antwort die Form { data, meta }, wird sie als "stale" markiert, mit dem älteren Stand von
// meta.fetchedAt und savedAt. So zeigt getStaleSince den Hinweis ohne weitere Änderung.
function toStaleResponse(entry: Entry): unknown {
  const response = asRecord(entry.data);
  const meta = asRecord(response?.meta);

  if (!response || !meta) return entry.data;

  const fetchedAt = toTimestamp(meta.fetchedAt);
  const staleSince = fetchedAt === null ? entry.savedAt : Math.min(fetchedAt, entry.savedAt);

  return {
    ...response,
    meta: { ...meta, source: 'stale', fetchedAt: new Date(staleSince).toISOString() },
  };
}

export function createResponseCache(deps: { storage: ResponseCacheStorage; now?: () => number }) {
  const { storage } = deps;
  const now = deps.now ?? Date.now;

  const memory = new Map<string, Entry>();
  const index = new Map<string, IndexItem>();
  const inFlight = new Map<string, Promise<unknown>>();
  // Eintrag per Hand veraltet (z.B. "Erneut versuchen"): wird neu geladen, bleibt aber als Notnagel.
  const invalidated = new Set<string>();
  const dirty = new Set<string>();
  const removed = new Set<string>();
  const listeners = new Set<ApiUpdateListener>();
  // Nach einer fehlgeschlagenen Aktualisierung im Hintergrund nicht bei jedem Zugriff erneut versuchen.
  const refreshRetryAt = new Map<string, number>();

  let indexLoaded: Promise<void> | null = null;
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let pausedUntil = 0;
  // Pausen, die nur Pfade mit diesem Prefix betreffen.
  const scopedPausedUntil = new Map<string, number>();

  // Ende der Pause für einen Pfad: die allgemeine und die eines passenden Prefix. Ohne Pfad nur die allgemeine.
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

    // Gekappte Live Stände bremsen nur Spielberichte, nicht den ganzen Zwischenspeicher.
    if (reason === KIND_BUDGET_REASON && path.startsWith(MEETING_PATH_PREFIX)) {
      scopedPausedUntil.set(MEETING_PATH_PREFIX, Math.max(scopedPausedUntil.get(MEETING_PATH_PREFIX) ?? 0, now() + ms));

      return;
    }

    pausedUntil = Math.max(pausedUntil, now() + ms);
  }

  function loadIndex() {
    indexLoaded ??= (async () => {
      try {
        const stored = await storage.getItem(INDEX_KEY);
        const parsed = stored ? (JSON.parse(stored) as Record<string, IndexItem>) : {};

        for (const [key, item] of Object.entries(parsed)) {
          // Was schon im Speicher steht (neuer), bleibt.
          if (!index.has(key) && typeof item?.savedAt === 'number' && typeof item.path === 'string') {
            index.set(key, item);
          }
        }
      } catch {
        // Ohne Index startet der Zwischenspeicher leer.
      }
    })();

    return indexLoaded;
  }

  async function readEntry(key: string): Promise<Entry | null> {
    const cached = memory.get(key);

    if (cached) return cached;
    if (!index.has(key)) return null;

    try {
      const stored = await storage.getItem(storageKeyFor(key));
      const parsed = stored ? (JSON.parse(stored) as Entry) : null;

      if (parsed?.key === key && typeof parsed.savedAt === 'number') {
        memory.set(key, parsed);

        return parsed;
      }
    } catch {
      // Kaputter Eintrag zählt als nicht vorhanden.
    }

    return null;
  }

  function scheduleFlush() {
    if (flushTimer) return;

    flushTimer = setTimeout(() => {
      flushTimer = null;
      flush().catch(() => undefined);
    }, FLUSH_DELAY_MS);
  }

  async function flush() {
    const toWrite = [...dirty];
    const toRemove = [...removed];

    dirty.clear();
    removed.clear();

    try {
      if (toRemove.length > 0) {
        await storage.multiRemove(toRemove.map(storageKeyFor));
      }

      for (const key of toWrite) {
        const entry = memory.get(key);
        const serialized = entry ? JSON.stringify(entry) : null;

        if (serialized && serialized.length <= MAX_PERSISTED_CHARS) {
          await storage.setItem(storageKeyFor(key), serialized);
        }
      }

      await storage.setItem(INDEX_KEY, JSON.stringify(Object.fromEntries(index)));
    } catch {
      // Ein Speicherfehler lässt nie eine Anfrage scheitern, der Eintrag bleibt im Arbeitsspeicher.
    }
  }

  function drop(key: string) {
    memory.delete(key);
    invalidated.delete(key);
    dirty.delete(key);

    if (index.delete(key)) {
      removed.add(key);
    }
  }

  function evict() {
    if (index.size <= MAX_ENTRIES) return;

    const oldestFirst = [...index.entries()].sort(([, left], [, right]) => left.savedAt - right.savedAt);

    for (const [key] of oldestFirst) {
      if (index.size <= MAX_ENTRIES) break;

      drop(key);
    }
  }

  function save(key: string, path: string, data: unknown) {
    const entry: Entry = { key, path, savedAt: now(), data };

    memory.set(key, entry);
    invalidated.delete(key);
    removed.delete(key);
    index.set(key, { path, savedAt: entry.savedAt });
    dirty.add(key);

    evict();
    scheduleFlush();
  }

  // Lädt und speichert. Gleichzeitige Aufrufe mit demselben Key teilen sich eine Anfrage.
  function startLoad<T>(key: string, request: CachedGetRequest<T>, fallback: Entry | null): Promise<T> {
    const { path, load } = request;

    const running = inFlight.get(key);

    if (running) {
      // Die laufende Anfrage kann eine Aktualisierung im Hintergrund sein, die ohne Notnagel gestartet wurde.
      return (running as Promise<T>).catch((error) => {
        if (fallback && isTransientError(error)) return toStaleResponse(fallback) as T;

        throw error;
      });
    }

    const promise = (async () => {
      try {
        const data = await load();

        if (data !== null && data !== undefined) {
          save(key, path, data);
        }

        return data;
      } catch (error) {
        if (!isTransientError(error)) throw error;

        const retryAfterMs = getRetryAfterMs(error);

        if (retryAfterMs > 0) {
          startPause(error, path, retryAfterMs);
        }

        if (!fallback) throw error;

        return toStaleResponse(fallback) as T;
      }
    })();

    inFlight.set(key, promise);

    const clear = () => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
    };

    promise.then(clear, clear);

    return promise;
  }

  function refreshInBackground<T>(key: string, request: CachedGetRequest<T>) {
    if (inFlight.has(key)) return;

    const before = memory.get(key)?.savedAt;

    // Ohne Notnagel: ein Fehler wirft, statt einen alten Stand zu liefern. Der alte Eintrag bleibt ohnehin.
    startLoad(key, request, null)
        .then(() => {
          // Nur melden, wenn wirklich ein neuer Stand gespeichert wurde.
          if (memory.get(key)?.savedAt !== before) {
            refreshRetryAt.delete(key);
            listeners.forEach((listener) => {
              try {
                listener({ path: request.path, params: request.params });
              } catch {
                // Ein fehlerhafter Listener stört die anderen nicht.
              }
            });
          }
        })
        .catch(() => {
          refreshRetryAt.set(key, now() + REFRESH_RETRY_MS);
        });
  }

  async function cachedGet<T>(request: CachedGetRequest<T>): Promise<T> {
    const { baseUrl, path, params, load } = request;

    if (!isCacheable(path)) {
      return load();
    }

    const key = buildKey(baseUrl, path, params);
    let entry: Entry | null = null;

    try {
      await loadIndex();
      entry = await readEntry(key);
    } catch {
      entry = null;
    }

    const age = entry ? now() - entry.savedAt : Infinity;
    // Als Notnagel taugt der Eintrag nur, solange er nicht zu alt ist.
    const fallback = entry && age <= STALE_MAX_AGE_MS ? entry : null;

    const freshMs = entry ? Math.min(getFreshMs(path, entry.data), request.maxAgeMs ?? Infinity) : 0;
    const isFresh = entry && !invalidated.has(key) && age < freshMs;

    // 1. Frischer Eintrag: sofort zurück.
    if (entry && isFresh) {
      recordCacheEvent('fresh');

      return entry.data as T;
    }

    // Das Backend hat uns gerade ein 429 gemeldet: bis zum Ende der Pause nicht erneut fragen.
    if (fallback && now() < pausedUntilFor(path)) {
      recordCacheEvent('stale');

      return toStaleResponse(fallback) as T;
    }

    // Abgelaufener Eintrag: sofort zurück und im Hintergrund neu laden (stale-while-revalidate).
    // Nach "Erneut versuchen" (invalidate) und bei laufenden Spielen wird dagegen gewartet.
    if (fallback && !invalidated.has(key) && allowsRevalidate(path)) {
      if (now() >= (refreshRetryAt.get(key) ?? 0)) {
        refreshInBackground(key, request);
      }

      recordCacheEvent('stale');

      return fallback.data as T;
    }

    // 2. Laden und speichern (hängt sich an eine laufende Anfrage), 3. bei vorübergehendem Fehler den alten Stand liefern.
    recordCacheEvent('load');

    return startLoad(key, request, fallback);
  }

  /** Was schon auf dem Gerät liegt, egal wie alt. Lädt nie und wirft nie. */
  async function peek<T>(
      baseUrl: string,
      path: string,
      params?: Record<string, string | number | undefined>,
  ): Promise<T | null> {
    if (!isCacheable(path)) return null;

    try {
      await loadIndex();

      const entry = await readEntry(buildKey(baseUrl, path, params));

      return entry ? (entry.data as T) : null;
    } catch {
      return null;
    }
  }

  /** Meldet sich für Aktualisierungen im Hintergrund an. Liefert die Funktion zum Abmelden. */
  function subscribe(listener: ApiUpdateListener) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  /**
   * Markiert Einträge als veraltet, damit der nächste Zugriff wirklich neu lädt (z.B. "Erneut versuchen").
   * `prefix` bezieht sich auf den Pfad ohne Basis URL, z.B. "/api/players". Ohne Prefix gilt es für alle.
   * Die Einträge bleiben als Notnagel erhalten, und eine laufende Pause nach einem 429 endet.
   */
  async function invalidate(prefix?: string) {
    pausedUntil = 0;
    scopedPausedUntil.clear();

    await loadIndex();

    for (const [key, item] of index) {
      if (!prefix || item.path.startsWith(prefix)) {
        invalidated.add(key);
      }
    }
  }

  /** Löscht den gesamten Zwischenspeicher, auch auf dem Gerät. */
  async function clear() {
    pausedUntil = 0;
    scopedPausedUntil.clear();

    await loadIndex();

    for (const key of [...index.keys()]) {
      drop(key);
    }

    memory.clear();
    invalidated.clear();
    dirty.clear();

    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }

    await flush();
  }

  /** Anzahl der Einträge und Alter des ältesten, für den Debug Bereich. */
  async function stats() {
    await loadIndex();

    let oldestSavedAt: number | null = null;

    for (const item of index.values()) {
      if (oldestSavedAt === null || item.savedAt < oldestSavedAt) oldestSavedAt = item.savedAt;
    }

    return { entries: index.size, oldestSavedAt };
  }

  /** Bis wann das Backend um Ruhe gebeten hat (0 ohne Pause). Mit Pfad zählt auch die Pause nur für diesen Pfad. */
  function getPausedUntil(path?: string) {
    return pausedUntilFor(path);
  }

  return { cachedGet, peek, invalidate, clear, flush, subscribe, getPausedUntil, stats };
}

const defaultCache = createResponseCache({ storage: AsyncStorage });

export function cachedGet<T>(request: CachedGetRequest<T>) {
  return defaultCache.cachedGet(request);
}

/** Liest einen Eintrag nur vom Gerät (mit demselben Pfad und denselben Parametern wie der GET), ohne zu laden. */
export function peekCachedGet<T>(
    baseUrl: string,
    path: string,
    params?: Record<string, string | number | undefined>,
) {
  return defaultCache.peek<T>(baseUrl, path, params);
}

/** Meldet, wenn ein Eintrag im Hintergrund aktualisiert wurde. Liefert die Funktion zum Abmelden. */
export function subscribeApiUpdates(listener: ApiUpdateListener) {
  return defaultCache.subscribe(listener);
}

/** Statistik des Zwischenspeichers (Einträge, ältester Eintrag), für den Debug Bereich. */
export function getApiCacheStats() {
  return defaultCache.stats();
}

/** Ende der laufenden Pause nach einem 429 vom Backend, 0 ohne Pause. */
export function getApiPausedUntil(path?: string) {
  return defaultCache.getPausedUntil(path);
}

export function invalidateApiCache(prefix?: string) {
  return defaultCache.invalidate(prefix).catch(() => undefined);
}

export function clearApiCache() {
  return defaultCache.clear().catch(() => undefined);
}
