import { createTranslator } from '@/src/features/notifications/texts';
import type { AppLanguage } from '@/src/i18n';
import { getReadableTextColor } from '@/src/theme/colorUtils';
import { DEFAULT_SHORTCUTS, type ShortcutTarget, type TableTeamRef } from '../config';
import type { WidgetEnv } from '../env';
import type { WidgetFavoritePlayer } from '../favorites';
import type { WidgetTable, WidgetTableRow } from '../tables';
import { COMBO_WIDGET, FAVORITES_WIDGET, GOAL_WIDGET, NEXT_MATCH_WIDGET, SEASON_WIDGET, SHORTCUTS_WIDGET, TABLE_WIDGET, TTR_WIDGET } from '../names';
import type { WidgetGameState, WidgetNextMatch, WidgetRecentMatch, WidgetSeason, WidgetSnapshot } from '../snapshot';

// Beispieldaten für die Vorschau der Widgets (Entwicklung): jeder Zustand, den die Boards im Design Canvas zeigen.
// Zeiten sind relativ zu "jetzt", damit "Heute", "in 3 Tagen" und "Stand 14:20" immer stimmen.

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const PREVIEW_SIZES = [
  { label: '2x1', width: 156, height: 80 },
  { label: '2x2', width: 156, height: 176 },
  { label: '3x2', width: 240, height: 176 },
  { label: '4x1', width: 324, height: 80 },
  { label: '4x2', width: 324, height: 176 },
  { label: '4x3', width: 324, height: 272 },
  { label: '4x4', width: 324, height: 368 },
] as const;

export const TTR_STATES = ['normal', 'noPlayer', 'noValue', 'public', 'needsLogin'] as const;
export const NEXT_MATCH_STATES = ['planned', 'soon', 'running', 'live', 'finished', 'test', 'none', 'noClub', 'notLoaded'] as const;

// Kombi: die TTR Zustände und die Spielzustände (links der Wert, rechts das Spiel)
export const COMBO_STATES = ['normal', 'soon', 'live', 'finished', 'public', 'noPlayer', 'noMatch', 'noClub', 'notLoaded'] as const;
export const SEASON_STATES = ['normal', 'streak', 'noStreak', 'empty', 'public', 'noPlayer'] as const;
export const GOAL_STATES = ['normal', 'reached', 'noGoal', 'noPace', 'public', 'noPlayer'] as const;
// Favoriten: fünf Spieler, mehr als in das große Widget passen, ohne eigenen Wert, ohne Favoriten
export const FAVORITES_STATES = ['normal', 'many', 'noMe', 'empty'] as const;
// Tabelle: eigene Mannschaft in der Mitte, an der Spitze, kurze Liga, keine Mannschaft gewählt, noch nicht geladen
export const TABLE_STATES = ['normal', 'top', 'short', 'none', 'notLoaded'] as const;
// Schnellzugriff: die Voreinstellung (vier Ziele) und eine andere Auswahl
export const SHORTCUTS_STATES = ['normal', 'other'] as const;

export type PreviewState =
  | (typeof TTR_STATES)[number]
  | (typeof NEXT_MATCH_STATES)[number]
  | (typeof COMBO_STATES)[number]
  | (typeof SEASON_STATES)[number]
  | (typeof GOAL_STATES)[number]
  | (typeof FAVORITES_STATES)[number]
  | (typeof TABLE_STATES)[number]
  | (typeof SHORTCUTS_STATES)[number];

export function getStatesFor(widget: string): readonly PreviewState[] {
  if (widget === NEXT_MATCH_WIDGET) return NEXT_MATCH_STATES;
  if (widget === COMBO_WIDGET) return COMBO_STATES;
  if (widget === SEASON_WIDGET) return SEASON_STATES;
  if (widget === GOAL_WIDGET) return GOAL_STATES;
  if (widget === FAVORITES_WIDGET) return FAVORITES_STATES;
  if (widget === TABLE_WIDGET) return TABLE_STATES;
  if (widget === SHORTCUTS_WIDGET) return SHORTCUTS_STATES;

  return TTR_STATES;
}

const SAMPLE_SEASON: WidgetSeason = {
  wins: 14,
  losses: 6,
  last: ['w', 'w', 'l', 'w', 'l', 'w', 'w', 'w', 'w', 'w'],
  streak: { kind: 'w', count: 4 },
  startTtr: 1490,
  delta: 53,
  label: '2026/27',
};

