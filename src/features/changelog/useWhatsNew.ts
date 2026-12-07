import { useCallback, useEffect, useState } from 'react';

import { getLastSeenVersion, setLastSeenVersion } from '@/src/storage/changelog';
import { CHANGELOG } from './data';
import type { ChangelogRelease } from './types';
import { compareVersions, getAppVersion, getUnseenReleases } from './utils';

// Das Debug Sheet stößt das Fenster über resetWhatsNew an.
type Listener = (releases: ChangelogRelease[]) => void;
const listeners = new Set<Listener>();

function emit(releases: ChangelogRelease[]) {
  listeners.forEach((listener) => listener(releases));
}

// Gleicher Weg wie beim App Start: was ist seit der gesehenen Version neu. Ein Versionssprung ohne Eintrag wird
// still gemerkt, damit beim nächsten Eintrag nicht alles nachkommt.
async function loadUnseen(appVersion: string) {
  const lastSeen = await getLastSeenVersion();

  if (lastSeen === appVersion) return [];

  const unseen = getUnseenReleases(lastSeen, appVersion);

  if (unseen.length === 0) await setLastSeenVersion(appVersion);

  return unseen;
}

// Debug: tut so, als käme man gerade von der vorigen Version. Das Fenster läuft dann über den echten Startweg und
// kommt auch beim nächsten App Start wieder, solange es nicht geschlossen wurde.
export async function resetWhatsNew() {
  const appVersion = getAppVersion();
  const previous = CHANGELOG.find((release) => compareVersions(release.version, appVersion) < 0);

  await setLastSeenVersion(previous?.version ?? '0.0.0');
  emit(await loadUnseen(appVersion));
}

// Zeigt nach einem Update einmal, was neu ist. Bei einer frischen Installation merkt sich das Onboarding die
// Version schon beim Abschluss, dann kommt hier nichts.
export function useWhatsNew() {
  const [releases, setReleases] = useState<ChangelogRelease[]>([]);

  useEffect(() => {
    let active = true;

    loadUnseen(getAppVersion())
        .then((unseen) => {
          if (active && unseen.length > 0) setReleases(unseen);
        })
        .catch(() => undefined);

    const listener: Listener = (next) => setReleases(next);
    listeners.add(listener);

    return () => {
      active = false;
      listeners.delete(listener);
    };
  }, []);

  const dismiss = useCallback(() => {
    setReleases([]);
    setLastSeenVersion(getAppVersion()).catch(() => undefined);
  }, []);

  return { releases, visible: releases.length > 0, dismiss };
}
