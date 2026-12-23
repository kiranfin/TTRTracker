import { getDefaultSeasonDateRange, parseMatchDate, startOfDay } from './dates';

describe('season and match dates', () => {
  it('parses ISO and German match dates to the same day', () => {
    expect(parseMatchDate('2026-10-18')?.getTime()).toBe(parseMatchDate('18.10.2026')?.getTime());
  });

  it('returns undefined for empty or invalid dates', () => {
    expect(parseMatchDate('')).toBeUndefined();
    expect(parseMatchDate('nonsense')).toBeUndefined();
  });

  it('startOfDay clears the time', () => {
    const day = startOfDay(new Date(2026, 9, 18, 19, 30));
    expect(day.getHours()).toBe(0);
    expect(day.getMinutes()).toBe(0);
  });

  it('maps a backend season to its date range', () => {
    expect(getDefaultSeasonDateRange('26--27')).toEqual({ dateStart: '2026-07-01', dateEnd: '2027-06-30' });
    expect(getDefaultSeasonDateRange('bad')).toEqual({ dateStart: '', dateEnd: '' });
  });
});
