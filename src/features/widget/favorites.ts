import AsyncStorage from '@react-native-async-storage/async-storage';

import { ttApi, type PlayerLookup } from '@/src/api/tttracker';
import { getFavorites, type FavoriteItem } from '@/src/storage/favorites';

// Die Werte des Favoriten Widgets. Das Widget lädt nie selbst: der Hintergrundtask (und die Einstellung beim Wählen)
// holen den öffentlichen TTR der favorisierten Spieler und legen ihn hier ab, gezeichnet wird aus diesem Speicher und
// aus den Favoriten selbst. Der öffentliche Wert kennt keine Änderung, deshalb merkt sich der Speicher je Spieler eine
// kleine Reihe von Werten und rechnet die Änderung der letzten 30 Tage daraus.

const STORAGE_FAVORITES = 'tttracker.widget.favorites';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Wie alt ein Wert höchstens sein darf, bevor der Hintergrundtask ihn neu holt. */
export const FAVORITES_STALE_MS = 6 * HOUR_MS;
/** Höchstens so viele Abrufe je Lauf, der Rest kommt beim nächsten (die ältesten zuerst). */
const MAX_FETCHES_PER_RUN = 6;
// Die Änderung gilt für diesen Zeitraum, ein Wert wird höchstens alle 12 Stunden in die Reihe aufgenommen
const CHANGE_WINDOW_MS = 30 * DAY_MS;
const SAMPLE_GAP_MS = 12 * HOUR_MS;
// Eine Änderung zeigt das Widget erst, wenn der älteste Wert mindestens einen Tag zurückliegt
const MIN_CHANGE_AGE_MS = DAY_MS;

type Sample = { at: number; ttr: number };

type Entry = {
  ttr: number;
  fetchedAt: number;
  // Aufsteigend nach Zeit, höchstens 30 Tage alt
  samples: Sample[];
};

type Entries = Record<string, Entry>;

/** Ein favorisierter Spieler, wie das Widget ihn zeichnet. */
export type WidgetFavoritePlayer = {
  nuid: string;
  name: string;
  clubName?: string;
  organization?: string;
  clubNumber?: string;
  // Fehlt, wenn weder ein geholter Wert noch der TTR vom Hinzufügen vorliegt
  ttr?: number;
  // Änderung in den letzten 30 Tagen, fehlt solange noch zu wenig Verlauf da ist
  delta?: number;
};

export type WidgetFavorites = {
  players: WidgetFavoritePlayer[];
  // Wann der älteste der gezeigten Werte geholt wurde
  asOf?: number;
};

export const EMPTY_FAVORITES: WidgetFavorites = { players: [] };

// Schreibzugriffe nacheinander, damit zwei Ladevorgänge sich nicht gegenseitig überschreiben
let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);

  queue = run.catch(() => undefined);

  return run;
}

async function readEntries(): Promise<Entries> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_FAVORITES);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;

    return parsed && typeof parsed === 'object' ? (parsed as Entries) : {};
  } catch {
    return {};
  }
}

/** Der Schlüssel eines favorisierten Spielers: dieselbe Nummer, mit der die Favoritenliste das Profil öffnet. */
export function getFavoritePlayerKey(item: FavoriteItem) {
  return item.params?.internalId || item.id;
}

function getPlayerItems(items: FavoriteItem[]) {
  return items.filter((item) => item.type === 'player' && Boolean(getFavoritePlayerKey(item)));
}

