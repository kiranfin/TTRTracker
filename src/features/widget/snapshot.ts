import AsyncStorage from '@react-native-async-storage/async-storage';

import type { HomeClubMatch } from '@/src/features/home/types';
import { formatPersonName, getTtrSeries, getWinRatePercent, isUpcomingClubMatch, parseOptionalNumber } from '@/src/features/home/utils';
import { getEventMeetingId, getEventWinLoss, getTtrDeltaSince } from '@/src/features/player-details/utils';
import type { NormalizedPlayerTtrHistory } from '@/src/types/tttracker';
import { getAppScheme } from '@/src/utils/appScheme';

// Die Werte, die die Homescreen Widgets zeigen. Die App schreibt sie bei jedem Laden (Startseite, Hintergrundtask),
// die Widgets lesen nur und machen nie selbst einen Abruf. Akzentfarbe und Sprache liest das Widget beim Zeichnen
// direkt aus ihren Speichern, damit eine Änderung dort nicht auf den nächsten Schreiber warten muss.

const STORAGE_SNAPSHOT = 'tttracker.widget.snapshot';
const STORAGE_PLACED = 'tttracker.widget.placed';

const SERIES_LENGTH = 20;
const RECENT_COUNT = 3;

export type WidgetRecentMatch = {
  date?: string;
  label: string;
  league?: string;
  // "3:1" aus der Sicht des Spielers
  record?: string;
  delta?: number;
  meetingId?: string;
};

export type WidgetNextMatch = {
  meetingId?: string;
  // "2026-11-13" und "19:30", wie im Spielplan
  date?: string;
  time?: string;
  home: string;
  away: string;
  // Spielt die Mannschaft des Vereins zu Hause? undefined, wenn unklar.
  isHome?: boolean;
  venue?: string;
  status: 'scheduled' | 'live';
  // Stand, solange das Spiel verfolgt wird ("5:3"), und wann er geholt wurde
  score?: string;
  scoreAt?: number;
  // Die Begegnung ist beendet, score ist der Endstand
  finished?: boolean;
};

export type WidgetSnapshot = {
  nuid?: string;
  name?: string;
  ttr?: number;
  qttr?: number;
  maxTtr?: number;
  winRate?: number;
  delta30?: number;
  series: number[];
  recent: WidgetRecentMatch[];
  // history: Verlauf aus myTischtennis, public: nur der öffentliche Wert (keine Verbindung)
  source?: 'history' | 'public';
  // Die Verbindung zu myTischtennis ist abgelaufen, die Werte sind der letzte Stand.
  needsLogin?: boolean;
  // Zeitpunkt des Stands der Werte (nicht des Schreibens)
  meAt?: number;
  // undefined: noch nie geladen, null: kein kommendes Spiel
  nextMatch?: WidgetNextMatch | null;
  matchAt?: number;
  hasClub?: boolean;
  // Link Schema der App (Dev Variante hat ein anderes), für Klicks aus dem Widget
  scheme: string;
};

export function emptySnapshot(): WidgetSnapshot {
  return { series: [], recent: [], scheme: getAppScheme() };
}

// Schreiben nacheinander: Startseite, Checks und Hintergrundtask melden sich unabhängig voneinander.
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
    // Ein kaputter Eintrag zählt als leer.
  }

  return emptySnapshot();
}

export type WidgetSnapshotChange = Partial<WidgetSnapshot> | ((current: WidgetSnapshot) => Partial<WidgetSnapshot> | null);

/**
 * Mischt die Änderung in den Stand. Als Funktion bekommt sie den aktuellen Stand und arbeitet damit atomar (kein
 * anderer Schreiber dazwischen), null heißt "nichts ändern". Gibt true zurück, wenn sich etwas geändert hat.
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

/** Liegt mindestens ein Widget auf dem Homescreen? Steuert, ob der Hintergrundtask auch ohne Benachrichtigungen läuft. */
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

/** Die Werte des Spielers aus dem Verlauf (oder dem öffentlichen Wert). */
export function buildMePatch(
  history: NormalizedPlayerTtrHistory,
  apiData: Record<string, unknown> | null,
  options: { source: 'history' | 'public'; asOf: number },
): Partial<WidgetSnapshot> {
  const events = history.events ?? [];

  const recent = [...events]
    .reverse()
    .slice(0, RECENT_COUNT)
    .map((event): WidgetRecentMatch => {
      const record = getEventWinLoss(event);

      return {
        date: event.date,
        label: event.meetingLabel ?? event.title,
        league: event.leagueName,
        record: record.won + record.lost > 0 ? `${record.won}:${record.lost}` : undefined,
        delta: event.delta,
        meetingId: getEventMeetingId(event),
      };
    });

  return {
    nuid: history.nuid,
    name: formatPersonName(history.personName) || undefined,
    ttr: parseOptionalNumber(history.ttr) ?? parseOptionalNumber(apiData?.ttr),
    qttr: parseOptionalNumber(history.qttr) ?? parseOptionalNumber(apiData?.qttr),
    maxTtr: parseOptionalNumber(history.maxTtr) ?? parseOptionalNumber(apiData?.maxTtr),
    winRate: getWinRatePercent(events),
    delta30: getTtrDeltaSince(events, 30),
    series: getTtrSeries(events).slice(-SERIES_LENGTH),
    recent,
    source: options.source,
    needsLogin: false,
    meAt: options.asOf,
  };
}

// "2026-11-13" + "19:30" als Zeitpunkt in lokaler Zeit, null ohne Datum
export function getNextMatchStartMs(match: Pick<WidgetNextMatch, 'date' | 'time'>) {
  const date = match.date?.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!date) return null;

  const time = match.time?.match(/^(\d{1,2}):(\d{2})/);

  return new Date(Number(date[1]), Number(date[2]) - 1, Number(date[3]), time ? Number(time[1]) : 0, time ? Number(time[2]) : 0).getTime();
}

function startOf(match: HomeClubMatch) {
  return getNextMatchStartMs(match) ?? Number.MAX_SAFE_INTEGER;
}

/**
 * Das nächste Spiel des Vereins. Hat der Nutzer in den Einstellungen Mannschaften gewählt, zählen nur deren Spiele
 * (wie bei den Erinnerungen), sonst alle des Vereins. Ein laufendes Spiel geht vor.
 */
export function pickNextMatch(matches: HomeClubMatch[], teamIds: string[], clubId?: string): WidgetNextMatch | null {
  const upcoming = matches.filter(isUpcomingClubMatch);
  const selected =
    teamIds.length > 0
      ? upcoming.filter((match) => (match.homeTeamId && teamIds.includes(match.homeTeamId)) || (match.awayTeamId && teamIds.includes(match.awayTeamId)))
      : upcoming;

  const next = [...selected].sort((left, right) => {
    const leftLive = left.status === 'live' ? 0 : 1;
    const rightLive = right.status === 'live' ? 0 : 1;

    return leftLive - rightLive || startOf(left) - startOf(right);
  })[0];

  if (!next) return null;

  return {
    meetingId: next.id,
    date: next.date,
    time: next.time?.slice(0, 5),
    home: next.homeTeam,
    away: next.awayTeam,
    isHome: clubId && next.homeClubId ? next.homeClubId === clubId : undefined,
    venue: next.venue,
    status: next.status === 'live' ? 'live' : 'scheduled',
  };
}
