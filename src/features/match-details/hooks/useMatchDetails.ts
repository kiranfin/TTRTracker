import { router, useLocalSearchParams } from 'expo-router';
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
import { normalizeTeams } from '@/src/utils/normalizers';
import { getResponseFreshness, type Freshness } from '@/src/utils/staleness';
import { openClub } from '../../club-details/navigation';
import type { MatchSideLink, MeetingDetails, TeamLinkContext } from '../types';
import { useMatchPreview } from './useMatchPreview';
import { addRunningScore, formatDateTime, formatLabeledPair, formatLocation, formatStatus, getMeetingClub, getMeetingLeague, getParam, normalizeMeetingRows, toIdString, toNumber, unwrapMeetingResponse } from '../utils';
import { getCurrentSeason, splitLocalDateTime } from '@/src/utils/dates';
import { addMatchToCalendar } from '@/src/features/calendar/addSingle';
import { buildMatchEvent } from '@/src/features/calendar/event';
import { deviceLivePollDelay, FOLLOW_BEFORE_START_MS, getPollWindowEnd } from '@/src/utils/liveMeetings';
import type { StartFollowInput } from '@/src/features/live-follow/api';
import { buildMatchRouteParams } from '../navigation';
import { devOr } from '@/src/utils/errorText';
import { buildShareUrl, withShareLink } from '@/src/utils/shareLinks';

