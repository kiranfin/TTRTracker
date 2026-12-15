import AsyncStorage from '@react-native-async-storage/async-storage';

import { ttApi, type PlayerLookup } from '@/src/api/tttracker';
import { getFavorites, type FavoriteItem } from '@/src/storage/favorites';

// The values of the favorites widget. The widget never loads itself: the background task (and the setting
// when choosing) fetch the public TTR of the favorite players and store it here, drawing happens from this
// storage and from the favorites themselves. The public value knows no change, so the storage remembers a
// small series of values per player and computes the change of the last 30 days from it.

const STORAGE_FAVORITES = 'tttracker.widget.favorites';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** How old a value may be at most before the background task fetches it anew. */
export const FAVORITES_STALE_MS = 6 * HOUR_MS;
/** At most this many fetches per run, the rest comes at the next (oldest first). */
const MAX_FETCHES_PER_RUN = 6;
// The change applies to this period, a value is added to the series at most every 12 hours
const CHANGE_WINDOW_MS = 30 * DAY_MS;
const SAMPLE_GAP_MS = 12 * HOUR_MS;
// The widget only shows a change once the oldest value is at least one day old
const MIN_CHANGE_AGE_MS = DAY_MS;

type Sample = { at: number; ttr: number };

type Entry = {
  ttr: number;
  fetchedAt: number;
  // Ascending by time, at most 30 days old
  samples: Sample[];
};

type Entries = Record<string, Entry>;

/** A favorite player as the widget draws them. */
export type WidgetFavoritePlayer = {
  nuid: string;
  name: string;
  clubName?: string;
  organization?: string;
  clubNumber?: string;
  // Missing if neither a fetched value nor the TTR from adding exists
  ttr?: number;
  // Change in the last 30 days, missing as long as there is too little history
  delta?: number;
};

export type WidgetFavorites = {
  players: WidgetFavoritePlayer[];
  // When the oldest of the shown values was fetched
  asOf?: number;
};

export const EMPTY_FAVORITES: WidgetFavorites = { players: [] };

// Writes one after another so two loads do not overwrite each other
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

/** The key of a favorite player: the same number with which the favorites list opens the profile. */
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

/** The change since the oldest value of the series, null if it is not a day old yet or there is only one. */
function getChange(entry: Entry, now: number) {
  const first = entry.samples[0];

  if (!first || now - first.at < MIN_CHANGE_AGE_MS) return undefined;

  return entry.ttr - first.ttr;
}

/** The favorite players a widget with this choice shows (empty choice: all), with value and change. */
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

/**
 * The new entry: add the value, trim the series to 30 days. Without a series it starts with the TTR from
 * adding, if that is young enough.
 */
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

/**
 * Fetches the public TTR of these players and stores it. An error leaves the old state in place. Returns
 * whether anything changed.
 */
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
 * Fetches the values that are too old for the widgets. `selections` are the choices of all favorites widgets
 * on the home screen (an empty choice means all favorites). The own player is missing, their value comes from
 * the state of the home screen. Returns whether new values are there.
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

/** Cleans up values no widget needs anymore. Without a favorites widget (empty list) nothing stays. */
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
