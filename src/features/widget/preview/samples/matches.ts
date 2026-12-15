import { type WidgetGameState, type WidgetNextMatch, type WidgetSnapshot } from '../../snapshot';
import type { PreviewState } from './states';
import { DAY_MS, HOUR_MS, MINUTE_MS, dateOf, timeOf } from './time';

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


// The part of the state that concerns the next match (all states of the "Next match" widget)
export function buildMatchSnapshot(snapshot: WidgetSnapshot, state: PreviewState, now: number): WidgetSnapshot {
  if (state === 'noClub') return { ...snapshot, hasClub: false, nextMatch: null };
  if (state === 'notLoaded') return snapshot;
  if (state === 'none') return { ...snapshot, nextMatch: null, nextMatches: [] };

  let first: WidgetNextMatch;

  if (state === 'test') {
    // The debug simulation "Test live" replaces the next match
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
