import { useCallback, useEffect, useState } from 'react';

import { getLastSeenVersion, setLastSeenVersion } from '@/src/storage/changelog';
import { CHANGELOG } from './data';
import type { ChangelogRelease } from './types';
import { getAppVersion, getUnseenReleases } from './utils';

// Aus dem Debug Sheet lässt sich das Fenster von Hand öffnen, ohne die Version zu ändern.
type Listener = (releases: ChangelogRelease[]) => void;
const listeners = new Set<Listener>();

export function showWhatsNewNow() {
  const latest = CHANGELOG[0];

  if (!latest) return;

  listeners.forEach((listener) => listener([latest]));
}

// Zeigt nach einem Update einmal, was neu ist. Bei einer frischen Installation merkt sich das Onboarding die
// Version schon beim Abschluss, dann kommt hier nichts.
export function useWhatsNew() {
  const [releases, setReleases] = useState<ChangelogRelease[]>([]);

  useEffect(() => {
    let active = true;
    const appVersion = getAppVersion();

    async function check() {
      const lastSeen = await getLastSeenVersion();

      if (!active || lastSeen === appVersion) return;

      const unseen = getUnseenReleases(lastSeen, appVersion);

      if (unseen.length === 0) {
        // Versionssprung ohne Eintrag: still merken, damit beim nächsten Eintrag nicht alles nachkommt.
        await setLastSeenVersion(appVersion);

        return;
      }

      setReleases(unseen);
    }

    check().catch(() => undefined);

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
