import { normalizeTeamKey } from '@/src/utils/teamKey';
import { ttApi } from '@/src/api/tttracker';
import type { ClubTeam } from '@/src/types/tttracker';
import { normalizeSchedule } from '@/src/utils/normalizers';
import type { ClubApiWithOptionalEndpoints, ClubScheduleMatch } from '../types';
import { getCurrentSeason } from '@/src/utils/dates';
import { getFreshness, type ResponseMeta } from '@/src/utils/staleness';
import { emptyToUndefined } from './values';
import { normalizeClubPlayers } from './players';
import { normalizeClubScheduleResponse } from './meetings';
import { findMatchedTeamName, sortSchedule, dedupeSchedule, isMatchForAnyTeam } from './schedule';
import { filterMatchesByDate } from './dates';

export async function loadClubPlayers(
    clubApi: ClubApiWithOptionalEndpoints,
    organization: string,
    clubNumber: string,
    clubName?: string,
) {
    if (!clubApi.getClubPlayers) {
        throw new Error('Der Vereins-Spieler-Endpunkt ist in ttApi.getClubPlayers noch nicht eingebunden.');
    }

    const response = await clubApi.getClubPlayers(
        organization,
        clubNumber,
        emptyToUndefined(clubName),
    );

    return {
        players: normalizeClubPlayers(response),
        freshness: getFreshness((response as { meta?: ResponseMeta } | null)?.meta),
    };
}

export async function loadClubSchedule(
    clubApi: ClubApiWithOptionalEndpoints,
    organization: string,
    clubNumber: string,
    teams: ClubTeam[],
    options: {
        season: string;
        dateStart?: string;
        dateEnd?: string;
    },
) {
    if (clubApi.getClubSchedule) {
        const response = await clubApi.getClubSchedule(
            organization,
            clubNumber,
            options.season,
            emptyToUndefined(options.dateStart),
            emptyToUndefined(options.dateEnd),
        );

        const teamNames = teams.map((team) => team.teamName).filter(Boolean);
        const teamIds = teams.map((team) => team.teamId).filter((id): id is string => Boolean(id));
        const clubMatches = normalizeClubScheduleResponse(response, teamNames, teamIds);

        const fallbackMatches =
            clubMatches.length > 0
                ? clubMatches
                : (normalizeSchedule(response) as ClubScheduleMatch[]).map((match) => ({
                    ...match,
                    clubTeamName: match.clubTeamName ?? findMatchedTeamName(match, teamNames),
                }));

        return {
            matches: sortSchedule(
                dedupeSchedule(
                    filterMatchesByDate(fallbackMatches, options.dateStart, options.dateEnd),
                ),
            ),
            freshness: getFreshness((response as { meta?: ResponseMeta } | null)?.meta),
        };
    }

    return { matches: await loadClubScheduleFromTeamLeagues(teams, options), freshness: null };
}

export async function loadClubScheduleFromTeamLeagues(
    teams: ClubTeam[],
    options?: {
        dateStart?: string;
        dateEnd?: string;
    },
) {
    const leagues = new Map<
        string,
        {
            association: string;
            groupId: string;
            season: string;
            leagueSlug: string;
            leagueName?: string;
            teamNames: string[];
        }
    >();

    for (const team of teams) {
        if (!team.association || !team.groupId || !team.teamName) continue;

        const season = team.season || getCurrentSeason();
        const leagueSlug = team.leagueSlug ?? 'x';
        const key = [team.association, season, team.groupId, leagueSlug].join('|');

        const current =
            leagues.get(key) ??
            {
                association: team.association,
                groupId: team.groupId,
                season,
                leagueSlug,
                leagueName: team.leagueName,
                teamNames: [],
            };

        if (!current.teamNames.some((name) => normalizeTeamKey(name) === normalizeTeamKey(team.teamName))) {
            current.teamNames.push(team.teamName);
        }

        leagues.set(key, current);
    }

    const results = await Promise.allSettled(
        [...leagues.values()].map(async (league) => {
            const response = await ttApi.getLeagueSchedule(
                league.association,
                league.season,
                league.groupId,
                league.leagueSlug,
            );

            return normalizeSchedule(response)
                .filter((match) => isMatchForAnyTeam(match, league.teamNames))
                .map((match) => ({
                    ...match,
                    clubTeamName: findMatchedTeamName(match, league.teamNames),
                    leagueName: league.leagueName,
                }));
        }),
    );

    const matches = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
    return sortSchedule(dedupeSchedule(filterMatchesByDate(matches, options?.dateStart, options?.dateEnd)));
}
