import { formatRank, getRankColumnWidth, RANK_COLUMN_MIN_WIDTH } from './utils';

describe('formatRank', () => {
  it('groups thousands by language', () => {
    expect(formatRank(12345, 'de')).toBe('12.345');
    expect(formatRank(12345, 'en')).toBe('12,345');
    expect(formatRank(null, 'de')).toBe('–');
  });
});

describe('getRankColumnWidth', () => {
  it('keeps the narrow column for short ranks', () => {
    expect(getRankColumnWidth([1, 2, 300], 'de')).toBe(RANK_COLUMN_MIN_WIDTH);
    expect(getRankColumnWidth([], 'de')).toBe(RANK_COLUMN_MIN_WIDTH);
  });

  it('grows with the longest rank, so it is never cut off', () => {
    expect(getRankColumnWidth([5, 12345], 'de')).toBeGreaterThan(getRankColumnWidth([5, 1234], 'de'));
    expect(getRankColumnWidth([123456], 'de')).toBeGreaterThan(RANK_COLUMN_MIN_WIDTH);
  });
});
