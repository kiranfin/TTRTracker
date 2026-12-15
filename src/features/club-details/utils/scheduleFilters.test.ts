import type { ClubScheduleMatch } from '../types';
import { filterScheduleMatches, findNextMatch, isPastMatch, isUpcomingMatch } from './schedule';

function match(overrides: Partial<ClubScheduleMatch>): ClubScheduleMatch {
  return { homeTeam: 'A', awayTeam: 'B', status: 'scheduled', ...overrides };
}

function dayOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

describe('club schedule filters', () => {
  const future = match({ id: 'future', date: dayOffset(3), time: '19:30' });
  const sameDayEarlier = match({ id: 'soon', date: dayOffset(1), time: '18:00' });
  const past = match({ id: 'past', date: dayOffset(-3), status: 'completed' });
  const undated = match({ id: 'undated' });

  it('treats scheduled and live meetings from today on as upcoming', () => {
    expect(isUpcomingMatch(future)).toBe(true);
    expect(isUpcomingMatch(match({ date: dayOffset(0), status: 'live' }))).toBe(true);
    expect(isUpcomingMatch(past)).toBe(false);
    expect(isUpcomingMatch(undated)).toBe(false);
  });

  it('treats earlier days and completed meetings as past', () => {
    expect(isPastMatch(past)).toBe(true);
    expect(isPastMatch(match({ date: dayOffset(2), status: 'completed' }))).toBe(true);
    expect(isPastMatch(future)).toBe(false);
  });

  it('filters locally for upcoming and past and keeps everything otherwise', () => {
    const all = [future, past, undated];

    expect(filterScheduleMatches(all, 'upcoming').map((item) => item.id)).toEqual(['future']);
    expect(filterScheduleMatches(all, 'past').map((item) => item.id)).toEqual(['past']);
    expect(filterScheduleMatches(all, 'all')).toHaveLength(3);
    expect(filterScheduleMatches(all, 'custom')).toHaveLength(3);
  });

  it('finds the soonest upcoming meeting', () => {
    expect(findNextMatch([future, past, sameDayEarlier])?.id).toBe('soon');
    expect(findNextMatch([past, undated])).toBeNull();
  });
});
