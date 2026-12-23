import { getAppScheme } from '@/src/utils/appScheme';

export type WidgetRecentMatch = {
  date?: string;
  label: string;
  // Name of the opponent if it could be separated from the label (the widget then writes "against
  // <opponent>")
  opponent?: string;
  league?: string;
  // "3:1" from the view of the player
  record?: string;
  delta?: number;
  meetingId?: string;
};

// A single or double of a meeting from the view of the own team ("Muster" against "Beispiel", 3:1)
export type WidgetGameLine = {
  // Nummer in der Begegnung, ab 1
  n: number;
  own: string;
  other: string;
  // "3:1" in sets, own first
  result?: string;
  won?: boolean;
};

export type WidgetGameState = 'won' | 'lost' | 'open';

export type WidgetNextMatch = {
  meetingId?: string;
  // "2026-11-13" and "19:30", like in the schedule
  date?: string;
  time?: string;
  home: string;
  away: string;
  // Does the team of the club play at home? undefined if unclear.
  isHome?: boolean;
  venue?: string;
  status: 'scheduled' | 'live';
  // Score while the match is followed ("5:3"), and when it was fetched
  score?: string;
  scoreAt?: number;
  // The meeting is finished, score is the final score
  finished?: boolean;
  // League, abbreviation and table places (only what is known without a fetch)
  league?: string;
  homeRank?: number;
  awayRank?: number;
  homeShort?: string;
  awayShort?: string;
  // While following: one segment per match, the running match, the last decided matches (newest first)
  games?: WidgetGameState[];
  currentGame?: WidgetGameLine;
  lastGames?: WidgetGameLine[];
  // After the end: win, loss or draw from the view of the club
  outcome?: 'win' | 'loss' | 'draw';
};

/** The fields only the live score knows and the schedule does not: a new schedule leaves them in place. */
export const LIVE_MATCH_KEYS = ['score', 'scoreAt', 'finished', 'games', 'currentGame', 'lastGames', 'outcome'] as const;

// The singles of the current season from the TTR history (from 1 July)
export type WidgetSeason = {
  wins: number;
  losses: number;
  // The last (up to 10) singles, the newest last
  last: ('w' | 'l')[];
  // The current streak, the widget only shows it from three
  streak?: { kind: 'w' | 'l'; count: number };
  // TTR at the start of the season and the change since then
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
  // history: history from myTischtennis, public: only the public value (no connection)
  source?: 'history' | 'public';
  // The connection to myTischtennis has expired, the values are the last state.
  needsLogin?: boolean;
  // Season balance, only with the history from myTischtennis (the public value has no matches)
  season?: WidgetSeason;
  // Time of the state of the values (not of writing)
  meAt?: number;
  // undefined: never loaded, null: no upcoming match
  nextMatch?: WidgetNextMatch | null;
  // The next matches (up to four, the first is nextMatch) for the large widget
  nextMatches?: WidgetNextMatch[];
  // The debug simulation "Test live": replaces the next match in the widget while it runs (and shortly after)
  simMatch?: WidgetNextMatch;
  matchAt?: number;
  hasClub?: boolean;
  // Link scheme of the app (the dev variant has another one), for clicks from the widget
  scheme: string;
};

export function emptySnapshot(): WidgetSnapshot {
  return { series: [], recent: [], scheme: getAppScheme() };
}

export type WidgetSnapshotChange = Partial<WidgetSnapshot> | ((current: WidgetSnapshot) => Partial<WidgetSnapshot> | null);
