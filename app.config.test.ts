import config from './app.config';
import packageJson from './package.json';

describe('app config', () => {
  it('has the same version as package.json', () => {
    expect(config.expo.version).toBe(packageJson.version);
  });

  it('derives the Android version code from the version', () => {
    const [major, minor, patch] = packageJson.version.split('.').map(Number);

    expect(config.expo.android.versionCode).toBe(major * 1_000_000 + minor * 1_000 + patch);
  });
});
