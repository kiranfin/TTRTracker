import { normalizeTeamKey } from './teamKey';

describe('normalizeTeamKey', () => {
  it('lower cases, trims and collapses whitespace', () => {
    expect(normalizeTeamKey('  TTV   Pleidelsheim  II ')).toBe('ttv pleidelsheim ii');
  });

  it('returns an empty key for a missing name', () => {
    expect(normalizeTeamKey(undefined)).toBe('');
  });
});
