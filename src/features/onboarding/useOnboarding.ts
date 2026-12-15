import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getAppVersion } from '@/src/features/changelog/utils';
import { useOnMyttConnected } from '@/src/features/mytt';
import { setLastSeenVersion } from '@/src/storage/changelog';
import { getMeClub, setMeClub } from '@/src/storage/meClub';
import { getMePlayerName, getMePlayerNuid, setMePlayerName, setMePlayerNuid } from '@/src/storage/mePlayer';
import { getLocalMyttCookie } from '@/src/storage/myttSession';
import { isOnboardingDone, markOnboardingDone } from '@/src/storage/onboarding';
import { useTheme } from '@/src/theme/ThemeProvider';
import type { NormalizedClub } from '@/src/types/tttracker';

export type OnboardingGateState = 'checking' | 'needed' | 'done';

// Decides at start whether the welcome page shows. Whoever already saved a profile or a club (existing install)
// or finished the onboarding does not see it.
// The tabs layout shows the welcome page itself and renders the stack only afterwards, so Home does not load in
// the background and starts fresh with the data just saved after the onboarding.
export function useOnboardingGate() {
  const [state, setState] = useState<OnboardingGateState>('checking');
  const complete = useCallback(() => setState('done'), []);

  useEffect(() => {
    let active = true;

    async function check() {
      const [done, nuid, club] = await Promise.all([isOnboardingDone(), getMePlayerNuid(), getMeClub()]);

      if (active) {
        setState(!done && !nuid && !club ? 'needed' : 'done');
      }
    }

    check().catch(() => {
      // If the storage cannot be read, the app goes on without the welcome page.
      if (active) setState('done');
    });

    return () => {
      active = false;
    };
  }, []);

  return { state, complete };
}

export function useOnboarding(onFinished: () => void) {
  const [playerName, setPlayerName] = useState<string | null>(null);
  const [hasPlayer, setHasPlayer] = useState(false);
  const [clubName, setClubName] = useState<string | null>(null);
  const [playerPickerOpen, setPlayerPickerOpen] = useState(false);
  const [clubPickerOpen, setClubPickerOpen] = useState(false);
  const [myttConnected, setMyttConnected] = useState(false);
  const { accent, setAccent } = useTheme();

  useEffect(() => {
    Promise.all([getMePlayerNuid(), getMePlayerName(), getMeClub(), getLocalMyttCookie()])
        .then(([nuid, name, club, cookie]) => {
          setHasPlayer(Boolean(nuid));
          setPlayerName(name);
          setClubName(club?.title ?? club?.clubName ?? null);
          setMyttConnected(Boolean(cookie));
        })
        .catch(() => undefined);
  }, []);

  // The login runs on the own myTischtennis page and returns here afterwards.
  useOnMyttConnected(useCallback(() => setMyttConnected(true), []));

  function connectMytt() {
    // Without back the login ends on "/", where the tabs layout shows the welcome page again.
    router.push({ pathname: '/mytt-connect', params: { returnTo: '/' } });
  }

  function selectAccent(color: string) {
    setAccent(color).catch(() => undefined);
  }

  // Every choice is saved at once, so it survives an abort.
  async function selectPlayer(nuid: string, name?: string) {
    await setMePlayerNuid(nuid);
    await setMePlayerName(name);
    setHasPlayer(true);
    setPlayerName(name?.trim() || null);
    setPlayerPickerOpen(false);
  }

  async function selectClub(club: NormalizedClub) {
    if (!club.organization || !club.clubNumber) return;

    await setMeClub({
      organization: club.organization,
      clubNumber: club.clubNumber,
      title: club.name,
      clubName: club.name,
      state: club.state,
    });

    setClubName(club.name);
    setClubPickerOpen(false);
  }

  async function finish() {
    // Fresh install: the current version counts as seen, otherwise "What's new" would show right after.
    await Promise.all([
      markOnboardingDone().catch(() => undefined),
      setLastSeenVersion(getAppVersion()).catch(() => undefined),
    ]);

    // Home mounts only now and loads the data just saved.
    onFinished();
  }

  return {
    hasPlayer,
    playerName,
    clubName,
    playerPickerOpen,
    setPlayerPickerOpen,
    clubPickerOpen,
    setClubPickerOpen,
    selectPlayer,
    selectClub,
    myttConnected,
    connectMytt,
    accent,
    selectAccent,
    finish,
  };
}
