import AsyncStorage from '@react-native-async-storage/async-storage';

import { isSimId } from './simulator';

// Welche Begegnungen der Nutzer per Knopf verfolgt. Die Quelle der Wahrheit: Der Dienst (Kotlin) kennt nur, was gerade
// eine Benachrichtigung hat, und fängt nach einem Neustart des Prozesses aus dieser Liste wieder an.

const STORAGE_KEY = 'tttracker.liveFollow.active';

// Mehr gleichzeitig belastet das Kontingent von myTischtennis und die Statusleiste zu stark.
export const MAX_FOLLOWS = 3;

export type Follow = {
  meetingId: string;
  // Routenparameter der Spielseite (buildMatchRouteParams), damit der Tipp auf die Benachrichtigung sie wie sonst öffnet
  routeParams: Record<string, string>;
  homeTeam: string;
  awayTeam: string;
  // Beginn in UTC Millisekunden, null wenn unbekannt
  startMs: number | null;
  startedAt: number;
  // Welche Seite die eigene ist (für die Farben der Spiele), null wenn unbekannt
  ownSide: 'home' | 'guest' | null;
  // Nur bei der Debug Simulation (Id "sim-..."): Tempo und Länge, daraus ergeben sich Abstand der Abrufe und Ende
  sim?: { gameMs: number; total: number };
};

export type AddFollowResult = 'added' | 'exists' | 'limit';

const listeners = new Set<() => void>();

// Lesen und Schreiben der Liste laufen nacheinander, weil die App und der Dienst in derselben JS Umgebung auf sie zugreifen.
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

    // Gekürzt werden nur echte Begegnungen, die Simulation (höchstens eine) bleibt immer erhalten.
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
    // Die Simulation zählt nicht zu den drei Begegnungen, es gibt aber höchstens eine.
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
