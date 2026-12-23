import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { getEventTtr } from '@/src/utils/ttrHistory';
import type { ChartRangeId, LeagueOption, PlayerStats } from '../types';
import { getEventWinLoss, parseDateTimestamp, subtractMonths } from './history';
import { isFiniteNumber, parseOptionalNumber } from './numbers';
import { CHART_RANGES, historyEventMatchesSearch } from './search';

/** Totals, win rate and TTR changes over all events of a player. */
export function computePlayerStats(events: NormalizedTtrHistoryEvent[]): PlayerStats {
  const deltas = events.map((event) => event.delta).filter((value): value is number => isFiniteNumber(value));

  const winLoss = events.reduce(
    (sum, event) => {
      const eventWinLoss = getEventWinLoss(event);

      return { won: sum.won + eventWinLoss.won, lost: sum.lost + eventWinLoss.lost };
    },
    { won: 0, lost: 0 },
  );

  const ratedMatchCount = winLoss.won + winLoss.lost;

  const matchCount = events.reduce((sum, event) => {
    const eventWinLoss = getEventWinLoss(event);
    const ratioTotal = eventWinLoss.won + eventWinLoss.lost;
    const eventMatchCount = parseOptionalNumber(event.matchCount);

    if (eventMatchCount !== undefined) return sum + eventMatchCount;
    if (ratioTotal > 0) return sum + ratioTotal;

    return sum + event.matches.length;
  }, 0);

  const totalDelta = deltas.length > 0 ? deltas.reduce((sum, value) => sum + value, 0) : undefined;
  const averageDelta = totalDelta !== undefined && deltas.length > 0 ? totalDelta / deltas.length : undefined;

  return {
    eventCount: events.length,
    matchCount,
    matchesWon: winLoss.won,
    ratedMatchCount,
    winRate: ratedMatchCount > 0 ? (winLoss.won / ratedMatchCount) * 100 : undefined,
    averageDelta,
    bestGain: deltas.length > 0 ? Math.max(...deltas) : undefined,
    worstLoss: deltas.length > 0 ? Math.min(...deltas) : undefined,
  };
}

/** Leagues with their event count, in the order of the given events (newest first: current season on top). */
export function buildLeagueOptions(eventsNewestFirst: NormalizedTtrHistoryEvent[]): LeagueOption[] {
  const counts = new Map<string, number>();

  eventsNewestFirst.forEach((event) => {
    if (event.leagueName) counts.set(event.leagueName, (counts.get(event.leagueName) ?? 0) + 1);
  });

  return [...counts].map(([name, count]) => ({ name, count }));
}

/** Events of the chosen league that match the search text. */
export function filterHistoryEvents(
  events: NormalizedTtrHistoryEvent[],
  league: string | null,
  query: string,
): NormalizedTtrHistoryEvent[] {
  return events.filter((event) => (!league || event.leagueName === league) && historyEventMatchesSearch(event, query));
}

/** Events with a TTR value, limited to the chart range counted back from the latest event. */
export function selectChartEvents(events: NormalizedTtrHistoryEvent[], range: ChartRangeId): NormalizedTtrHistoryEvent[] {
  const withTtr = events.filter((event) => getEventTtr(event) !== undefined);
  const selectedRange = CHART_RANGES.find((item) => item.id === range);

  if (!selectedRange?.months) return withTtr;

  const latestTimestamp = withTtr.reduce((latest, event) => {
    const timestamp = parseDateTimestamp(event.date);
    if (timestamp === undefined) return latest;
    return Math.max(latest, timestamp);
  }, 0);

  if (!latestTimestamp) return withTtr;

  const cutoff = subtractMonths(new Date(latestTimestamp), selectedRange.months).getTime();

  return withTtr.filter((event) => {
    const timestamp = parseDateTimestamp(event.date);
    return timestamp !== undefined && timestamp >= cutoff;
  });
}

/** The event with the highest TTR, null without any. */
export function findTopEvent(events: NormalizedTtrHistoryEvent[]): NormalizedTtrHistoryEvent | null {
  return events.reduce<NormalizedTtrHistoryEvent | null>((top, event) => {
    const eventTtr = getEventTtr(event);
    const topTtr = top ? getEventTtr(top) : undefined;

    if (eventTtr === undefined) return top;
    if (!top || topTtr === undefined || topTtr < eventTtr) return event;
    return top;
  }, null);
}
