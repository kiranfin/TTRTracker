import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getLiveUpdatesAllowed, getSamsungNowBarMode, type SamsungNowBarMode } from './api';
import { getFollows, subscribeFollows } from './storage';

/** Which meetings are currently followed (list of the app, updates on every change). */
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

/** Is this meeting currently followed, and how many are there in total? */
export function useFollowState(meetingId: string | undefined) {
  const ids = useFollowedMeetings();

  return { following: Boolean(meetingId) && ids.includes(meetingId as string), count: ids.length };
}

/**
 * May live updates be shown (Android 16)? null if the question does not apply. Rereads when the app comes
 * back to the foreground, e.g. after a visit to the system settings.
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

/** How the Now Bar comes about on Samsung. Reread when the user comes back from the settings. */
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
