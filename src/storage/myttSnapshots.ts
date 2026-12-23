import AsyncStorage from '@react-native-async-storage/async-storage';

// Last state of the myTischtennis login data (current TTR, history) successfully fetched by the device, per
// player. If myTischtennis throttles or the network is missing, the app shows this state with a hint instead
// of an error. The data lives on the device only. It is deleted when the connection is disconnected.

const STORAGE_KEY = 'tttracker.myttSnapshots';
// Enough room for the own history and the TTR values of a whole lineup (eviction by checkedAt).
const MAX_ENTRIES = 300;

export type SnapshotKind = 'ttr' | 'history';

export type StoredSnapshot<T = unknown> = {
  kind: SnapshotKind;
  nuid: string;
  // Stand der Daten (wann myTischtennis sie geliefert hat).
  savedAt: number;
  // When the app last fetched it from myTischtennis.
  checkedAt: number;
  response: T;
};

type SnapshotMap = Record<string, StoredSnapshot>;

// For this long the current TTR of a player in the lineup counts as fresh (also after an app restart).
export const LINEUP_TTR_FRESH_MS = 12 * 60 * 60 * 1000;

// For this long the home screen shows the remembered state without asking again.
export const HOME_FRESH_MS = 5 * 60 * 1000;

let memory: SnapshotMap | null = null;

function keyOf(kind: SnapshotKind, nuid: string) {
  return `${kind}:${nuid.trim().toUpperCase()}`;
}

async function load(): Promise<SnapshotMap> {
  if (memory) return memory;

  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = stored ? (JSON.parse(stored) as SnapshotMap) : {};

    memory = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    memory = {};
  }

  return memory;
}

async function persist(map: SnapshotMap) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // A storage error never makes a request fail, the state stays in memory.
  }
}

export async function getSnapshot<T = unknown>(kind: SnapshotKind, nuid: string): Promise<StoredSnapshot<T> | null> {
  const map = await load();
  const entry = map[keyOf(kind, nuid)];

  return entry && typeof entry.savedAt === 'number' && entry.response ? (entry as StoredSnapshot<T>) : null;
}

// `raw` (the raw response for the upload) is never stored.
function withoutRaw<T>(response: T): T {
  if (!response || typeof response !== 'object') return response;

  const { raw: _raw, ...rest } = response as Record<string, unknown>;

  return rest as T;
}

// savedAt is the state of the data, not the time of saving.
export async function saveSnapshot(kind: SnapshotKind, nuid: string, response: unknown, savedAt: number) {
  const map = await load();

  map[keyOf(kind, nuid)] = {
    kind,
    nuid: nuid.trim().toUpperCase(),
    savedAt,
    checkedAt: Date.now(),
    response: withoutRaw(response),
  };

  const keys = Object.keys(map);

  if (keys.length > MAX_ENTRIES) {
    keys
        .sort((left, right) => map[left]!.checkedAt - map[right]!.checkedAt)
        .slice(0, keys.length - MAX_ENTRIES)
        .forEach((key) => delete map[key]);
  }

  await persist(map);
}

/** Deletes all states, e.g. when the myTischtennis connection is disconnected. */
export async function clearSnapshots() {
  memory = {};

  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nichts mehr zu retten.
  }
}

/** The response with the hint that it comes from the last known state. */
export function toStaleResponse<T>(snapshot: StoredSnapshot<T>): T {
  const response = snapshot.response as Record<string, unknown>;
  const meta = (response.meta as Record<string, unknown> | undefined) ?? {};

  return {
    ...response,
    meta: { ...meta, source: 'stale', fetchedAt: new Date(snapshot.savedAt).toISOString() },
  } as T;
}
