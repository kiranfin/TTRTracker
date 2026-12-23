import { normalizeTeamKey } from '@/src/utils/teamKey';
import { useI18n } from '@/src/i18n/I18nProvider';
import { hasLocalMyttSession } from '@/src/api/myttData';
import { LINEUP_TTR_FRESH_MS } from '@/src/storage/myttSnapshots';
import type { TeamPlayer, TeamApiClient } from '../types';
import { unwrapData, asRecord, arrayValue, pickString, sortByRank, firstNonEmptyArray, cleanValue, joinName } from './values';

export function normalizeLineup(
    response: unknown,
    teamName: string,
    t: ReturnType<typeof useI18n>['t'],
): TeamPlayer[] {
    const data = unwrapData(response);
    const record = asRecord(data);

    const teampools =
        arrayValue(record?.teampools).length > 0
            ? arrayValue(record?.teampools)
            : arrayValue(data).filter((item) => arrayValue(asRecord(item)?.teampool).length > 0);

    if (teampools.length > 0) {
        const matchingPool =
            teampools.find((pool) => {
                const poolRecord = asRecord(pool);
                return (
                    normalizeTeamKey(pickString(poolRecord, ['team_name', 'teamName'])) ===
                    normalizeTeamKey(teamName)
                );
            }) ?? teampools[0];

        const poolPlayers = arrayValue(asRecord(matchingPool)?.teampool);

        if (poolPlayers.length > 0) {
            return dedupePlayers(poolPlayers.map((player) => normalizeLineupPlayer(player, t))).sort(sortByRank);
        }
    }

    const directRows =
        firstNonEmptyArray([
            arrayValue(record?.players),
            arrayValue(record?.teamPlayers),
            arrayValue(record?.lineup),
            arrayValue(record?.teampool),
            arrayValue(data).filter(looksLikePlayerRecord),
        ]) ?? [];

    return dedupePlayers(directRows.map((player) => normalizeLineupPlayer(player, t))).sort(sortByRank);
}

export function looksLikePlayerRecord(value: unknown) {
    const row = asRecord(value);

    return Boolean(
        row &&
        (
            row.firstname !== undefined ||
            row.lastname !== undefined ||
            row.player_firstname !== undefined ||
            row.player_lastname !== undefined ||
            row.internal_id !== undefined ||
            row.player_id !== undefined ||
            row.person_id !== undefined ||
            row.nuid !== undefined ||
            row.player_qttr !== undefined ||
            row.qttr !== undefined
        ),
    );
}

export function dedupePlayers(players: TeamPlayer[]) {
    const seen = new Set<string>();

    return players.filter((player, index) => {
        const id = cleanValue(player.id);
        const key = id
            ? `id:${id}`
            : `fallback:${normalizeTeamKey(player.name)}:${player.rank ?? index}`;

        if (seen.has(key)) {
            return false;
        }

        seen.add(key);
        return true;
    });
}

export function normalizeLineupPlayer(value: unknown, t: ReturnType<typeof useI18n>['t']): TeamPlayer {
    const row = asRecord(value);

    const firstname = pickString(row, ['firstname', 'first_name', 'player_firstname']);
    const lastname = pickString(row, ['lastname', 'last_name', 'player_lastname']);
    const name =
        pickString(row, ['name', 'player_name', 'person_name']) ??
        joinName(firstname, lastname) ??
        t('team.unknownPlayer');

    return {
        id: pickString(row, ['internal_id', 'player_id', 'person_id', 'nuid', 'id']),
        firstname,
        lastname,
        name,
        rank: pickString(row, ['rank', 'player_rank', 'position']),
        teamNumber: pickString(row, ['team_number', 'teamNumber']),
        qttr: pickString(row, ['player_qttr', 'qttr', 'q_ttr', 'ttr', 'ttr_value', 'player_ttr']),
        status: pickString(row, ['player_status', 'status']),
        foreignerType: pickString(row, ['foreigner_type', 'foreignerType']),
    };
}

