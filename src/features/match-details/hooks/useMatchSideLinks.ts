import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { ttApi } from '@/src/api/tttracker';
import { normalizeTeams } from '@/src/utils/normalizers';
import { getCurrentSeason } from '@/src/utils/dates';
import { openClub } from '../../club-details/navigation';
import type { MatchSideLink, MeetingClub, MeetingDetails, TeamLinkContext } from '../types';
import { getMeetingLeague, getParam, toIdString } from '../utils';

type MatchSideLinksInput = {
  meeting: MeetingDetails | null;
  homeTeam: string;
  awayTeam: string;
  homeClub: MeetingClub;
  awayClub: MeetingClub;
};

/**
 * Where a tap on a team of the match report leads: the team page when the team id and the league are known,
 * else the club page. The league comes from the route first, then from the report itself.
 */
export function useMatchSideLinks({ meeting, homeTeam, awayTeam, homeClub, awayClub }: MatchSideLinksInput) {
  const params = useLocalSearchParams() as Record<string, string | string[] | undefined>;
  const league = getMeetingLeague(meeting);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  function getTeamId(side: 'home' | 'away') {
    return (
      getParam(side === 'home' ? params.homeTeamId : params.awayTeamId) ||
      toIdString(side === 'home' ? meeting?.team_home_id : meeting?.team_guest_id)
    );
  }

  // League for the team pages. Association and group always come from the same source, so nothing gets mixed.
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
  // Teams resolved through the team list of their club (key: team id)
  const [resolvedTeams, setResolvedTeams] = useState<Record<string, TeamLinkContext>>({});
  const lookedUp = useRef<Set<string>>(new Set());

  const homeTeamId = getTeamId('home');
  const awayTeamId = getTeamId('away');
  const hasLeagueContext = Boolean(leagueContext);

  // Without a league in route and report, the league is in the team list of the club (cached on the device).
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
    // homeClub and awayClub derive from meeting
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting, hasLeagueContext, homeTeamId, awayTeamId]);

  // Team page when team id and league are known, else the club page. Only without both the side is not tappable.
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

  return {
    homeTeamId,
    awayTeamId,
    leagueContext,
    homeTeamLink: getSideLink('home'),
    awayTeamLink: getSideLink('away'),
    openTeam,
  };
}
