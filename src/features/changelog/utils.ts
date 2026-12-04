import Constants from 'expo-constants';

import { CHANGELOG } from './data';
import type { ChangelogRelease } from './types';

export function getAppVersion() {
  return Constants.expoConfig?.version ?? '';
}

// Datum des Builds aus app.config.js. Im Dev Build ohne Bedeutung, dort ändert es sich bei jedem Metro Start.
function getBuildDate() {
  const value = (Constants.expoConfig?.extra as { buildDate?: unknown } | undefined)?.buildDate;

  return typeof value === 'string' ? value : '';
}

// Datum, das bei einem Eintrag angezeigt wird. Ein eingetragenes Datum gewinnt immer. Fehlt es bei der installierten
// Version in einem Store oder Preview Build, ist die Version offensichtlich veröffentlicht, dann gilt der Build Tag.
// Leer heißt "In Arbeit".
export function getReleaseDate(release: ChangelogRelease, appVersion = getAppVersion()) {
  if (release.date) return release.date;
  if (__DEV__ || release.version !== appVersion) return '';

  return getBuildDate();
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