/**
 * Replaces the Q-TTR from the lineup with the current TTR if a myTischtennis connection exists.
 * Without a connection nothing is requested. The fetches run through the shared device queue and at most every LINEUP_TTR_FRESH_MS per player (also after an app restart).
 */
export async function enrichLineupWithTtr(
    players: TeamPlayer[],
    api: TeamApiClient,
): Promise<{ players: TeamPlayer[]; ttrByPlayerId: Map<string, string>; connected: boolean }> {
    const ttrByPlayerId = new Map<string, string>();

    if (!api.getPlayerTtr || !(await hasLocalMyttSession())) {
        return { players, ttrByPlayerId, connected: false };
    }

    const playerIds = Array.from(
        new Set(
            players
                .map((player) => cleanValue(player.id))
                .filter((id): id is string => Boolean(id)),
        ),
    );

    if (playerIds.length === 0) return { players, ttrByPlayerId, connected: true };

    const ttrResults = await Promise.allSettled(
        playerIds.map(async (playerId) => {
            const result = await api.getPlayerTtr!(playerId, { maxAgeMs: LINEUP_TTR_FRESH_MS });
            return [playerId, extractTtrFromPlayerTtrResponse(result)] as const;
        }),
    );


    for (const result of ttrResults) {
        if (result.status !== 'fulfilled') continue;

        const [playerId, ttr] = result.value;
        const cleanedTtr = cleanValue(ttr);

        if (cleanedTtr) {
            ttrByPlayerId.set(playerId, cleanedTtr);
        }
    }

    return { players: applyTtrToPlayers(players, ttrByPlayerId), ttrByPlayerId, connected: true };
}

/** Puts known TTR values (playerId -> TTR) into the lineup. */
export function applyTtrToPlayers(players: TeamPlayer[], ttrByPlayerId: Map<string, string>) {
    if (ttrByPlayerId.size === 0) return players;

    return players.map((player) => {
        const playerId = cleanValue(player.id);
        const loadedTtr = playerId ? ttrByPlayerId.get(playerId) : undefined;

        if (!loadedTtr) return player;

        return {
            ...player,
            qttr: loadedTtr,
        };
    });
}

export function extractTtrFromPlayerTtrResponse(response: unknown) {
    const data = unwrapData(response);

    const directValue = pickNestedString(data, [
        ['ttr'],
        ['qttr'],
        ['q_ttr'],
        ['player_ttr'],
        ['player_qttr'],
        ['ttr_value'],
        ['values', 'ttr'],
        ['values', 'qttr'],
        ['ttrResult', 'values', 'ttr'],
        ['ttrResult', 'values', 'qttr'],
        ['ttr_result', 'values', 'ttr'],
        ['historyResult', 'values', 'ttr'],
        ['historyResult', 'values', 'qttr'],
        ['history_result', 'values', 'ttr'],
        ['player', 'ttr'],
        ['player', 'qttr'],
    ]);

    return normalizeTtrValue(directValue ?? findTtrValueDeep(data));
}

export function pickNestedString(value: unknown, paths: string[][]) {
    for (const path of paths) {
        let current: unknown = value;

        for (const key of path) {
            const record = asRecord(current);

            if (!record || !(key in record)) {
                current = undefined;
                break;
            }

            current = record[key];
        }

        const cleaned = cleanValue(current);
        if (cleaned) return cleaned;
    }

    return undefined;
}

export function findTtrValueDeep(value: unknown, depth = 0): string | undefined {
    if (depth > 5) return undefined;

    const record = asRecord(value);
    if (!record) return undefined;

    for (const key of ['ttr', 'qttr', 'q_ttr', 'player_ttr', 'player_qttr', 'ttr_value']) {
        const cleaned = cleanValue(record[key]);
        if (cleaned) return cleaned;
    }

    for (const nestedValue of Object.values(record)) {
        const nestedTtr = findTtrValueDeep(nestedValue, depth + 1);
        if (nestedTtr) return nestedTtr;
    }

    return undefined;
}

export function normalizeTtrValue(value?: string) {
    const cleaned = cleanValue(value);
    if (!cleaned) return undefined;

    const match = cleaned.match(/\d{3,5}/);
    return match?.[0] ?? cleaned;
}
