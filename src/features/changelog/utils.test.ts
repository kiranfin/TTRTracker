import { compareVersions, getReleaseDate } from './utils';

const BUILD_DATE = '2026-12-20';

jest.mock('expo-constants', () => ({
  expoConfig: { version: '1.1.1', extra: { buildDate: '2026-12-20' } },
}));

describe('compareVersions', () => {
  it('compares each part as a number, not as text', () => {
    expect(compareVersions('1.0.10', '1.0.9')).toBeGreaterThan(0);
    expect(compareVersions('0.9.0', '1.0.0')).toBeLessThan(0);
  });

  it('treats missing parts as 0', () => {
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
  });
});

describe('getReleaseDate', () => {
  const originalDev = __DEV__;

  afterEach(() => {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = originalDev;
  });

  function setDev(value: boolean) {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = value;
  }

  it('prefers the entered date', () => {
    setDev(false);

    expect(getReleaseDate({ version: '1.0.0', date: '2026-12-04', items: [] }, '1.1.1')).toBe('2026-12-04');
  });

  it('gives every undated version up to the installed one the build date in a store build', () => {
    setDev(false);

    expect(getReleaseDate({ version: '1.1.1', date: '', items: [] }, '1.1.1')).toBe(BUILD_DATE);
    expect(getReleaseDate({ version: '1.1.0', date: '', items: [] }, '1.1.1')).toBe(BUILD_DATE);
  });

  it('leaves a version newer than the build empty', () => {
    setDev(false);

    expect(getReleaseDate({ version: '1.2.0', date: '', items: [] }, '1.1.1')).toBe('');
  });

  it('keeps the installed version in progress in a dev build, older ones get the build date', () => {
    setDev(true);

    expect(getReleaseDate({ version: '1.1.1', date: '', items: [] }, '1.1.1')).toBe('');
    expect(getReleaseDate({ version: '1.1.0', date: '', items: [] }, '1.1.1')).toBe(BUILD_DATE);
  });
});
