import AsyncStorage from '@react-native-async-storage/async-storage';

import type { HomeClubMatch } from '@/src/features/home/types';
import {
  formatPersonName,
  getCurrentBackendSeason,
  getDefaultSeasonDateRange,
  getTtrSeries,
  getWinRatePercent,
  isUpcomingClubMatch,
  parseOptionalNumber,
} from '@/src/features/home/utils';
import { getEventMeetingId, getEventWinLoss, getTtrDeltaSince, parseDateTimestamp } from '@/src/features/player-details/utils';
import type { NormalizedPlayerTtrHistory, NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { getAppScheme } from '@/src/utils/appScheme';
import { getTeamShortName } from '@/src/utils/initials';

// Die Werte, die die Homescreen Widgets zeigen. Die App schreibt sie bei jedem Laden (Startseite, Hintergrundtask),
// die Widgets lesen nur und machen nie selbst einen Abruf. Akzentfarbe und Sprache liest das Widget beim Zeichnen
// direkt aus ihren Speichern, damit eine Änderung dort nicht auf den nächsten Schreiber warten muss.

const STORAGE_SNAPSHOT = 'tttracker.widget.snapshot';
const STORAGE_PLACED = 'tttracker.widget.placed';

const SERIES_LENGTH = 20;
// Das große TTR Widget (4x4) zeigt vier Spiele
const RECENT_COUNT = 4;

export type WidgetRecentMatch = {
  date?: string;
  label: string;
  // Name des Gegners, wenn er sich aus der Bezeichnung lösen ließ (das Widget schreibt dann "gegen <Gegner>")
  opponent?: string;
  league?: string;
  // "3:1" aus der Sicht des Spielers
  record?: string;
  delta?: number;
  meetingId?: string;
};

// Ein Einzel oder Doppel einer Begegnung aus Sicht der eigenen Mannschaft ("Muster" gegen "Beispiel", 3:1)
export type WidgetGameLine = {
  // Nummer in der Begegnung, ab 1
  n: number;
  own: string;
  other: string;
  // "3:1" in Sätzen, eigene zuerst
  result?: string;
  won?: boolean;
};

export type WidgetGameState = 'won' | 'lost' | 'open';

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
  // Liga, Kürzel und Tabellenplätze (nur was ohne Abruf bekannt ist)
  league?: string;
  homeRank?: number;
  awayRank?: number;
  homeShort?: string;
  awayShort?: string;
  // Beim Verfolgen: ein Segment je Spiel, das laufende Spiel, die letzten entschiedenen Spiele (neueste zuerst)
  games?: WidgetGameState[];
  currentGame?: WidgetGameLine;
  lastGames?: WidgetGameLine[];
  // Nach dem Ende: Sieg, Niederlage oder Remis aus Sicht des Vereins
  outcome?: 'win' | 'loss' | 'draw';
};

/** Die Felder, die nur der Live Stand kennt und der Spielplan nicht: ein neuer Spielplan lässt sie stehen. */
export const LIVE_MATCH_KEYS = ['score', 'scoreAt', 'finished', 'games', 'currentGame', 'lastGames', 'outcome'] as const;

