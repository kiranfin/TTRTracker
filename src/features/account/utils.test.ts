import { extractToken } from './utils';

describe('extractToken', () => {
  it('returns a bare token trimmed', () => {
    expect(extractToken('  abc123  ')).toBe('abc123');
  });

  it('reads the token from a pasted deep link', () => {
    expect(extractToken('tttracker://reset-password?token=aX7%2B9f')).toBe('aX7+9f');
  });

  it('keeps a malformed escape as it is', () => {
    expect(extractToken('https://x.test/r?a=1&token=%E0%A4%A')).toBe('%E0%A4%A');
  });
});
