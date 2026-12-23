import type { ClubPlayer, RichObject } from '../types';
import { findFirstArray, pickString, toNumber } from './values';

export function normalizeClubPlayers(response: unknown) {
    const array = findClubPlayersArray(response);

    return array
        .map(normalizeClubPlayer)
        .filter((player): player is ClubPlayer => Boolean(player))
        .sort(comparePlayers);
}

export function findClubPlayersArray(value: unknown): unknown[] {
    if (Array.isArray(value)) {
        return value;
    }

    if (!value || typeof value !== 'object') {
        return [];
    }

    const object = value as RichObject;
    const outerData = object.data;

    if (Array.isArray(outerData)) {
        return outerData;
    }

    if (outerData && typeof outerData === 'object') {
        const outerDataObject = outerData as RichObject;

        if (Array.isArray(outerDataObject.data)) {
            return outerDataObject.data;
        }

        if (Array.isArray(outerDataObject.players)) {
            return outerDataObject.players;
        }

        if (Array.isArray(outerDataObject.results)) {
            return outerDataObject.results;
        }
    }

    if (Array.isArray(object.players)) {
        return object.players;
    }

    if (Array.isArray(object.results)) {
        return object.results;
    }

    return findFirstArray(value);
}

export function normalizeClubPlayer(value: unknown, index: number): ClubPlayer | null {
    if (!value || typeof value !== 'object') return null;

    const raw = value as RichObject;

    const firstName = pickString(raw, ['firstname', 'first_name', 'firstName', 'givenName']);
    const lastName = pickString(raw, ['lastname', 'last_name', 'lastName', 'familyName']);

    const generatedName = [firstName, lastName].filter(Boolean).join(' ').trim();

    const name =
        pickString(raw, [
            'full_name',
            'fullName',
            'fullname',
            'name',
            'playerName',
            'player_name',
            'personName',
            'person_name',
            'displayName',
        ]) ??
        (generatedName ||
            `Spieler ${index + 1}`);

    if (!name.trim()) return null;

    const nuid = pickString(raw, [
        'nuid',
        'nuId',
        'nu_id',
        'person_id',
        'personId',
        'internal_id',
        'internalId',
    ]);

    return {
        id:
            pickString(raw, [
                'id',
                'ranking_id',
                'rankingId',
                'playerId',
                'player_id',
                'person_id',
                'personId',
            ]) ?? nuid,
        nuid,
        name,
        ttr: pickString(raw, ['ttr']),
        qttr: pickString(raw, ['qttr']),
        teamName: pickString(raw, ['teamName', 'team_name', 'team']),
        leagueName: pickString(raw, ['leagueName', 'league_name', 'league']),
        clubName: pickString(raw, ['club_name', 'clubName', 'club']),
        association: pickString(raw, ['association', 'fedNickname', 'organization', 'organization_short']),
        country: pickString(raw, ['country']),
        rank: pickString(raw, ['club_rank', 'clubRank', 'rank', 'position', 'teamRank', 'team_rank']),
        lastYearNoGame: pickString(raw, ['last_year_no_games']),
        globalRank: pickString(raw, ['global_rank', 'globalRank']),
        nationalRank: pickString(raw, ['national_rank', 'nationalRank', 'germanRank']),
        matchCount: pickString(raw, ['match_count', 'matchCount', 'few_games', 'fewGames']),
    };
}

export function hasLastYearNoGame(value?: string) {
    const normalized = String(value ?? '').trim().toLowerCase();

    return normalized.length > 0 && normalized !== 'no';
}

export function comparePlayers(left: ClubPlayer, right: ClubPlayer) {
    const leftTeam = left.teamName ?? '';
    const rightTeam = right.teamName ?? '';

    if (leftTeam !== rightTeam) {
        return leftTeam.localeCompare(rightTeam, 'de');
    }

    const leftRank = toNumber(left.rank);
    const rightRank = toNumber(right.rank);

    if (leftRank !== undefined && rightRank !== undefined && leftRank !== rightRank) {
        return leftRank - rightRank;
    }

    return left.name.localeCompare(right.name, 'de');
}

export function getPlayerKey(player: ClubPlayer, index: number) {
    return [player.nuid, player.id, player.rank, player.name, player.teamName, index].filter(Boolean).join('-');
}
