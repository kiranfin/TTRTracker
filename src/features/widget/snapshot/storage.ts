import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAppScheme } from '@/src/utils/appScheme';
import { type WidgetSnapshot, emptySnapshot, type WidgetSnapshotChange } from './types';

// The values the home screen widgets show. The app writes them on every load (home screen, background task),
// the widgets only read and never fetch themselves. The widget reads accent color and language directly from
// their stores when drawing so a change there does not have to wait for the next writer.

const STORAGE_SNAPSHOT = 'tttracker.widget.snapshot';

const STORAGE_PLACED = 'tttracker.widget.placed';

// Write one after another: home screen, checks and background task report independently of each other.
let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(job, job);

  queue = result.catch(() => undefined);

  return result;
}

export async function readWidgetSnapshot(): Promise<WidgetSnapshot> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_SNAPSHOT);
    const parsed: unknown = raw ? JSON.parse(raw) : null;

    if (parsed && typeof parsed === 'object') {
      return { ...emptySnapshot(), ...(parsed as Partial<WidgetSnapshot>), scheme: getAppScheme() };
    }
  } catch {
    // A broken entry counts as empty.
  }

  return emptySnapshot();
}

/**
 * Mixes the change into the state. As a function it gets the current state and works on it atomically (no
 * other writer in between), null means "change nothing". Returns true if something changed.
 */
export function writeWidgetSnapshot(change: WidgetSnapshotChange): Promise<boolean> {
  return exclusive(async () => {
    const current = await readWidgetSnapshot();
    const patch = typeof change === 'function' ? change(current) : change;

    if (!patch) return false;

    const next: WidgetSnapshot = { ...current, ...patch, scheme: getAppScheme() };

    if (JSON.stringify(current) === JSON.stringify(next)) return false;

    await AsyncStorage.setItem(STORAGE_SNAPSHOT, JSON.stringify(next));

    return true;
  });
}

export function clearWidgetSnapshot() {
  return exclusive(async () => {
    await AsyncStorage.removeItem(STORAGE_SNAPSHOT);
  });
}

/**
 * Is at least one widget on the home screen? Controls whether the background task also runs without
 * notifications.
 */
export async function isWidgetPlaced() {
  return (await AsyncStorage.getItem(STORAGE_PLACED).catch(() => null)) === '1';
}

export async function setWidgetPlaced(placed: boolean) {
  if (placed) {
    await AsyncStorage.setItem(STORAGE_PLACED, '1');
  } else {
    await AsyncStorage.removeItem(STORAGE_PLACED);
  }
}
