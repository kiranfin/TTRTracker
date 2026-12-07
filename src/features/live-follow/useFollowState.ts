import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getLiveUpdatesAllowed, getSamsungNowBarMode, type SamsungNowBarMode } from './api';
import { getFollows, subscribeFollows } from './storage';

/** Welche Begegnungen gerade verfolgt werden (Liste der App, aktualisiert sich bei jeder Änderung). */
export function useFollowedMeetings() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;

    const load = () => {
      getFollows()
        .then((follows) => {
          if (active) setIds(follows.map((follow) => follow.meetingId));
        })
        .catch(() => undefined);
    };

    load();

    const unsubscribe = subscribeFollows(load);

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return ids;
}

/** Wird diese Begegnung gerade verfolgt, und wie viele sind es insgesamt? */
export function useFollowState(meetingId: string | undefined) {
  const ids = useFollowedMeetings();

  return { following: Boolean(meetingId) && ids.includes(meetingId as string), count: ids.length };
}

/**
 * Dürfen Live Updates gezeigt werden (Android 16)? null, wenn die Frage nicht gilt. Liest neu, wenn die App
 * wieder in den Vordergrund kommt, z. B. nach einem Besuch der Systemeinstellungen.
 */
export function useLiveUpdatesAllowed() {
  const [allowed, setAllowed] = useState<boolean | null>(getLiveUpdatesAllowed);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setAllowed(getLiveUpdatesAllowed());
    });

    return () => subscription.remove();
  }, []);

  return allowed;
}

/** Wie die Now Bar auf Samsung zustande kommt. Neu gelesen, wenn der Nutzer aus den Einstellungen zurückkommt. */
export function useSamsungNowBarMode() {
  const [mode, setMode] = useState<SamsungNowBarMode>(getSamsungNowBarMode);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setMode(getSamsungNowBarMode());
    });

    return () => subscription.remove();
  }, []);

  return mode;
}
