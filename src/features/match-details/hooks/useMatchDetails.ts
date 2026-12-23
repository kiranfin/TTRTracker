import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import type { StartFollowInput } from '@/src/features/live-follow/api';
import { useI18n } from '@/src/i18n/I18nProvider';
import { FOLLOW_BEFORE_START_MS, getPollWindowEnd } from '@/src/utils/liveMeetings';
import { buildMatchRouteParams } from '../navigation';
import { getMatchProgress, getMatchTimeline } from '../progress';
import { getMeetingTiming } from '../timing';
import {
  addRunningScore,
  formatDateTime,
  formatLocation,
  formatPair,
  formatStatus,
  getMeetingClub,
  getParam,
  normalizeMeetingRows,
} from '../utils';
import { useMatchPreview } from './useMatchPreview';
import { useMatchShareAndCalendar } from './useMatchShareAndCalendar';
import { useMatchSideLinks } from './useMatchSideLinks';
import { useMeetingLive } from './useMeetingLive';

/** Everything the match report screen shows and does. Loading and polling live in `useMeetingLive`. */
export function useMatchDetails() {
  const { t } = useI18n();
  const params = useLocalSearchParams() as Record<string, string | string[] | undefined>;

  const meetingId = getParam(params.meetingId);

  const { meeting, freshness, loading, refreshing, refresh, error } = useMeetingLive(meetingId, t);
  const { isCompleted, startRaw, startMs, homeMatches, guestMatches, hasStarted } = getMeetingTiming(meeting);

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

  const location = formatLocation(meeting);
  const statusText = formatStatus(meeting, t);

  const { shareMatch, calendarEvent, addToCalendar } = useMatchShareAndCalendar({
    meeting,
    meetingId,
    homeTeam,
    awayTeam,
    mainScore,
    startText,
    startRaw,
    startMs,
    isCompleted,
    hasStarted,
    doubles,
    singles,
    location,
    t,
  });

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
