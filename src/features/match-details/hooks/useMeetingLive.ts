import { useCallback, useEffect, useRef, useState } from 'react';

import { invalidateApiCache } from '@/src/api/client';
import { setLiveActivity } from '@/src/api/debugStats';
import { getPauseUntilFromError, isLivePaused } from '@/src/api/livePause';
import { ttApi } from '@/src/api/tttracker';
import { useLivePolling } from '@/src/hooks/useLivePolling';
import type { useI18n } from '@/src/i18n/I18nProvider';
import { describeApiError } from '@/src/utils/apiErrors';
import { devOr } from '@/src/utils/errorText';
import { deviceLivePollDelay, getPollWindowEnd } from '@/src/utils/liveMeetings';
import { getResponseFreshness, type Freshness } from '@/src/utils/staleness';
import { getMeetingTiming } from '../timing';
import type { MeetingDetails } from '../types';
import { unwrapMeetingResponse } from '../utils';

// While the meeting runs or is about to start, the page fetches the score from myTischtennis itself (like the
// notification, see myttLive), paced by deviceLivePollDelay. If that fails, the score comes from the backend.
const POLL_MS = deviceLivePollDelay(1, null);
// Fallback to the backend: the cached score may be at most this old.
const POLL_MAX_AGE_MS = 25 * 1000;
// How long before the start the page begins to check. How long it keeps checking after the start (without a
// reported end) is decided by getPollWindowEnd: long with a score, only about 90 minutes without one.
const POLL_BEFORE_START_MS = 15 * 60 * 1000;

/**
 * Loads the meeting report and keeps it fresh while the meeting runs or is about to start. Pull to refresh
 * really reloads (straight from myTischtennis if the meeting may be live, else from the backend).
 */
export function useMeetingLive(meetingId: string | undefined, t: ReturnType<typeof useI18n>['t']) {
  const [meeting, setMeeting] = useState<MeetingDetails | null>(null);
  const [freshness, setFreshness] = useState<Freshness | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  // After a 429, do not poll silently until then
  const pausedUntilRef = useRef(0);
  // Gap to the next fetch (grows when the quota is low)
  const nextPollRef = useRef(POLL_MS);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  // A running meeting comes straight from myTischtennis. If that fails (quota, network, web), the score comes
  // from the backend. A pause of the device is not an error of the page.
  const fetchLive = useCallback(async (id: string) => {
    try {
      const response = await ttApi.getMeetingLiveFromDevice(id);

      nextPollRef.current = deviceLivePollDelay(1, response.quotaRemaining);

      return response;
    } catch {
      nextPollRef.current = POLL_MS;

      return ttApi.getMeetingLive(id, { maxAgeMs: POLL_MAX_AGE_MS });
    }
  }, []);

  // silent: the current data stays, with no loading indicator and no error message (polling, pull to refresh).
  // If that fails, the page keeps showing the last score. live: straight from myTischtennis.
  const loadMeeting = useCallback(
    async (options: { silent?: boolean; maxAgeMs?: number; live?: boolean } = {}) => {
      const { silent = false, maxAgeMs, live = false } = options;

      if (!meetingId) {
        setLoading(false);
        setError(t('match.meetingIdMissing'));
        return;
      }

      if (!silent) {
        setLoading(true);
        setError(null);
      }

      try {
        const response = live
          ? await fetchLive(meetingId)
          : await ttApi.getMeetingLive(meetingId, maxAgeMs ? { maxAgeMs } : undefined);
        const nextMeeting = unwrapMeetingResponse(response);

        if (!nextMeeting) {
          throw new Error(devOr(t, 'match.unexpectedFormat', 'errors.loadFailed'));
        }

        if (mounted.current) {
          setMeeting(nextMeeting);
          setFreshness(getResponseFreshness(response));
          setError(null);
        }
      } catch (loadError) {
        const pauseUntil = getPauseUntilFromError(loadError);

        if (pauseUntil) pausedUntilRef.current = Math.max(pausedUntilRef.current, pauseUntil);

        if (mounted.current && !silent) {
          setMeeting(null);
          setError(describeApiError(loadError, t, 'match.liveLoadError'));
        }
      } finally {
        if (mounted.current && !silent) {
          setLoading(false);
        }
      }
    },
    [meetingId, t, fetchLive],
  );

  useEffect(() => {
    loadMeeting().catch(() => undefined);
  }, [loadMeeting]);

  const { isCompleted, startMs, hasStarted } = getMeetingTiming(meeting);

  // A finished report no longer changes. Otherwise polling runs as long as the start is not long ago (only 90
  // minutes without a score, pull to refresh still works). When it really fetches is decided by pollMeeting
  // (only shortly before the start), so the page need not re-render every minute to notice the start.
  const shouldPoll =
    Boolean(meeting) && !isCompleted && (startMs === null || Date.now() <= getPollWindowEnd(startMs, hasStarted));
  // Is the meeting running or about to start? Then the direct fetch from myTischtennis is worth it.
  const isLiveWindow =
    shouldPoll && (Boolean(meeting?.live) || hasStarted || startMs === null || Date.now() >= startMs - POLL_BEFORE_START_MS);

  const mayBeLiveRef = useRef(false);

  useEffect(() => {
    mayBeLiveRef.current = isLiveWindow;
  }, [isLiveWindow]);

  const refresh = useCallback(async () => {
    setRefreshing(true);

    try {
      await invalidateApiCache('/api/meetings');
      await loadMeeting({ silent: true, live: mayBeLiveRef.current });
    } finally {
      if (mounted.current) {
        setRefreshing(false);
      }
    }
  }, [loadMeeting]);

  const pollMeeting = async () => {
    // While the backend is paused, only the device fetches; while the device is paused, fetchLive falls back to the backend.
    if (!isLiveWindow || isLivePaused(pausedUntilRef.current)) return;

    setLiveActivity('match', 1);
    await loadMeeting({ silent: true, live: true }).catch(() => undefined);
  };

  useEffect(() => () => setLiveActivity('match', 0), []);

  useLivePolling(pollMeeting, { enabled: shouldPoll, intervalMs: POLL_MS, getDelayMs: () => nextPollRef.current });

  // When a running meeting opens, fetch the fresh score at once, not only after the first gap. The first score
  // comes from the cache or the backend and can be a few minutes old.
  const openedLive = useRef(false);

  useEffect(() => {
    if (!isLiveWindow || openedLive.current) return;

    openedLive.current = true;
    loadMeeting({ silent: true, live: true }).catch(() => undefined);
  }, [isLiveWindow, loadMeeting]);

  return { meeting, freshness, loading, refreshing, refresh, error };
}
