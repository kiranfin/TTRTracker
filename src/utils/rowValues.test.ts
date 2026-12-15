import { pickString, toNumber, valueToString } from './rowValues';

describe('rowValues', () => {
  it('valueToString drops empty values', () => {
    expect(valueToString(undefined)).toBeUndefined();
    expect(valueToString(null)).toBeUndefined();
    expect(valueToString('')).toBeUndefined();
    expect(valueToString(0)).toBe('0');
  });

  it('pickString returns the first non-empty key', () => {
    expect(pickString({ a: '', b: 'x', c: 'y' }, ['a', 'b', 'c'])).toBe('x');
    expect(pickString({}, ['a'])).toBeUndefined();
  });

  it('toNumber only accepts finite numbers', () => {
    expect(toNumber('12')).toBe(12);
    expect(toNumber('abc')).toBeUndefined();
    expect(toNumber(Infinity)).toBeUndefined();
  });
});
