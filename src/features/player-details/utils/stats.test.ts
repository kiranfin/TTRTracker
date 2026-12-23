import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { buildLeagueOptions, computePlayerStats, filterHistoryEvents, findTopEvent, selectChartEvents } from './stats';

function event(overrides: Partial<NormalizedTtrHistoryEvent>): NormalizedTtrHistoryEvent {
  return { id: 'e', title: 'Event', matches: [], raw: null, ...overrides };
}

describe('player history stats', () => {
  it('sums deltas and counts matches', () => {
    const stats = computePlayerStats([
      event({ delta: 10, matchCount: 3, matchesWon: '2', matchesLost: '1' }),
      event({ delta: -4, matchCount: 2, matchesWon: '0', matchesLost: '2' }),
    ]);

    expect(stats.eventCount).toBe(2);
    expect(stats.matchCount).toBe(5);
    expect(stats.bestGain).toBe(10);
    expect(stats.worstLoss).toBe(-4);
    expect(stats.averageDelta).toBe(3);
  });

  it('has no deltas without events', () => {
    const stats = computePlayerStats([]);

    expect(stats.eventCount).toBe(0);
    expect(stats.averageDelta).toBeUndefined();
    expect(stats.winRate).toBeUndefined();
  });

  it('lists leagues with their event count in order of appearance', () => {
    const options = buildLeagueOptions([
      event({ leagueName: 'Kreisliga' }),
      event({ leagueName: 'Bezirksliga' }),
      event({ leagueName: 'Kreisliga' }),
      event({}),
    ]);

    expect(options).toEqual([
      { name: 'Kreisliga', count: 2 },
      { name: 'Bezirksliga', count: 1 },
    ]);
  });

  it('filters events by league', () => {
    const events = [event({ id: 'a', leagueName: 'A' }), event({ id: 'b', leagueName: 'B' })];

    expect(filterHistoryEvents(events, 'B', '').map((item) => item.id)).toEqual(['b']);
    expect(filterHistoryEvents(events, null, '')).toHaveLength(2);
  });

  it('limits chart events to the range and keeps only events with a TTR', () => {
    const events = [
      event({ id: 'old', date: '2020-01-10', ttr: 1400 }),
      event({ id: 'recent', date: '2026-06-10', ttr: 1500 }),
      event({ id: 'none', date: '2026-06-11' }),
    ];

    expect(selectChartEvents(events, '6m').map((item) => item.id)).toEqual(['recent']);
    expect(selectChartEvents(events, 'all').map((item) => item.id)).toEqual(['old', 'recent']);
  });

  it('finds the event with the highest TTR', () => {
    const top = findTopEvent([event({ id: 'a', ttr: 1400 }), event({ id: 'b', ttr: 1550 }), event({ id: 'c', ttr: 1500 })]);

    expect(top?.id).toBe('b');
    expect(findTopEvent([])).toBeNull();
  });
});
