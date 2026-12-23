import { COMBO_WIDGET, GOAL_WIDGET, SEASON_WIDGET, TTR_WIDGET } from '../../names';
import { type WidgetRecentMatch, type WidgetSeason, type WidgetSnapshot } from '../../snapshot';
import { buildMatchSnapshot } from './matches';
import type { PreviewState } from './states';
import { DAY_MS, MINUTE_MS, dateOf } from './time';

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

/** The state of the widget for one state. */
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
