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

// Auswahl auf der Willkommensseite. Die volle Palette mit Farbrad bleibt in den Einstellungen.
export const onboardingAccentSwatches = [
  '#2563eb',
  '#4f46e5',
  '#7c3aed',
  '#db2777',
  '#dc2626',
  '#ea580c',
  '#16a34a',
  '#0d9488',
];

export type OnboardingGateState = 'checking' | 'needed' | 'done';

// Entscheidet beim Start, ob die Willkommensseite kommt. Wer schon ein Profil oder einen Verein gespeichert hat
// (bestehende Installation) oder das Onboarding abgeschlossen hat, sieht sie nicht.
// Das Tabs Layout zeigt die Willkommensseite selbst an und rendert den Stack erst danach, so lädt Home nicht
// schon im Hintergrund und startet nach dem Abschluss frisch mit den gerade gespeicherten Daten.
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
      // Kann der Speicher nicht gelesen werden, geht es ohne Willkommensseite weiter.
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

  // Der Login läuft auf der eigenen myTischtennis Seite und kommt danach hierher zurück.
  useOnMyttConnected(useCallback(() => setMyttConnected(true), []));

  function connectMytt() {
    // Ohne Zurück landet der Login auf "/", dort zeigt das Tabs Layout die Willkommensseite wieder.
    router.push({ pathname: '/mytt-connect', params: { returnTo: '/' } });
  }

  function selectAccent(color: string) {
    setAccent(color).catch(() => undefined);
  }

  // Jede Auswahl wird sofort gespeichert, damit sie auch bei einem Abbruch erhalten bleibt.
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
    // Frische Installation: die aktuelle Version gilt als gesehen, sonst käme gleich danach "Was ist neu".
    await Promise.all([
      markOnboardingDone().catch(() => undefined),
      setLastSeenVersion(getAppVersion()).catch(() => undefined),
    ]);

    // Home wird erst jetzt gemountet und lädt die gerade gespeicherten Daten.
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