function getItemTtr(item: FavoriteItem) {
  const value = typeof item.ttr === 'number' ? item.ttr : Number(item.params?.ttr);

  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** Die Änderung seit dem ältesten Wert der Reihe, null wenn der noch keinen Tag alt ist oder es nur einen gibt. */
function getChange(entry: Entry, now: number) {
  const first = entry.samples[0];

  if (!first || now - first.at < MIN_CHANGE_AGE_MS) return undefined;

  return entry.ttr - first.ttr;
}

/** Die favorisierten Spieler, die ein Widget mit dieser Auswahl zeigt (leere Auswahl: alle), mit Wert und Änderung. */
export async function loadWidgetFavorites(selection: string[], now = Date.now()): Promise<WidgetFavorites> {
  const [items, entries] = await Promise.all([getFavorites().catch(() => []), readEntries()]);
  const chosen = getPlayerItems(items).filter((item) => selection.length === 0 || selection.includes(getFavoritePlayerKey(item)));
  const fetchedAt: number[] = [];

  const players = chosen.map<WidgetFavoritePlayer>((item) => {
    const nuid = getFavoritePlayerKey(item);
    const entry = entries[nuid];

    if (entry) fetchedAt.push(entry.fetchedAt);

    return {
      nuid,
      name: item.title,
      clubName: item.params?.clubName || item.subtitle || undefined,
      organization: item.params?.organization || undefined,
      clubNumber: item.params?.clubNumber || undefined,
      ttr: entry?.ttr ?? getItemTtr(item),
      delta: entry ? getChange(entry, now) : undefined,
    };
  });

  return { players, asOf: fetchedAt.length > 0 ? Math.min(...fetchedAt) : undefined };
}

function getLookup(item: FavoriteItem): PlayerLookup {
  return {
    organization: item.params?.organization || undefined,
    clubNumber: item.params?.clubNumber || undefined,
    clubName: item.params?.clubName || item.subtitle || undefined,
    name: item.title,
  };
}

/** Der neue Eintrag: Wert dazu, Reihe auf 30 Tage kürzen. Ohne Reihe beginnt sie mit dem TTR vom Hinzufügen, falls der jung genug ist. */
function buildEntry(previous: Entry | undefined, item: FavoriteItem, ttr: number, now: number): Entry {
  let samples = previous?.samples ?? [];

  if (!previous) {
    const added = Date.parse(item.createdAt);
    const addedTtr = getItemTtr(item);

    if (addedTtr !== undefined && Number.isFinite(added) && now - added <= CHANGE_WINDOW_MS) samples = [{ at: added, ttr: addedTtr }];
  }

  const last = samples[samples.length - 1];

  if (!last || now - last.at >= SAMPLE_GAP_MS) samples = [...samples, { at: now, ttr }];

  return { ttr, fetchedAt: now, samples: samples.filter((sample) => now - sample.at <= CHANGE_WINDOW_MS) };
}

/** Holt den öffentlichen TTR dieser Spieler und legt ihn ab. Ein Fehler lässt den alten Stand stehen. Gibt zurück, ob sich etwas geändert hat. */
async function fetchPlayers(items: FavoriteItem[], now: number) {
  const results = await Promise.all(
    items.map(async (item) => {
      try {
        const response = await ttApi.getPlayerRating(getFavoritePlayerKey(item), getLookup(item), { maxAgeMs: FAVORITES_STALE_MS });
        const value = response.data.rating?.value;

        return typeof value === 'number' && Number.isFinite(value) ? { item, value } : null;
      } catch {
        return null;
      }
    }),
  );

  const found = results.filter((result): result is { item: FavoriteItem; value: number } => result !== null);

  if (found.length === 0) return false;

  await exclusive(async () => {
    const entries = await readEntries();

    for (const { item, value } of found) {
      const nuid = getFavoritePlayerKey(item);

      entries[nuid] = buildEntry(entries[nuid], item, value, now);
    }

    await AsyncStorage.setItem(STORAGE_FAVORITES, JSON.stringify(entries));
  });

  return true;
}

/**
 * Holt die Werte, die für die Widgets zu alt sind. `selections` sind die Auswahlen aller Favoriten Widgets auf dem
 * Homescreen (eine leere Auswahl heißt alle Favoriten). Der eigene Spieler fehlt, sein Wert kommt aus dem Stand der
 * Startseite. Gibt zurück, ob neue Werte da sind.
 */
export async function refreshFavoritePlayers(selections: string[][], options: { meNuid?: string; now?: number } = {}) {
  const now = options.now ?? Date.now();
  const items = getPlayerItems(await getFavorites().catch(() => []));
  const all = selections.some((selection) => selection.length === 0);
  const wanted = new Set(selections.flat());
  const pool = items.filter((item) => {
    const nuid = getFavoritePlayerKey(item);

    return nuid !== options.meNuid && (all || wanted.has(nuid));
  });

  if (pool.length === 0) return false;

  const entries = await readEntries();
  const due = pool
    .filter((item) => {
      const entry = entries[getFavoritePlayerKey(item)];

      return !entry || now - entry.fetchedAt > FAVORITES_STALE_MS;
    })
    .sort((left, right) => (entries[getFavoritePlayerKey(left)]?.fetchedAt ?? 0) - (entries[getFavoritePlayerKey(right)]?.fetchedAt ?? 0))
    .slice(0, MAX_FETCHES_PER_RUN);

  if (due.length === 0) return false;

  return fetchPlayers(due, now);
}

/** Räumt Werte auf, die kein Widget mehr braucht. Ohne Favoriten Widget (leere Liste) bleibt nichts stehen. */
export async function cleanUpFavoriteEntries(selections: string[][]) {
  const all = selections.some((selection) => selection.length === 0);
  const wanted = new Set(selections.flat());

  await exclusive(async () => {
    const entries = await readEntries();
    const keys = Object.keys(entries);
    const kept = Object.fromEntries(keys.filter((nuid) => selections.length > 0 && (all || wanted.has(nuid))).map((nuid) => [nuid, entries[nuid]]));

    if (Object.keys(kept).length === keys.length) return;

    await AsyncStorage.setItem(STORAGE_FAVORITES, JSON.stringify(kept));
  });
}
