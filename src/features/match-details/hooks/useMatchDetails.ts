import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Share } from 'react-native';
import { appAlert } from '@/src/components/AppDialog';

import { invalidateApiCache } from '@/src/api/client';
import { setLiveActivity } from '@/src/api/debugStats';
import { getPauseUntilFromError, isLivePaused } from '@/src/api/livePause';
import { ttApi } from '@/src/api/tttracker';
import { useLivePolling } from '@/src/hooks/useLivePolling';
import { useI18n } from '@/src/i18n/I18nProvider';
import { describeApiError } from '@/src/utils/apiErrors';
import { getResponseFreshness, type Freshness } from '@/src/utils/staleness';
import type { MeetingDetails } from '../types';
import { useMatchPreview } from './useMatchPreview';
import { useMatchSideLinks } from './useMatchSideLinks';
import { addRunningScore, formatDateTime, formatLocation, formatPair, formatStatus, getMeetingClub, getParam, normalizeMeetingRows, toNumber, unwrapMeetingResponse } from '../utils';
import { splitLocalDateTime } from '@/src/utils/dates';
import { addMatchToCalendar } from '@/src/features/calendar/addSingle';
import { buildMatchEvent } from '@/src/features/calendar/event';
import { deviceLivePollDelay, FOLLOW_BEFORE_START_MS, getPollWindowEnd } from '@/src/utils/liveMeetings';
import type { StartFollowInput } from '@/src/features/live-follow/api';
import { buildMatchRouteParams } from '../navigation';
import { getMatchProgress, getMatchTimeline } from '../progress';
import { devOr } from '@/src/utils/errorText';
import { buildShareUrl, withShareLink } from '@/src/utils/shareLinks';

// While the meeting runs or is about to start, the page fetches the score from myTischtennis itself (like the
// notification, see myttLive), paced by deviceLivePollDelay. If that fails, the score comes from the backend.
const POLL_MS = deviceLivePollDelay(1, null);
// Fallback to the backend: the cached score may be at most this old.
const POLL_MAX_AGE_MS = 25 * 1000;
// How long before the start the page begins to check. How long it keeps checking after the start (without a
// reported end) is decided by getPollWindowEnd: long with a score, only about 90 minutes without one.
const POLL_BEFORE_START_MS = 15 * 60 * 1000;