const SERIES = [1488, 1492, 1490, 1499, 1503, 1501, 1510, 1514, 1509, 1518, 1524, 1521, 1528, 1526, 1533, 1530, 1537, 1535, 1541, 1543];

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function dateOf(ms: number) {
  const date = new Date(ms);

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function timeOf(ms: number) {
  const date = new Date(ms);

  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function recentList(now: number): WidgetRecentMatch[] {
  const opponents = ['SV Musterstadt', 'TSV Beispiel', 'TG Irgendwo', 'SC Vorbild'];
  const deltas = [6, -4, 9, 3];

  return opponents.map((opponent, index) => ({
    date: dateOf(now - (index + 1) * 7 * DAY_MS),
    label: `TTV Pleidelsheim II - ${opponent}`,
    opponent,
    delta: deltas[index],
    record: '3:1',
    meetingId: `r${index}`,
  }));
}

function games(won: number, lost: number, total = 16): WidgetGameState[] {
  const pattern: WidgetGameState[] = ['won', 'won', 'lost', 'won', 'lost', 'won', 'lost', 'won', 'won', 'lost', 'won', 'lost', 'won', 'won', 'lost', 'won'];

  return pattern.map((state, index) => (index < won + lost ? state : 'open')).slice(0, total);
}

function match(startMs: number, patch: Partial<WidgetNextMatch> = {}): WidgetNextMatch {
  return {
    meetingId: 'm1',
    date: dateOf(startMs),
    time: timeOf(startMs),
    home: 'TTV Pleidelsheim II',
    away: 'SV Musterstadt',
    homeShort: 'Pleidelsheim II',
    awayShort: 'Musterstadt',
    isHome: true,
    venue: 'Sporthalle Nord',
    status: 'scheduled',
    league: 'Bezirksliga',
    homeRank: 3,
    awayRank: 5,
    ...patch,
  };
}

function laterMatches(now: number): WidgetNextMatch[] {
  return [
    match(now + 9 * DAY_MS, { meetingId: 'm2', away: 'TSV Beispiel', awayShort: 'Beispiel', isHome: false, home: 'TSV Beispiel', homeShort: 'Beispiel' }),
    match(now + 37 * DAY_MS, { meetingId: 'm3', away: 'TG Irgendwo', awayShort: 'Irgendwo' }),
    match(now + 44 * DAY_MS, { meetingId: 'm4', away: 'SC Vorbild', awayShort: 'Vorbild', isHome: false, home: 'SC Vorbild', homeShort: 'Vorbild' }),
  ];
}

/** Der Stand des Widgets für einen Zustand. */
export function buildSampleSnapshot(widget: string, state: PreviewState, now: number): WidgetSnapshot {
  const me: Partial<WidgetSnapshot> = {
    nuid: '1234567',
    name: 'Max Muster',
    ttr: 1543,
    qttr: 1531,
    maxTtr: 1560,
    winRate: 62,
    delta30: 18,
    series: SERIES,
    recent: recentList(now),
    source: 'history',
    needsLogin: false,
    season: SAMPLE_SEASON,
    meAt: now - 20 * MINUTE_MS,
  };

  const snapshot: WidgetSnapshot = { series: [], recent: [], scheme: 'tttracker', hasClub: true };

  if (widget === TTR_WIDGET) {
    if (state === 'noPlayer') return snapshot;
    if (state === 'noValue') return { ...snapshot, nuid: '1234567' };
    if (state === 'public') return { ...snapshot, ...me, delta30: undefined, series: [], recent: [], qttr: undefined, maxTtr: undefined, winRate: undefined, source: 'public' };
    if (state === 'needsLogin') return { ...snapshot, ...me, needsLogin: true, meAt: now - 5 * DAY_MS };

    return { ...snapshot, ...me };
  }

  if (widget === SEASON_WIDGET) {
    if (state === 'noPlayer') return snapshot;
    if (state === 'public') return { ...snapshot, ...me, season: undefined, delta30: undefined, series: [], recent: [], source: 'public' };

    const season: WidgetSeason = { ...SAMPLE_SEASON };

    if (state === 'streak') season.streak = { kind: 'l', count: 3 };
    if (state === 'noStreak') season.streak = { kind: 'w', count: 2 };
    if (state === 'empty') return { ...snapshot, ...me, season: { wins: 0, losses: 0, last: [], startTtr: 1543, delta: 0, label: '2026/27' } };

    return { ...snapshot, ...me, season };
  }

  if (widget === GOAL_WIDGET) {
    if (state === 'noPlayer') return snapshot;
    if (state === 'public') return { ...snapshot, ...me, season: undefined, delta30: undefined, series: [], recent: [], source: 'public' };
    if (state === 'noPace') return { ...snapshot, ...me, delta30: -5 };

    return { ...snapshot, ...me };
  }

  if (widget === COMBO_WIDGET) {
    if (state === 'noPlayer') return buildMatchSnapshot({ ...snapshot, matchAt: now - 20 * MINUTE_MS }, 'planned', now);
    if (state === 'public') {
      return buildMatchSnapshot(
        { ...snapshot, ...me, season: undefined, delta30: undefined, series: [], recent: [], qttr: undefined, maxTtr: undefined, winRate: undefined, source: 'public', matchAt: now - 20 * MINUTE_MS },
        'planned',
        now,
      );
    }

    const matchState = state === 'noMatch' ? 'none' : state === 'normal' ? 'planned' : state;

    return buildMatchSnapshot({ ...snapshot, ...me, matchAt: now - 20 * MINUTE_MS }, matchState as PreviewState, now);
  }

  return buildMatchSnapshot({ ...snapshot, ...me, matchAt: now - 20 * MINUTE_MS }, state, now);
}

// Der Teil des Stands, der das nächste Spiel betrifft (alle Zustände des Widgets "Nächstes Spiel")
function buildMatchSnapshot(snapshot: WidgetSnapshot, state: PreviewState, now: number): WidgetSnapshot {
  if (state === 'noClub') return { ...snapshot, hasClub: false, nextMatch: null };
  if (state === 'notLoaded') return snapshot;
  if (state === 'none') return { ...snapshot, nextMatch: null, nextMatches: [] };

  let first: WidgetNextMatch;

  if (state === 'test') {
    // Die Debug Simulation "Live testen" ersetzt das nächste Spiel
    const simMatch: WidgetNextMatch = {
      meetingId: 'sim-1',
      home: 'Test Heim',
      away: 'Test Gast',
      homeShort: 'Test Heim',
      awayShort: 'Test Gast',
      isHome: true,
      status: 'live',
      score: '5:3',
      scoreAt: now - 10 * 1000,
      games: games(5, 3).map((game, index) => (index < 8 ? game : 'open')),
      currentGame: { n: 9, own: 'Test A', other: 'Test H' },
      lastGames: [
        { n: 8, own: 'Test F', other: 'Test G', result: '3:1', won: true },
        { n: 7, own: 'Test E', other: 'Test L', result: '1:3', won: false },
        { n: 6, own: 'Test D', other: 'Test K', result: '3:2', won: true },
      ],
    };

    first = match(now + 3 * DAY_MS + 2 * HOUR_MS);

    return { ...snapshot, simMatch, nextMatch: first, nextMatches: [first, ...laterMatches(now)] };
  }

  if (state === 'soon') {
    first = match(now + 40 * MINUTE_MS);
  } else if (state === 'running') {
    first = match(now - 25 * MINUTE_MS, { status: 'live' });
  } else if (state === 'live') {
    first = match(now - 2 * HOUR_MS, {
      status: 'live',
      score: '5:3',
      scoreAt: now - MINUTE_MS,
      games: games(5, 3).map((game, index) => (index < 8 ? game : 'open')),
      currentGame: { n: 9, own: 'Muster', other: 'Beispiel' },
      lastGames: [
        { n: 8, own: 'Muster', other: 'Beispiel', result: '3:1', won: true },
        { n: 7, own: 'Klein', other: 'Probe', result: '1:3', won: false },
        { n: 6, own: 'Groß', other: 'Test', result: '3:2', won: true },
      ],
    });
  } else if (state === 'finished') {
    first = match(now - 5 * HOUR_MS + 30 * MINUTE_MS, {
      status: 'live',
      score: '9:7',
      scoreAt: now - 20 * MINUTE_MS,
      finished: true,
      outcome: 'win',
      games: games(9, 7),
    });
  } else {
    first = match(now + 3 * DAY_MS + 2 * HOUR_MS);
  }

  return { ...snapshot, nextMatch: first, nextMatches: [first, ...laterMatches(now)] };
}

const SAMPLE_FAVORITES: [string, number, number | undefined][] = [
  ['Lena Beispiel', 1612, 12],
  ['Max Mustermann', 1580, -7],
  ['Jonas Test', 1498, 3],
  ['Sara Probe', 1475, 0],
  ['Tim Vorlage', 1431, -11],
  ['Anna Modell', 1402, 5],
  ['Kai Entwurf', 1388, -2],
  ['Mia Beispiel', 1376, 4],
  ['Leon Test', 1350, undefined],
  ['Nina Probe', 1322, -6],
  ['Paul Muster', 1301, 2],
  ['Eva Modell', 1288, 1],
];

function sampleFavorites(state: PreviewState): WidgetFavoritePlayer[] {
  if (state === 'empty') return [];

  const count = state === 'many' ? SAMPLE_FAVORITES.length : 5;

  return SAMPLE_FAVORITES.slice(0, count).map(([name, ttr, delta], index) => ({ nuid: `fav${index}`, name, clubName: 'SV Musterstadt', ttr, delta }));
}

const SAMPLE_TABLE_TEAM: TableTeamRef = {
  teamId: 'team1',
  teamName: 'TTV Pleidelsheim II',
  leagueName: 'Bezirksliga Nord',
  association: 'TTBW',
  season: '2026/27',
  groupId: '12345',
  leagueSlug: 'bezirksliga-nord',
};

const SAMPLE_TABLE_ROWS: [string, string, string][] = [
  ['SV Musterstadt', '10', '18:2'],
  ['TSV Beispiel', '10', '15:5'],
  ['TTC Vorbild', '10', '14:6'],
  ['TTV Pleidelsheim II', '10', '12:8'],
  ['TG Irgendwo', '10', '11:9'],
  ['SC Probe', '10', '10:10'],
  ['SV Entwurf', '10', '8:12'],
  ['TSV Modell', '10', '7:13'],
  ['TTC Vorlage', '10', '4:16'],
  ['SG Test', '10', '1:19'],
];

function sampleTable(state: PreviewState, now: number): WidgetTable {
  const own = state === 'top' ? 0 : 3;
  const rows: WidgetTableRow[] = SAMPLE_TABLE_ROWS.map(([teamName, matches, points], index) => ({
    position: String(index + 1),
    teamName: index === own ? 'TTV Pleidelsheim II' : teamName === 'TTV Pleidelsheim II' ? 'SV Musterstadt' : teamName,
    matches,
    points,
    state: index < 2 ? 'promotion' : index >= SAMPLE_TABLE_ROWS.length - 2 ? 'relegation' : 'none',
  }));
  const shown = state === 'short' ? rows.slice(0, 4) : rows;

  return { leagueName: 'Bezirksliga Nord', rows: shown, ownIndex: own, fetchedAt: now - 2 * HOUR_MS };
}

function sampleShortcuts(state: PreviewState): ShortcutTarget[] {
  return state === 'other' ? ['favorites', 'leagues', 'rankings', 'search'] : DEFAULT_SHORTCUTS;
}

/** Das Umfeld, mit dem ein Widget in der Vorschau gezeichnet wird. */
export function buildSampleEnv(widget: string, state: PreviewState, options: { accent: string; language: AppLanguage }): WidgetEnv {
  const now = Date.now();
  const snapshot = buildSampleSnapshot(widget, state, now);
  // Ohne eigenen Wert (noch kein Spieler gewählt) fehlt die Zeile "Du"
  const withoutMe = widget === FAVORITES_WIDGET && state === 'noMe';

  return {
    snapshot: withoutMe ? { ...snapshot, nuid: undefined, ttr: undefined, delta30: undefined } : snapshot,
    t: createTranslator(options.language),
    language: options.language,
    accent: options.accent,
    foreground: getReadableTextColor(options.accent),
    // Der Zustand "live" ist ein verfolgtes Spiel, "running" läuft ohne Verfolgen
    followedIds: state === 'live' ? ['m1'] : state === 'test' ? ['sim-1'] : [],
    // Ohne Ziel zeigt das Widget die Aufforderung, das "erreicht" Ziel liegt unter dem Wert
    goal: widget === GOAL_WIDGET ? (state === 'noGoal' ? null : state === 'reached' ? 1540 : 1600) : 1600,
    club: { organization: 'TTBW', clubNumber: '123' },
    // Tabelle: noch keine Mannschaft gewählt, oder gewählt aber noch nicht geladen
    tableTeam: widget === TABLE_WIDGET && state === 'none' ? null : SAMPLE_TABLE_TEAM,
    table: widget === TABLE_WIDGET && state !== 'none' && state !== 'notLoaded' ? sampleTable(state, now) : null,
    shortcuts: sampleShortcuts(state),
    favorites: { players: sampleFavorites(state), asOf: now - 20 * MINUTE_MS },
    now,
  };
}