// Solange die Begegnung läuft oder gleich beginnt, holt die Seite den Stand selbst bei myTischtennis (wie die
// Benachrichtigung, siehe myttLive), im Takt von deviceLivePollDelay. Geht das nicht, kommt er vom Backend.
const POLL_MS = deviceLivePollDelay(1, null);
// Rückfall aufs Backend: der Stand auf dem Gerät darf höchstens so alt sein.
const POLL_MAX_AGE_MS = 25 * 1000;
// Ab wann vor dem Beginn nachgesehen wird. Wie lange danach (ohne gemeldetes Ende), bestimmt getPollWindowEnd:
// mit Stand lange, ohne Stand nur etwa 90 Minuten.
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
  // Nach einem 429 bis dahin nicht mehr still nachfragen
  const pausedUntilRef = useRef(0);
  // Abstand bis zum nächsten Abruf (wird bei knappem Kontingent größer)
  const nextPollRef = useRef(POLL_MS);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  // Laufende Begegnung direkt von myTischtennis. Klappt das nicht (Kontingent, Netz, Web), kommt der Stand vom
  // Backend. Eine Pause des Geräts gilt dabei nicht als Fehler der Seite.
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

  // silent: Der bisherige Stand bleibt stehen, es gibt weder Ladeanzeige noch Fehlermeldung (Polling, Pull to Refresh).
  // Schlägt das still fehl, zeigt die Seite einfach weiter den letzten Stand. live: direkt von myTischtennis.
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

  // Ziehen zum Aktualisieren: wirklich neu. Kann die Begegnung laufen, direkt von myTischtennis, sonst vom Backend
  // (nicht aus dem Zwischenspeicher).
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
  // start_date und scheduled sind UTC Zeitstempel, Date.parse versteht sie direkt.
  const startRaw = meeting?.start_date ?? meeting?.scheduled;
  const parsedStart = startRaw ? Date.parse(startRaw) : Number.NaN;
  const startMs = Number.isFinite(parsedStart) ? parsedStart : null;

  const lines = useMemo(() => normalizeMeetingRows(meeting, t), [meeting, t]);

  // Doppel werden zuerst gespielt, der laufende Spielstand zählt deshalb über beide Gruppen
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

  // Noch nicht gespielte Begegnungen liefern 0:0, dort gehört "vs" hin und kein Ergebnis.
  const hasStarted =
      Boolean(meeting?.live || meeting?.is_completed || meeting?.is_meeting_complete) ||
      (homeMatches ?? 0) + (guestMatches ?? 0) > 0;

  // Ein beendeter Spielbericht ändert sich nicht mehr. Sonst läuft das Polling, solange der Beginn nicht lange her ist
  // (ohne Stand nur 90 Minuten, Pull to Refresh geht weiter). Wann es wirklich nachfragt, entscheidet pollMeeting
  // (erst kurz vor dem Beginn), damit nicht jede Minute neu gerendert werden muss, um den Beginn zu bemerken.
  const shouldPoll = Boolean(meeting) && !isCompleted && (startMs === null || Date.now() <= getPollWindowEnd(startMs, hasStarted));
  // Läuft die Begegnung oder beginnt sie gleich? Dann lohnt sich der direkte Abruf bei myTischtennis.
  const isLiveWindow =
      shouldPoll && (Boolean(meeting?.live) || hasStarted || startMs === null || Date.now() >= startMs - POLL_BEFORE_START_MS);

  useEffect(() => {
    mayBeLiveRef.current = isLiveWindow;
  }, [isLiveWindow]);

  const pollMeeting = async () => {
    // Bei einer Pause des Backends nur noch vom Gerät, bei einer Pause des Geräts fällt fetchLive aufs Backend zurück.
    if (!isLiveWindow || isLivePaused(pausedUntilRef.current)) return;

    setLiveActivity('match', 1);
    await loadMeeting({ silent: true, live: true }).catch(() => undefined);
  };

  useEffect(() => () => setLiveActivity('match', 0), []);

  useLivePolling(pollMeeting, { enabled: shouldPoll, intervalMs: POLL_MS, getDelayMs: () => nextPollRef.current });

  // Beim Öffnen einer laufenden Begegnung gleich den frischen Stand holen, nicht erst nach dem ersten Abstand. Der
  // erste Stand kommt aus dem Zwischenspeicher oder vom Backend und kann ein paar Minuten alt sein.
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

  const summaryParts = [
    formatLabeledPair(t('match.sets'), meeting?.sets_home, meeting?.sets_guest),
    formatLabeledPair(t('match.balls'), meeting?.games_home, meeting?.games_guest),
  ].filter(Boolean) as string[];

  const homeWon = homeMatches !== undefined && guestMatches !== undefined && homeMatches > guestMatches;
  const awayWon = homeMatches !== undefined && guestMatches !== undefined && guestMatches > homeMatches;

  const homeClub = getMeetingClub(meeting, 'home');
  const awayClub = getMeetingClub(meeting, 'away');

  const league = getMeetingLeague(meeting);

  function getTeamId(side: 'home' | 'away') {
    return (
        getParam(side === 'home' ? params.homeTeamId : params.awayTeamId) ||
        toIdString(side === 'home' ? meeting?.team_home_id : meeting?.team_guest_id)
    );
  }

  // Liga für die Mannschaftsseiten: zuerst aus der Route (Liga und Mannschaftsseite geben sie mit), sonst aus dem
  // Spielbericht. Verband und Gruppe kommen immer aus derselben Quelle, damit nichts vermischt wird.
  function getLeagueContext() {
    const routeAssociation = getParam(params.association);
    const routeGroupId = getParam(params.groupId);

    if (routeAssociation && routeGroupId) {
      return {
        association: routeAssociation,
        groupId: routeGroupId,
        season: getParam(params.season) || league.season,
        leagueSlug: getParam(params.leagueSlug) || league.leagueSlug,
        leagueTitle: getParam(params.leagueTitle) || league.leagueTitle,
      };
    }

    if (league.association && league.groupId) {
      return {
        association: league.association,
        groupId: league.groupId,
        season: league.season,
        leagueSlug: league.leagueSlug,
        leagueTitle: league.leagueTitle,
      };
    }

    return null;
  }

  const leagueContext = getLeagueContext();
  // Mannschaften, die über die Teamliste ihres Vereins aufgelöst wurden (Schlüssel Team-ID)
  const [resolvedTeams, setResolvedTeams] = useState<Record<string, TeamLinkContext>>({});
  const lookedUp = useRef<Set<string>>(new Set());

  const homeTeamId = getTeamId('home');
  const awayTeamId = getTeamId('away');
  const hasLeagueContext = Boolean(leagueContext);

  // Fehlt die Liga in Route und Spielbericht, steht sie in der Teamliste des Vereins (auf dem Gerät gecacht).
  useEffect(() => {
    if (!meeting || hasLeagueContext) return;

    for (const [teamId, club, teamName] of [
      [homeTeamId, homeClub, homeTeam],
      [awayTeamId, awayClub, awayTeam],
    ] as const) {
      if (!teamId || !club.organization || !club.clubNumber || lookedUp.current.has(teamId)) continue;

      lookedUp.current.add(teamId);

      ttApi
          .getClubTeams(club.organization, club.clubNumber)
          .then((response) => {
            const found = normalizeTeams(response).find((team) => String(team.id) === teamId || team.teamId === teamId);

            if (!found?.association || !found.groupId || !mounted.current) return;

            setResolvedTeams((previous) => ({
              ...previous,
              [teamId]: {
                teamId,
                teamName,
                leagueTitle: found.leagueName || undefined,
                association: found.association!,
                groupId: found.groupId!,
                season: found.season,
                leagueSlug: found.leagueSlug,
                club,
              },
            }));
          })
          .catch(() => lookedUp.current.delete(teamId));
    }
    // homeClub und awayClub ergeben sich aus meeting
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting, hasLeagueContext, homeTeamId, awayTeamId]);

  // Mannschaftsseite, wenn Team-ID und Liga bekannt sind, sonst die Vereinsseite. Nur ohne beides ist die Seite nicht tippbar.
  function getSideLink(side: 'home' | 'away'): MatchSideLink | null {
    const teamId = side === 'home' ? homeTeamId : awayTeamId;
    const club = side === 'home' ? homeClub : awayClub;
    const teamName = side === 'home' ? homeTeam : awayTeam;

    if (teamId && leagueContext) {
      return { kind: 'team', teamId, teamName, ...leagueContext, club };
    }

    const resolved = teamId ? resolvedTeams[teamId] : undefined;

    if (resolved) return { kind: 'team', ...resolved, teamName, club };

    if (club.organization && club.clubNumber) {
      return { kind: 'club', organization: club.organization, clubNumber: club.clubNumber, title: teamName };
    }

    return null;
  }

  const preview = useMatchPreview({
    enabled: Boolean(meeting) && !hasStarted,
    homeTeamId,
    awayTeamId,
    homeTeam,
    awayTeam,
  });

  const homeTeamLink = getSideLink('home');
  const awayTeamLink = getSideLink('away');

  function openTeam(link: MatchSideLink) {
    if (link.kind === 'club') {
      openClub(link);
      return;
    }

    router.push({
      pathname: '/team/[teamId]',
      params: {
        teamId: link.teamId,
        teamName: link.teamName,
        leagueTitle: link.leagueTitle ?? '',
        association: link.association,
        groupId: link.groupId,
        season: link.season || getCurrentSeason(),
        leagueSlug: link.leagueSlug ?? 'x',
        clubOrganization: link.club?.organization ?? '',
        clubNumber: link.club?.clubNumber ?? '',
        clubLogoUrl: link.club?.logoUrl ?? '',
      },
    });
  }

  const startText = formatDateTime(meeting?.start_date ?? meeting?.scheduled);

  // "Live verfolgen" gibt es ab einer Stunde vor dem Beginn, solange die Begegnung nicht beendet ist und noch laufen kann.
  // Im Debug Build immer, um die Benachrichtigung auch ohne laufendes Spiel zu testen (Vorschau, Endstand).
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

  // Teilen als Text mit Link auf die Seite des Backends (die führt in die App oder zum Store). Bei einem
  // abgeschlossenen Spiel kommen die Partien als Zeilen dazu.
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

  // Termin für den Kalender, nur für ein Spiel, das noch bevorsteht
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
    summaryParts,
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
