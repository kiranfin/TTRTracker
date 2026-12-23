import { getCurrentBackendSeason, getDefaultSeasonDateRange } from '@/src/utils/dates';
import { ttApi } from '@/src/api/tttracker';

import type { HomeClubMatch } from '@/src/features/home/types';
import { isUpcomingClubMatch, normalizeHomeClubSchedule } from '@/src/features/home/utils';
import { getFavorites } from '@/src/storage/favorites';

import { getMeClub } from '@/src/storage/meClub';

import { type NotificationSettings } from '@/src/storage/notifications';

import { publishNextMatch } from '@/src/features/widget/writers';

import { normalizeSchedule } from '@/src/utils/normalizers';

import { SCHEDULE_MAX_AGE_MS, MAX_FAVORITE_LEAGUES } from './constants';


// Reminders are rescheduled from several places (background, start, home screen). One after another instead
// of at the same time so the runs do not overwrite each other's list of scheduled messages.
let queue: Promise<unknown> = Promise.resolve();

export function serialized<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task);

    queue = next.catch(() => undefined);

    return next;
}

// Chosen teams of the club and favorite teams together
export function getAllTeamIds(settings: NotificationSettings) {
    return [...new Set([...settings.teamIds, ...settings.favoriteTeamIds])];
}

export function mergeMatches(...lists: HomeClubMatch[][]) {
    const seen = new Set<string>();
    const result: HomeClubMatch[] = [];

    for (const match of lists.flat()) {
        const key = match.id ?? `${match.date}-${match.homeTeam}-${match.awayTeam}`;

        if (seen.has(key)) continue;

        seen.add(key);
        result.push(match);
    }

    return result;
}

export function isSelectedTeamMatch(match: HomeClubMatch, teamIds: string[]) {
    return Boolean(
        (match.homeTeamId && teamIds.includes(match.homeTeamId)) ||
        (match.awayTeamId && teamIds.includes(match.awayTeamId)),
    );
}

// Upcoming, not yet played meetings of the chosen teams
export function getTrackedMatches(matches: HomeClubMatch[], teamIds: string[]) {
    return matches.filter((match) => match.id && isUpcomingClubMatch(match) && isSelectedTeamMatch(match, teamIds));
}

export async function loadClubMatches(maxAgeMs = SCHEDULE_MAX_AGE_MS): Promise<HomeClubMatch[] | null> {
    const club = await getMeClub();

    if (!club) return null;

    try {
        const season = club.season ?? getCurrentBackendSeason();
        const range = getDefaultSeasonDateRange(season);

        const response = await ttApi.getClubSchedule(
            club.organization,
            club.clubNumber,
            season,
            range.dateStart,
            range.dateEnd,
            club.clubSlug ?? 'x',
            { maxAgeMs },
        );

        const matches = normalizeHomeClubSchedule(response);

        // The background task loads the schedule anyway, the "Next match" widget gets it along.
        publishNextMatch(matches, club).catch(() => undefined);

        return matches;
    } catch {
        return null;
    }
}

function sameName(left: string, right: string) {
    return left.trim().toLowerCase() === right.trim().toLowerCase();
}

type FavoriteTeam = { teamId: string; title: string; leagueTitle?: string };

// A match belongs to a favorite team: via the ID, only if the schedule delivers no IDs via the name.
// The names in the club list and the schedule often differ, so the ID is the preferred way.
function findFavoriteTeam(match: HomeClubMatch, teams: FavoriteTeam[], scheduleHasIds: boolean) {
    if (scheduleHasIds) {
        return teams.find((team) => team.teamId === match.homeTeamId || team.teamId === match.awayTeamId);
    }

    return teams.find((team) => sameName(team.title, match.homeTeam) || sameName(team.title, match.awayTeam));
}

/**
 * Matches of the favorite teams from the schedule of their league, in the shape of the club matches so
 * reminder and reschedule treat them like the others. At most 5 leagues per run. If a query fails, null comes
 * back: an incomplete state would otherwise delete reminders and miss reschedules.
 */
export async function loadFavoriteTeamMatches(favoriteTeamIds: string[]): Promise<HomeClubMatch[] | null> {
    if (favoriteTeamIds.length === 0) return [];

    const favorites = (await getFavorites()).filter(
        (item) => item.type === 'team' && favoriteTeamIds.includes(item.params?.teamId || item.id),
    );

    const leagues = new Map<
        string,
        { association: string; season: string; groupId: string; leagueSlug: string; teams: FavoriteTeam[] }
    >();

    for (const item of favorites) {
        const association = item.params?.association;
        const groupId = item.params?.groupId;
        const season = item.params?.season || getCurrentBackendSeason();

        // Without a league no schedule can be loaded.
        if (!association || !groupId) continue;

        const key = `${association}|${season}|${groupId}`;
        const league = leagues.get(key) ?? {
            association,
            season,
            groupId,
            leagueSlug: item.params?.leagueSlug || 'x',
            teams: [],
        };

        league.teams.push({
            teamId: item.params?.teamId || item.id,
            title: item.title,
            leagueTitle: item.params?.leagueTitle || item.subtitle,
        });
        leagues.set(key, league);
    }

    const result: HomeClubMatch[] = [];

    for (const league of [...leagues.values()].slice(0, MAX_FAVORITE_LEAGUES)) {
        try {
            const response = await ttApi.getLeagueSchedule(league.association, league.season, league.groupId, league.leagueSlug);
            const schedule = normalizeSchedule(response);
            const scheduleHasIds = schedule.some((match) => match.homeTeamId || match.awayTeamId);

            for (const match of schedule) {
                const team = findFavoriteTeam(match, league.teams, scheduleHasIds);

                if (!team || match.status === 'free') continue;

                result.push({
                    ...match,
                    clubTeamName: team.title,
                    leagueName: match.leagueName ?? team.leagueTitle,
                });
            }
        } catch {
            return null;
        }
    }

    return result;
}
