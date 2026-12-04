import { getStoredAccent } from '@/src/features/live-follow/context';
import { SIM_WIDGET_KEEP_MS } from '@/src/features/live-follow/simulator';
import { getFollows } from '@/src/features/live-follow/storage';
import { formatDayMonth, getTranslator, localeFor, type Translate } from '@/src/features/notifications/texts';
import type { AppLanguage } from '@/src/i18n';
import { getMeClub } from '@/src/storage/meClub';
import { getTtrGoal } from '@/src/storage/ttrGoal';
import { getReadableTextColor } from '@/src/theme/colorUtils';
import { FOLLOW_BEFORE_START_MS } from '@/src/utils/liveMeetings';
import { DEFAULT_SHORTCUTS, getFavoritesConfig, getShortcutsConfig, getTableConfig, type ShortcutTarget, type TableTeamRef } from './config';
import { EMPTY_FAVORITES, loadWidgetFavorites, type WidgetFavorites } from './favorites';
import { FAVORITES_WIDGET } from './names';
import { readTable, type WidgetTable } from './tables';
import { getNextMatchEndMs, getNextMatchStartMs, readWidgetSnapshot, type WidgetNextMatch, type WidgetSnapshot } from './snapshot';

// Alles, was ein Widget beim Zeichnen braucht. Wird frisch aus den Speichern gelesen, denn gezeichnet wird auch,
// wenn die App gar nicht läuft (Headless).

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
// Wie viele weitere Spiele das große Widget als Liste zeigt
const MORE_MATCHES = 3;

export type WidgetEnv = {
  snapshot: WidgetSnapshot;
  t: Translate;
  language: AppLanguage;
  // Akzentfarbe der App und lesbare Schrift darauf
  accent: string;
  foreground: string;
  // Begegnungen, die gerade per "Live verfolgen" laufen
  followedIds: string[];
  // Das TTR Ziel aus den Einstellungen, null ohne Ziel (das Widget liest es beim Zeichnen selbst)
  goal: number | null;
  // Der Verein aus den Einstellungen (Ziel der Kachel "Verein"), null ohne Verein
  club: { organization: string; clubNumber: string } | null;
  // Tabelle: die gewählte Mannschaft des Widgets (null: noch keine gewählt) und ihre gespeicherte Tabelle
  tableTeam: TableTeamRef | null;
  table: WidgetTable | null;
  // Schnellzugriff: die gewählten Ziele des Widgets
  shortcuts: ShortcutTarget[];
  // Favoriten: die Spieler, die das Widget zeigt (nur beim Favoriten Widget gelesen, sonst leer)
  favorites: WidgetFavorites;
  now: number;
};

/** Was zu einem einzelnen Widget gehört (Mannschaft, Tabelle, Ziele, Favoriten). Ohne Nummer die Voreinstellung. */
async function loadWidgetConfig(widgetId: number | undefined, widgetName: string | undefined) {
  if (widgetId === undefined) return { tableTeam: null, table: null, shortcuts: DEFAULT_SHORTCUTS, favorites: EMPTY_FAVORITES };

  const [tableTeam, shortcuts, favorites] = await Promise.all([
    getTableConfig(widgetId),
    getShortcutsConfig(widgetId),
    widgetName === FAVORITES_WIDGET ? getFavoritesConfig(widgetId).then((selection) => loadWidgetFavorites(selection)) : EMPTY_FAVORITES,
  ]);

  return { tableTeam, table: tableTeam ? await readTable(tableTeam.teamId) : null, shortcuts, favorites };
}

/**
 * Das Umfeld zum Zeichnen. `widgetId` ist die Nummer des Widgets auf dem Homescreen, für seine eigenen Einstellungen,
 * `widgetName` sein Name (nur das Favoriten Widget liest die Favoriten).
 */