export function useMatchDetails() {
  const { t } = useI18n();
  const params = useLocalSearchParams() as Record<string, string | string[] | undefined>;

  const meetingId = getParam(params.meetingId);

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
  const fetchLive = useCallback(
      async (id: string) => {
        try {
          const response = await ttApi.getMeetingLiveFromDevice(id);

          nextPollRef.current = deviceLivePollDelay(1, response.quotaRemaining);

          return response;
        } catch {
          nextPollRef.current = POLL_MS;

          return ttApi.getMeetingLive(id, { maxAgeMs: POLL_MAX_AGE_MS });
        }
      },
      [],
  );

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

  // Pull to refresh really reloads: straight from myTischtennis if the meeting may be live, else from the backend
  // (not from the cache).
  const mayBeLiveRef = useRef(false);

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

  const isCompleted = Boolean(meeting?.is_completed || meeting?.is_meeting_complete);
  // start_date and scheduled are UTC timestamps, Date.parse reads them directly.
  const startRaw = meeting?.start_date ?? meeting?.scheduled;
  const parsedStart = startRaw ? Date.parse(startRaw) : Number.NaN;
  const startMs = Number.isFinite(parsedStart) ? parsedStart : null;

  const lines = useMemo(() => normalizeMeetingRows(meeting, t), [meeting, t]);

  // Doubles are played first, so the running score counts across both groups
  const { doubles, singles } = useMemo(() => {
    const doubleRows = lines.filter((line) => line.type === 'double');
    const singleRows = lines.filter((line) => line.type !== 'double');
    const scored = addRunningScore([...doubleRows, ...singleRows]);

    return {
      doubles: scored.slice(0, doubleRows.length),
      singles: scored.slice(doubleRows.length),
    };
  }, [lines]);

  const homeTeam = meeting?.team_home ?? getParam(params.homeTeam) ?? t('match.home');
  const awayTeam = meeting?.team_guest ?? getParam(params.awayTeam) ?? getParam(params.guestTeam) ?? t('match.away');

  const homeMatches = toNumber(meeting?.matches_home);
  const guestMatches = toNumber(meeting?.matches_guest);

  // Meetings not played yet report 0:0, where "vs" belongs and not a result.
  const hasStarted =
      Boolean(meeting?.live || meeting?.is_completed || meeting?.is_meeting_complete) ||
      (homeMatches ?? 0) + (guestMatches ?? 0) > 0;

  // A finished report no longer changes. Otherwise polling runs as long as the start is not long ago (only 90
  // minutes without a score, pull to refresh still works). When it really fetches is decided by pollMeeting
  // (only shortly before the start), so the page need not re-render every minute to notice the start.
  const shouldPoll = Boolean(meeting) && !isCompleted && (startMs === null || Date.now() <= getPollWindowEnd(startMs, hasStarted));
  // Is the meeting running or about to start? Then the direct fetch from myTischtennis is worth it.
  const isLiveWindow =
      shouldPoll && (Boolean(meeting?.live) || hasStarted || startMs === null || Date.now() >= startMs - POLL_BEFORE_START_MS);

  useEffect(() => {
    mayBeLiveRef.current = isLiveWindow;
  }, [isLiveWindow]);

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

  const mainScore =
      hasStarted && homeMatches !== undefined && guestMatches !== undefined
          ? `${homeMatches}:${guestMatches}`
          : 'vs';

  // Sets and balls of the whole meeting, shown as the stat strip of the scoreboard
  const summaryStats = [
    { label: t('match.sets'), value: formatPair(meeting?.sets_home, meeting?.sets_guest) },
    { label: t('match.balls'), value: formatPair(meeting?.games_home, meeting?.games_guest) },
  ].filter((stat): stat is { label: string; value: string } => stat.value !== null);

  const isLive = Boolean(meeting?.live);
  const progress = getMatchProgress(lines, isLive);
  const timeline = useMemo(() => getMatchTimeline([...doubles, ...singles], isLive), [doubles, singles, isLive]);

  const homeWon = homeMatches !== undefined && guestMatches !== undefined && homeMatches > guestMatches;
  const awayWon = homeMatches !== undefined && guestMatches !== undefined && guestMatches > homeMatches;

  const homeClub = getMeetingClub(meeting, 'home');
  const awayClub = getMeetingClub(meeting, 'away');

  const { homeTeamId, awayTeamId, leagueContext, homeTeamLink, awayTeamLink, openTeam } = useMatchSideLinks({
    meeting,
    homeTeam,
    awayTeam,
    homeClub,
    awayClub,
  });

  const preview = useMatchPreview({
    enabled: Boolean(meeting) && !hasStarted,
    homeTeamId,
    awayTeamId,
    homeTeam,
    awayTeam,
  });

  const startText = formatDateTime(meeting?.start_date ?? meeting?.scheduled);

  // "Follow live" is offered from one hour before the start, as long as the meeting is not finished and can still run.
  // Always in the debug build, to test the notification without a running match (preview, final score).
  const canFollow =
      Boolean(meeting) &&
      (__DEV__ ||
          (!isCompleted &&
              (startMs === null || (Date.now() >= startMs - FOLLOW_BEFORE_START_MS && Date.now() <= getPollWindowEnd(startMs, hasStarted)))));

  const followInput: StartFollowInput | null =
      meetingId && meeting
          ? {
            meetingId,
            routeParams: buildMatchRouteParams(
                { id: meetingId, homeTeam, awayTeam, homeTeamId, awayTeamId },
                leagueContext ?? {},
            ),
            homeTeam,
            awayTeam,
            startMs,
            homeClub,
            awayClub,
          }
          : null;

  // Share as text with a link to the backend page (which leads into the app or the store). For a finished
  // meeting the single matches are added as lines.
  function shareMatch() {
    const head = t('share.match', { home: homeTeam, score: mainScore, away: awayTeam });
    const details = [meeting?.group_name, startText].filter(Boolean).join(', ');

    const partieLines = isCompleted
        ? [...doubles, ...singles]
            .filter((row) => row.result !== '-')
            .map((row) =>
                t('share.matchLine', {
                  home: row.homePlayers.map((player) => player.name).join(' / '),
                  away: row.awayPlayers.map((player) => player.name).join(' / '),
                  result: row.result,
                }),
            )
        : [];

    const text = [details ? `${head}, ${details}` : head, ...partieLines].join('\n');
    const url = meetingId
        ? buildShareUrl('match', meetingId, {
            h: homeTeam,
            a: awayTeam,
            s: mainScore === 'vs' ? undefined : mainScore,
            l: meeting?.group_name,
            d: startText,
          })
        : null;

    Share.share({ message: withShareLink(text, url) }).catch(() => undefined);
  }

  const location = formatLocation(meeting);

  // Calendar event, only for a meeting that is still ahead
  const startParts = splitLocalDateTime(startRaw);
  const calendarEvent =
      meeting && !isCompleted && !hasStarted && startMs !== null && startMs > Date.now()
          ? buildMatchEvent(
              {
                meetingId,
                homeTeam,
                awayTeam,
                date: startParts.date,
                time: startParts.time,
                location: location?.text,
                league: meeting.group_name ?? undefined,
              },
              t,
          )
          : null;

  async function addToCalendar() {
    if (calendarEvent && (await addMatchToCalendar(calendarEvent)) === 'failed') appAlert(t('calendar.unavailable'));
  }
  const statusText = formatStatus(meeting, t);

  return {
    meeting,
    freshness,
    loading,
    refreshing,
    refresh,
    error,
    meetingId,
    preview,
    lines,
    singles,
    doubles,
    homeTeam,
    awayTeam,
    mainScore,
    showLineup: hasStarted,
    homeWon,
    awayWon,
    homeTeamLink,
    awayTeamLink,
    homeClub,
    awayClub,
    openTeam,
    summaryStats,
    isLive,
    progress,
    timeline,
    shareMatch,
    calendarEvent,
    addToCalendar,
    startText,
    location,
    statusText,
    canFollow,
    followInput,
    autoFollow: getParam(params.follow) === '1',
  };
}
