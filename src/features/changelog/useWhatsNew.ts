import { useCallback, useEffect, useState } from 'react';

import { getLastSeenVersion, setLastSeenVersion } from '@/src/storage/changelog';
import { CHANGELOG } from './data';
import type { ChangelogRelease } from './types';
import { compareVersions, getAppVersion, getUnseenReleases } from './utils';

// The debug sheet triggers the window through resetWhatsNew.
type Listener = (releases: ChangelogRelease[]) => void;
const listeners = new Set<Listener>();

function emit(releases: ChangelogRelease[]) {
  listeners.forEach((listener) => listener(releases));
}

// Same route as at app start: what is new since the seen version. A version jump without an entry is remembered
// silently, so the next entry does not bring everything along.
async function loadUnseen(appVersion: string) {
  const lastSeen = await getLastSeenVersion();

  if (lastSeen === appVersion) return [];

  const unseen = getUnseenReleases(lastSeen, appVersion);

  if (unseen.length === 0) await setLastSeenVersion(appVersion);

  return unseen;
}

// Debug: pretends to come from the previous version. The window then runs through the real start route and
// comes back at the next app start as long as it was not closed.
export async function resetWhatsNew() {
  const appVersion = getAppVersion();
  const previous = CHANGELOG.find((release) => compareVersions(release.version, appVersion) < 0);

  await setLastSeenVersion(previous?.version ?? '0.0.0');
  emit(await loadUnseen(appVersion));
}

// Shows once after an update what is new. On a fresh install the onboarding remembers the version when it
// finishes, so nothing shows here.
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
