import Constants from 'expo-constants';

import { CHANGELOG } from './data';
import type { ChangelogRelease } from './types';

export function getAppVersion() {
  return Constants.expoConfig?.version ?? '';
}

// Date of the build from app.config.js. Meaningless in the dev build, where it changes on every Metro start.
function getBuildDate() {
  const value = (Constants.expoConfig?.extra as { buildDate?: unknown } | undefined)?.buildDate;

  return typeof value === 'string' ? value : '';
}

// Date shown for an entry. An entered date always wins. If it is missing, every version up to the installed
// one counts as released and gets the build date, so it is new with every new build. Only the version in
// progress (newer than the build, or in the dev build the installed one itself) stays empty, meaning "In
// progress".
export function getReleaseDate(release: ChangelogRelease, appVersion = getAppVersion()) {
  if (release.date) return release.date;

  const comparison = compareVersions(release.version, appVersion);

  if (comparison > 0 || (comparison === 0 && __DEV__)) return '';

  return getBuildDate();
}

// Compares "1.2.3" number by number. Missing places count as 0.
export function compareVersions(a: string, b: string) {
  const left = a.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const right = b.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const length = Math.max(left.length, right.length);

  for (let index = 0; index < length; index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);

    if (diff !== 0) return diff;
  }

  return 0;
}

// Everything up to the installed version so a not yet released entry does not show up in the store build.
// In the dev build all entries are present, also the one for the next version.
export function getVisibleReleases(appVersion = getAppVersion()) {
  if (__DEV__ || !appVersion) return CHANGELOG;

  return CHANGELOG.filter((release) => compareVersions(release.version, appVersion) <= 0);
}

// What is new since the last seen version. Without a stored version (update from a version before the
// changelog) only the entry of the installed version, otherwise the whole history would pop up.
export function getUnseenReleases(lastSeen: string | null, appVersion = getAppVersion()): ChangelogRelease[] {
  if (!appVersion) return [];

  const upToCurrent = CHANGELOG.filter((release) => compareVersions(release.version, appVersion) <= 0);

  if (!lastSeen) return upToCurrent.filter((release) => release.version === appVersion);

  return upToCurrent.filter((release) => compareVersions(release.version, lastSeen) > 0);
}
