import { getBestValueRemaining, getQttrGap } from './figures';

describe('getQttrGap', () => {
  it('says how far the Q-TTR is below or above the TTR', () => {
    expect(getQttrGap(1587, 1579)).toEqual({ kind: 'below', points: 8 });
    expect(getQttrGap(1587, 1590)).toEqual({ kind: 'above', points: 3 });
  });

  it('treats a gap that rounds to zero as equal', () => {
    expect(getQttrGap(1587, 1587.3)).toEqual({ kind: 'equal', points: 0 });
  });
});

describe('getBestValueRemaining', () => {
  it('counts the points to the best value and stops at zero', () => {
    expect(getBestValueRemaining(1587, 1612)).toBe(25);
    expect(getBestValueRemaining(1612, 1612)).toBe(0);
    expect(getBestValueRemaining(1620, 1612)).toBe(0);
  });
});
