import { normalizeTeamKey } from '@/src/utils/teamKey';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { TeamBalance } from '../types';
import { unwrapData, asRecord, firstNonEmptyArray, arrayValue, cleanValue, pickString, joinName, toNumber } from './values';

export function normalizeBalances(response: unknown, t: ReturnType<typeof useI18n>['t']): TeamBalance[] {
    const data = unwrapData(response);
    const row = asRecord(data);

    const balanceSheetStats = getBalanceSheetSingleStats(row);

    const rows =
        firstNonEmptyArray([
            arrayValue(row?.player_balances),
            arrayValue(row?.single_player_statistics),
            balanceSheetStats,
        ]) ?? [];

    return dedupeBalances(rows.map((balance) => normalizeBalanceRow(balance, t)))
        .filter((balance) => balance.name && balance.name !== t('team.unknownPlayer'))
        .sort((a, b) => {
            const rankA = Number(a.rank ?? Number.MAX_SAFE_INTEGER);
            const rankB = Number(b.rank ?? Number.MAX_SAFE_INTEGER);
            return rankA - rankB;
        });
}

export function dedupeBalances(balances: TeamBalance[]) {
    const seen = new Set<string>();

    return balances.filter((balance, index) => {
        const id = cleanValue(balance.playerId);
        const key = id
            ? `id:${id}`
            : `fallback:${normalizeTeamKey(balance.name)}:${balance.rank ?? index}`;

        if (seen.has(key)) {
            return false;
        }

        seen.add(key);
        return true;
    });
}

export function normalizeBalanceRow(value: unknown, t: ReturnType<typeof useI18n>['t']): TeamBalance {
    const row = asRecord(value);

    const firstname = pickString(row, ['player_firstname', 'firstname', 'first_name']);
    const lastname = pickString(row, ['player_lastname', 'lastname', 'last_name']);
    const name =
        pickString(row, ['player_name', 'name', 'person_name']) ??
        joinName(firstname, lastname) ??
        t('team.unknownPlayer');

    const pointsWon = pickString(row, ['points_won', 'won', 'matches_won']);
    const pointsLost = pickString(row, ['points_lost', 'lost', 'matches_lost']);
    const wonNumber = toNumber(pointsWon) ?? 0;
    const lostNumber = toNumber(pointsLost) ?? 0;

    const singleStats =
        arrayValue(row?.single_statistics).map((stat) => {
            const statRow = asRecord(stat);

            return {
                opponentRank: pickString(statRow, ['opponent_rank', 'opponentRank']),
                pointsWon: pickString(statRow, ['points_won', 'won']),
                pointsLost: pickString(statRow, ['points_lost', 'lost']),
            };
        }) ?? [];

    return {
        playerId: pickString(row, ['player_id', 'internal_id', 'nuid', 'id']),
        firstname,
        lastname,
        name,
        meetingsCount: pickString(row, ['meetings_count', 'meeting_count', 'matches_count', 'match_count']),
        pointsWon,
        pointsLost,
        quote: wonNumber + lostNumber > 0 ? wonNumber / (wonNumber + lostNumber) : undefined,
        rank: pickString(row, ['player_rank', 'rank']),
        teamNumber: pickString(row, ['team_number', 'teamNumber']),
        singleStats,
    };
}

export function buildBalanceSummary(balances: TeamBalance[]) {
    let pointsWon = 0;
    let pointsLost = 0;

    for (const balance of balances) {
        pointsWon += toNumber(balance.pointsWon) ?? 0;
        pointsLost += toNumber(balance.pointsLost) ?? 0;
    }

    return {
        pointsWon,
        pointsLost,
        quote: pointsWon + pointsLost > 0 ? pointsWon / (pointsWon + pointsLost) : undefined,
    };
}

export function getBalanceSheetSingleStats(row?: Record<string, unknown>) {
    const sheets = arrayValue(row?.balancesheet);

    for (const sheet of sheets) {
        const sheetRecord = asRecord(sheet);
        const stats = arrayValue(sheetRecord?.single_player_statistics);

        if (stats.length > 0) {
            return stats;
        }
    }

    return [];
}