export async function loadWidgetEnv(widgetId?: number, widgetName?: string): Promise<WidgetEnv> {
  const [snapshot, { t, language }, accent, follows, goal, club, config] = await Promise.all([
    readWidgetSnapshot(),
    getTranslator(),
    getStoredAccent(),
    getFollows().catch(() => []),
    getTtrGoal(),
    getMeClub().catch(() => null),
    loadWidgetConfig(widgetId, widgetName),
  ]);

  return {
    snapshot,
    t,
    language,
    accent,
    foreground: getReadableTextColor(accent),
    followedIds: follows.map((follow) => follow.meetingId),
    goal,
    club: club ? { organization: club.organization, clubNumber: club.clubNumber } : null,
    ...config,
    now: Date.now(),
  };
}

function isSameDay(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/** "14:20" in lokaler Zeit. */
export function formatClockTime(ms: number) {
  const date = new Date(ms);

  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** "Stand 14:20" am selben Tag, sonst "Stand 11.11.". Ohne Zeitpunkt null. */
export function formatAsOf(env: WidgetEnv, at: number | undefined) {
  if (!at) return null;

  const date = new Date(at);

  return isSameDay(date, new Date(env.now))
    ? env.t('widget.asOf', { time: formatClockTime(at) })
    : env.t('widget.asOfDay', { date: formatDayMonth(date) });
}

export function formatDelta(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return null;

  return value > 0 ? `+${value}` : String(value);
}

/** Wochentag ("Sa"), Tag ("06"), Monat ("Dez") und "Sa 06.12." für eine Uhrzeit. */
export function getDateParts(env: WidgetEnv, ms: number) {
  const date = new Date(ms);
  const locale = localeFor(env.language);
  const weekday = date.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '');
  const month = date.toLocaleDateString(locale, { month: 'short' }).replace('.', '');

  return { weekday, day: pad(date.getDate()), month, label: `${weekday} ${formatDayMonth(date)}` };
}

/** Liegt der Zeitpunkt heute, morgen oder später (nach lokalem Kalendertag)? */
export function getDayKind(env: WidgetEnv, ms: number): 'today' | 'tomorrow' | 'later' {
  const date = new Date(ms);

  if (isSameDay(date, new Date(env.now))) return 'today';

  return isSameDay(date, new Date(env.now + 24 * HOUR_MS)) ? 'tomorrow' : 'later';
}

/** "Heute 18:30", "Morgen 18:30" oder "Sa 18:30". */
export function formatWhenShort(env: WidgetEnv, startMs: number | null, time: string) {
  if (startMs === null) return time;

  const kind = getDayKind(env, startMs);

  if (kind === 'today') return env.t('widget.today', { time }).trim();
  if (kind === 'tomorrow') return env.t('widget.tomorrow', { time }).trim();

  return [getDateParts(env, startMs).weekday, time].filter(Boolean).join(' ');
}

/** "in 40 Min", "in 3 Std", "morgen", "in 3 Tagen". Liegt der Beginn hinter uns, leer. */
export function formatUntil(env: WidgetEnv, startMs: number) {
  const diff = startMs - env.now;

  if (diff <= 0) return '';
  if (diff < HOUR_MS) return env.t('widget.inMinutes', { n: Math.max(1, Math.round(diff / MINUTE_MS)) });
  if (diff < 12 * HOUR_MS) return env.t('widget.inHours', { n: Math.round(diff / HOUR_MS) });

  const today = new Date(env.now);
  const start = new Date(startMs);
  const days = Math.round(
    (new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime() -
      new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) /
      (24 * HOUR_MS),
  );

  if (days <= 0) return env.t('widget.today', { time: '' }).trim();
  if (days === 1) return env.t('widget.tomorrowShort');

  return env.t('widget.inDays', { n: days });
}

// Was zur Begegnung gehört, wenn sie läuft oder bald beginnt
type NextMatchLive = {
  match: WidgetNextMatch;
  // Beginn in lokaler Zeit, null ohne Datum
  startMs: number | null;
  // Stand "5:3", solange verfolgt wird (oder der Endstand), und wann er geholt wurde
  score?: string;
  scoreAt?: number;
  finished: boolean;
  // Wird die Begegnung gerade verfolgt?
  followed: boolean;
  // Der Knopf "Live verfolgen" passt: läuft oder beginnt innerhalb einer Stunde, wird noch nicht verfolgt
  canFollow: boolean;
  // Weitere kommende Spiele für das große Widget
  more: WidgetNextMatch[];
  // Die Debug Simulation "Live testen", kein echtes Spiel
  test: boolean;
};

export type NextMatchView =
  // Das Spiel läuft gerade (laut Spielplan, Stand oder Uhrzeit)
  | ({ kind: 'live' } & NextMatchLive)
  | ({ kind: 'scheduled' } & NextMatchLive)
  | { kind: 'none' }
  | { kind: 'noClub' }
  | { kind: 'notLoaded' };

/** Der Eintrag der Simulation, wenn das Widget ihn zeigen soll: sie wird noch verfolgt, oder ihr Ende ist keine zehn Minuten her. */
function getActiveSimMatch(env: WidgetEnv) {
  const sim = env.snapshot.simMatch;

  if (!sim || sim.score === undefined) return null;

  if (sim.finished) return sim.scoreAt !== undefined && env.now - sim.scoreAt <= SIM_WIDGET_KEEP_MS ? sim : null;

  return sim.meetingId && env.followedIds.includes(sim.meetingId) ? sim : null;
}

/** Was das Widget "Nächstes Spiel" zeigt. Ein längst vorbeigegangenes Spiel zählt als keins. */
export function getNextMatchView(env: WidgetEnv, options: { withTest?: boolean } = {}): NextMatchView {
  const { snapshot, now, followedIds } = env;

  // Die Simulation geht vor, solange sie läuft und bis zehn Minuten nach ihrem Ende. Auch ohne Verein. Nur das
  // Widget "Nächstes Spiel" zeigt sie, die Kombi bleibt bei echten Spielen.
  const sim = options.withTest === false ? null : getActiveSimMatch(env);

  if (sim) {
    return {
      kind: 'live',
      match: sim,
      startMs: null,
      score: sim.score,
      scoreAt: sim.scoreAt,
      finished: Boolean(sim.finished),
      followed: !sim.finished,
      canFollow: false,
      more: [],
      test: true,
    };
  }

  if (snapshot.hasClub === false) return { kind: 'noClub' };

  const first = snapshot.nextMatch;

  if (first === undefined) return { kind: 'notLoaded' };
  if (first === null) return { kind: 'none' };

  // Die Liste beginnt mit dem Eintrag von nextMatch. Ist er abgelaufen, rückt der nächste nach.
  const candidates = snapshot.nextMatches && snapshot.nextMatches.length > 0 ? [first, ...snapshot.nextMatches.slice(1)] : [first];
  const index = candidates.findIndex((candidate) => {
    const end = getNextMatchEndMs(candidate);

    return end === null || now <= end;
  });

  if (index < 0) return { kind: 'none' };

  const match = candidates[index];
  const start = getNextMatchStartMs(match);
  const hasTime = Boolean(match.time);

  const running = match.status === 'live' || (start !== null && now >= start && hasTime);
  const followed = Boolean(match.meetingId && followedIds.includes(match.meetingId));
  // Ein Stand zählt nur, solange verfolgt wird. Ein Endstand bleibt danach stehen.
  const finished = Boolean(match.finished && match.score !== undefined);
  const showScore = match.score !== undefined && (followed || finished);
  const canFollow =
    Boolean(match.meetingId) && !followed && !finished && (running || (start !== null && start - now <= FOLLOW_BEFORE_START_MS));

  const more = candidates
    .slice(index + 1)
    .filter((candidate) => {
      const candidateStart = getNextMatchStartMs(candidate);

      return candidateStart === null || candidateStart >= now;
    })
    .slice(0, MORE_MATCHES);

  const live: NextMatchLive = {
    match,
    startMs: start,
    score: showScore ? match.score : undefined,
    scoreAt: showScore ? match.scoreAt : undefined,
    finished,
    followed,
    canFollow,
    more,
    test: false,
  };

  return { kind: running ? 'live' : 'scheduled', ...live };
}