// Die Einzel der laufenden Saison aus dem TTR Verlauf (ab dem 1. Juli)
export type WidgetSeason = {
  wins: number;
  losses: number;
  // Die letzten (bis zu 10) Einzel, das neueste zuletzt
  last: ('w' | 'l')[];
  // Die aktuelle Serie, das Widget zeigt sie erst ab drei
  streak?: { kind: 'w' | 'l'; count: number };
  // TTR zum Saisonbeginn und die Änderung seitdem
  startTtr?: number;
  delta?: number;
  // "2026/27"
  label: string;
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
  // Saisonbilanz, nur mit dem Verlauf aus myTischtennis (der öffentliche Wert hat keine Spiele)
  season?: WidgetSeason;
  // Zeitpunkt des Stands der Werte (nicht des Schreibens)
  meAt?: number;
  // undefined: noch nie geladen, null: kein kommendes Spiel
  nextMatch?: WidgetNextMatch | null;
  // Die nächsten Spiele (bis zu vier, das erste ist nextMatch) für das große Widget
  nextMatches?: WidgetNextMatch[];
  // Die Debug Simulation "Live testen": ersetzt im Widget das nächste Spiel, solange sie läuft (und kurz danach)
  simMatch?: WidgetNextMatch;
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

const TEAM_SEPARATOR = /\s+(?:-|:|gegen|vs\.?)\s+/i;

function normalizeName(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Der Gegner aus einer Bezeichnung wie "TTV Heim - SV Gast": die Seite, die nicht der eigene Verein ist. Ohne
 * eindeutigen Treffer undefined, dann zeigt das Widget die Bezeichnung selbst.
 */
export function getOpponentName(label: string, ownClub?: string) {
  const parts = label.split(TEAM_SEPARATOR).map((part) => part.trim()).filter(Boolean);
  const own = normalizeName(ownClub ?? '');

  if (parts.length !== 2 || own.length < 3) return undefined;

  const isOwn = parts.map((part) => normalizeName(part).includes(own) || own.includes(normalizeName(part)));

  if (isOwn[0] === isOwn[1]) return undefined;

  return isOwn[0] ? parts[1] : parts[0];
}

// Bis zu so viele Einzel zeigen die Punkte im Widget
const SEASON_LAST_COUNT = 10;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

// Gewonnen und verloren der Einzel eines Termins, in der Reihenfolge der Liste. Kennt die Liste nicht alle Einzel, die
// Bilanz aber schon, steht die Bilanz im Vordergrund (Reihenfolge dann: erst die Siege).
function getEventResults(event: NormalizedTtrHistoryEvent): ('w' | 'l')[] {
  const listed = event.matches.flatMap((match): ('w' | 'l')[] => {
    if (!isFiniteNumber(match.ownSets) || !isFiniteNumber(match.otherSets) || match.ownSets === match.otherSets) return [];

    return [match.ownSets > match.otherSets ? 'w' : 'l'];
  });
  const record = getEventWinLoss(event);

  if (listed.length === record.won + record.lost) return listed;

  return [...Array<'w'>(record.won).fill('w'), ...Array<'l'>(record.lost).fill('l')];
}

/** Bilanz der Einzel der laufenden Saison. Ohne Spiele in dieser Saison null Siege, null Niederlagen. */
export function buildSeason(events: NormalizedTtrHistoryEvent[], ttr: number | undefined): WidgetSeason {
  const season = getCurrentBackendSeason();
  const years = season.match(/^(\d{2})--(\d{2})$/);
  const startMs = parseDateTimestamp(getDefaultSeasonDateRange(season).dateStart);

  const inSeason = events
    .map((event) => ({ event, at: parseDateTimestamp(event.date) }))
    .filter((entry): entry is { event: NormalizedTtrHistoryEvent; at: number } => entry.at !== undefined && startMs !== undefined && entry.at >= startMs)
    .sort((left, right) => left.at - right.at)
    .map((entry) => entry.event);

  const results = inSeason.flatMap(getEventResults);
  const wins = results.filter((result) => result === 'w').length;

  // Serie: wie viele gleiche Ergebnisse stehen am Ende
  const lastKind = results[results.length - 1];
  let count = 0;

  while (lastKind && count < results.length && results[results.length - 1 - count] === lastKind) count += 1;

  // Wert zum Saisonbeginn: der Wert vor dem ersten Termin, sonst der heutige minus alle Änderungen seitdem
  let startTtr: number | undefined;
  const first = inSeason[0];

  if (first && isFiniteNumber(first.ttrBefore)) {
    startTtr = first.ttrBefore;
  } else if (ttr !== undefined) {
    const change = inSeason.reduce((sum, event) => {
      if (isFiniteNumber(event.delta)) return sum + event.delta;

      return isFiniteNumber(event.ttrBefore) && isFiniteNumber(event.ttrAfter) ? sum + (event.ttrAfter - event.ttrBefore) : sum;
    }, 0);

    startTtr = ttr - change;
  }

  return {
    wins,
    losses: results.length - wins,
    last: results.slice(-SEASON_LAST_COUNT),
    streak: lastKind ? { kind: lastKind, count } : undefined,
    startTtr,
    delta: ttr !== undefined && startTtr !== undefined ? ttr - startTtr : undefined,
    label: years ? `20${years[1]}/${years[2]}` : '',
  };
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

      const label = event.meetingLabel ?? event.title;

      return {
        date: event.date,
        label,
        opponent: getOpponentName(label, history.clubName),
        league: event.leagueName,
        record: record.won + record.lost > 0 ? `${record.won}:${record.lost}` : undefined,
        delta: event.delta,
        meetingId: getEventMeetingId(event),
      };
    });

  const ttr = parseOptionalNumber(history.ttr) ?? parseOptionalNumber(apiData?.ttr);

  return {
    nuid: history.nuid,
    name: formatPersonName(history.personName) || undefined,
    ttr,
    qttr: parseOptionalNumber(history.qttr) ?? parseOptionalNumber(apiData?.qttr),
    maxTtr: parseOptionalNumber(history.maxTtr) ?? parseOptionalNumber(apiData?.maxTtr),
    winRate: getWinRatePercent(events),
    delta30: getTtrDeltaSince(events, 30),
    series: getTtrSeries(events).slice(-SERIES_LENGTH),
    recent,
    // Ohne den Verlauf (nur der öffentliche Wert) gibt es keine Saisonwerte
    season: options.source === 'history' ? buildSeason(events, ttr) : undefined,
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

const HOUR_MS = 60 * 60 * 1000;
// So lange nach dem Beginn zählt ein Spiel noch als laufend, danach ist der Eintrag veraltet.
const MATCH_RUNNING_MS = 5 * HOUR_MS;
// Ein beendetes Spiel bleibt mit seinem Endstand bis zum nächsten Morgen stehen.
const FINISHED_UNTIL_HOUR = 6;

/** Bis wann der Eintrag gilt: ein beendetes Spiel bis zum nächsten Morgen, sonst bis lange nach dem Beginn. Null ohne Datum. */
export function getNextMatchEndMs(match: Pick<WidgetNextMatch, 'date' | 'time' | 'finished' | 'score'>) {
  const start = getNextMatchStartMs(match);

  if (start === null) return null;

  if (match.finished && match.score !== undefined) {
    const day = new Date(start);

    return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, FINISHED_UNTIL_HOUR).getTime();
  }

  // Ohne Uhrzeit läuft das Spiel "den ganzen Tag", mit Uhrzeit ab Beginn bis zum Ende des Fensters.
  return match.time ? start + MATCH_RUNNING_MS : start + 24 * HOUR_MS;
}

function startOf(match: HomeClubMatch) {
  return getNextMatchStartMs(match) ?? Number.MAX_SAFE_INTEGER;
}

/** Der Eintrag im Widget für einen Spielplan Eintrag. Plätze kommen später dazu (writers.ts), sie brauchen Speicher. */
export function toWidgetNextMatch(next: HomeClubMatch, clubId?: string): WidgetNextMatch {
  return {
    meetingId: next.id,
    date: next.date,
    time: next.time?.slice(0, 5),
    home: next.homeTeam,
    away: next.awayTeam,
    homeShort: getTeamShortName(next.homeTeam),
    awayShort: getTeamShortName(next.awayTeam),
    league: next.leagueName,
    isHome: clubId && next.homeClubId ? next.homeClubId === clubId : undefined,
    venue: next.venue,
    status: next.status === 'live' ? 'live' : 'scheduled',
  };
}

/**
 * Die nächsten Spiele des Vereins, das nächste zuerst. Hat der Nutzer in den Einstellungen Mannschaften gewählt, zählen
 * nur deren Spiele (wie bei den Erinnerungen), sonst alle des Vereins. Ein laufendes Spiel geht vor.
 */
export function pickNextMatches(matches: HomeClubMatch[], teamIds: string[], clubId: string | undefined, limit: number) {
  const upcoming = matches.filter(isUpcomingClubMatch);
  const selected =
    teamIds.length > 0
      ? upcoming.filter((match) => (match.homeTeamId && teamIds.includes(match.homeTeamId)) || (match.awayTeamId && teamIds.includes(match.awayTeamId)))
      : upcoming;

  return [...selected]
    .sort((left, right) => {
      const leftLive = left.status === 'live' ? 0 : 1;
      const rightLive = right.status === 'live' ? 0 : 1;

      return leftLive - rightLive || startOf(left) - startOf(right);
    })
    .slice(0, limit)
    .map((match) => toWidgetNextMatch(match, clubId));
}
