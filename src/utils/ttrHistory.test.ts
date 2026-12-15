import { getPlayerHistoryData } from './ttrHistory';

describe('getPlayerHistoryData', () => {
  it('unwraps a data envelope', () => {
    expect(getPlayerHistoryData({ data: { events: [] } })).toEqual({ events: [] });
  });

  it('accepts a bare record', () => {
    expect(getPlayerHistoryData({ events: [] })).toEqual({ events: [] });
  });

  it('returns null for anything else', () => {
    expect(getPlayerHistoryData(undefined)).toBeNull();
    expect(getPlayerHistoryData([])).toBeNull();
  });
});
