import type { LeagueInfo } from '../types';
import { formatSeasonLabel, normalizeSeasonLabel } from './dates';
import { valueToString, normalizeComparable } from './values';

export const LEAGUE_FAVORITE_TYPE = 'league' as const;

export function getLeagueFavoriteId({
                                 favoriteId,
                                 association,
                                 groupId,
                                 season,
                                 leagueSlug,
                                 title,
                             }: {
    favoriteId?: string;
    association?: string;
    groupId?: string;
    season?: string;
    leagueSlug?: string;
    title?: string;
}) {
    const directId = String(favoriteId ?? '').trim();
    if (directId) return directId;

    const directGroupId = String(groupId ?? '').trim();
    if (directGroupId) return directGroupId;

    return [association, formatSeasonLabel(season), leagueSlug ?? 'x', title]
        .map((part) => String(part ?? '').trim())
        .filter(Boolean)
        .join(':');
}

export function isSameLeagueFavorite(item: unknown, league: LeagueInfo) {
    const favorite = item as {
        id?: string;
        type?: string;
        title?: string;
        params?: Record<string, unknown>;
    };

    if (favorite.type !== LEAGUE_FAVORITE_TYPE) return false;

    const params = favorite.params ?? {};
    const association = valueToString(params.association);
    const groupId = valueToString(params.groupId) ?? valueToString(params.leagueKey);
    const season = valueToString(params.season);
    const leagueSlug = valueToString(params.leagueSlug);
    const title = valueToString(params.title) ?? valueToString(favorite.title);

    const sameAssociation = normalizeComparable(association) === normalizeComparable(league.association);
    const sameGroup = normalizeComparable(groupId) === normalizeComparable(league.groupId);
    const sameSeason = normalizeSeasonLabel(season) === normalizeSeasonLabel(league.season);
    const sameSlug = normalizeComparable(leagueSlug ?? 'x') === normalizeComparable(league.leagueSlug ?? 'x');
    const sameTitle = normalizeComparable(title) === normalizeComparable(league.title);

    return sameAssociation && sameGroup && sameSeason && (sameSlug || sameTitle);
}
