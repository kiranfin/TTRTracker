import { splitScore } from './score';

describe('splitScore', () => {
  it('splits a result into both numbers', () => {
    expect(splitScore('3:1')).toEqual({ home: '3', guest: '1' });
    expect(splitScore(' 10 : 9 ')).toEqual({ home: '10', guest: '9' });
  });

  it('is null for anything that is not a pair', () => {
    expect(splitScore('-')).toBeNull();
    expect(splitScore('w.o.')).toBeNull();
  });
});
