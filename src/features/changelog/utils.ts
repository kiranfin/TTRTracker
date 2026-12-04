import Constants from 'expo-constants';

import { CHANGELOG } from './data';
import type { ChangelogRelease } from './types';

export function getAppVersion() {
  return Constants.expoConfig?.version ?? '';
}

// Vergleicht "1.2.3" zahlenweise. Fehlende Stellen zählen als 0.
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

// Alles bis zur installierten Version, damit ein noch unveröffentlichter Eintrag im Store Build nicht auftaucht.
// Im Dev Build stehen alle Einträge, auch der für die nächste Version.
export function getVisibleReleases(appVersion = getAppVersion()) {
  if (__DEV__ || !appVersion) return CHANGELOG;

  return CHANGELOG.filter((release) => compareVersions(release.version, appVersion) <= 0);
}

// Was seit der zuletzt gesehenen Version neu ist. Ohne gespeicherte Version (Update von einer Version vor dem
// Changelog) nur der Eintrag der installierten Version, sonst würde die ganze Historie aufpoppen.
export function getUnseenReleases(lastSeen: string | null, appVersion = getAppVersion()): ChangelogRelease[] {
  if (!appVersion) return [];

  const upToCurrent = CHANGELOG.filter((release) => compareVersions(release.version, appVersion) <= 0);

  if (!lastSeen) return upToCurrent.filter((release) => release.version === appVersion);

  return upToCurrent.filter((release) => compareVersions(release.version, lastSeen) > 0);
}
