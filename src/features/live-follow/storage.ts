import AsyncStorage from '@react-native-async-storage/async-storage';

import { isSimId } from './simulator';

// Which meetings the user follows via the button. The source of truth: the service (Kotlin) only knows what
// currently has a notification, and starts again from this list after a process restart.

const STORAGE_KEY = 'tttracker.liveFollow.active';

// More at the same time strains the myTischtennis quota and the status bar too much.
export const MAX_FOLLOWS = 3;

export type Follow = {
  meetingId: string;
  // Route parameters of the match page (buildMatchRouteParams) so the tap on the notification opens it as
  // usual
  routeParams: Record<string, string>;
  homeTeam: string;
  awayTeam: string;
  // Beginn in UTC Millisekunden, null wenn unbekannt
  startMs: number | null;
  startedAt: number;
  // Which side is the own one (for the colors of the matches), null if unknown
  ownSide: 'home' | 'guest' | null;
  // Only for the debug simulation (id "sim-..."): pace and length, from which the fetch interval and the end
  // follow
  sim?: { gameMs: number; total: number };
};

export type AddFollowResult = 'added' | 'exists' | 'limit';

const listeners = new Set<() => void>();

// Reading and writing the list run one after another because the app and the service access it in the same JS
// environment.
let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(job, job);

  queue = result.catch(() => undefined);

  return result;
}

function isFollow(value: unknown): value is Follow {
  if (!value || typeof value !== 'object') return false;

  const follow = value as Partial<Follow>;

  return (
    typeof follow.meetingId === 'string' &&
    follow.meetingId.length > 0 &&
    typeof follow.homeTeam === 'string' &&
    typeof follow.awayTeam === 'string' &&
    typeof follow.startedAt === 'number' &&
    typeof follow.routeParams === 'object' &&
    follow.routeParams !== null
  );
}

async function read(): Promise<Follow[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(parsed)) return [];

    // Only real meetings are trimmed, the simulation (at most one) always stays.
    const valid = parsed.filter(isFollow);
    const real = new Set(valid.filter((follow) => !isSimId(follow.meetingId)).slice(0, MAX_FOLLOWS));
    const sim = valid.find((follow) => isSimId(follow.meetingId));

    return valid.filter((follow) => real.has(follow) || follow === sim);
  } catch {
    return [];
  }
}

async function write(follows: Follow[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(follows));

  listeners.forEach((listener) => listener());
}

export function subscribeFollows(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getFollows() {
  return exclusive(read);
}

export function addFollow(follow: Follow): Promise<AddFollowResult> {
  return exclusive(async () => {
    const current = await read();

    if (current.some((entry) => entry.meetingId === follow.meetingId)) return 'exists';
    // The simulation does not count towards the three meetings, but there is at most one.
    if (isSimId(follow.meetingId)) {
      if (current.some((entry) => isSimId(entry.meetingId))) return 'limit';
    } else if (current.filter((entry) => !isSimId(entry.meetingId)).length >= MAX_FOLLOWS) {
      return 'limit';
    }

    await write([...current, follow]);

    return 'added';
  });
}

export function removeFollow(meetingId: string) {
  return exclusive(async () => {
    const current = await read();
    const next = current.filter((entry) => entry.meetingId !== meetingId);

    if (next.length !== current.length) await write(next);
  });
}

export function clearFollows() {
  return exclusive(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);

    listeners.forEach((listener) => listener());
  });
}
