import { getMatchProgress, getMatchTimeline, getRowState } from './progress';
import type { MatchRow } from './types';

function row(overrides: Partial<MatchRow>): MatchRow {
  return {
    id: 'x',
    name: 'x',
    type: 'single',
    homePlayers: [{ name: 'A' }],
    awayPlayers: [{ name: 'B' }],
    result: '-',
    sets: [],
    winner: null,
    ...overrides,
  };
}

describe('getRowState', () => {
  it('is done as soon as there is a winner', () => {
    expect(getRowState(row({ winner: 'home', result: '3:1', sets: ['11:5'] }), true)).toBe('done');
  });

  it('is running in a live meeting with sets but no winner', () => {
    expect(getRowState(row({ sets: ['11:8', '7:5'], result: '1:0' }), true)).toBe('running');
  });

  it('is open without any score, live or not', () => {
    expect(getRowState(row({}), true)).toBe('open');
    expect(getRowState(row({}), false)).toBe('open');
  });

  it('counts a scored match without a winner as done when the meeting is not live', () => {
    expect(getRowState(row({ sets: ['11:8'], result: '1:1' }), false)).toBe('done');
  });
});

describe('getMatchProgress', () => {
  it('counts played, running and all matches', () => {
    const rows = [
      row({ winner: 'home', result: '3:0' }),
      row({ winner: 'guest', result: '1:3' }),
      row({ sets: ['11:8'], result: '1:0' }),
      row({}),
    ];

    expect(getMatchProgress(rows, true)).toEqual({ played: 2, running: 1, total: 4 });
  });
});

describe('getMatchTimeline', () => {
  it('marks each match by its winner, a running match as running and the rest as open', () => {
    const rows = [
      row({ winner: 'home', result: '3:0' }),
      row({ winner: 'guest', result: '1:3' }),
      row({ sets: ['11:8'], result: '1:0' }),
      row({}),
    ];

    expect(getMatchTimeline(rows, true)).toEqual(['home', 'guest', 'running', 'open']);
  });

  it('shows a scored match without a winner as open when the meeting is not live', () => {
    expect(getMatchTimeline([row({ sets: ['11:8'], result: '1:1' })], false)).toEqual(['open']);
  });
});
