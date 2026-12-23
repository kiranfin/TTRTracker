import { normalizeTeamKey } from '@/src/utils/teamKey';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { ScheduleMatch, TableRow } from '@/src/types/tttracker';
import type { TeamScheduleStats, RichTableRow, PromotionState } from '../types';
import { valueToString, pickString, joinPair, joinRecord, toNumber } from './values';

export function getTableStats(
    row: TableRow,
    index: number,
    scheduleStats: TeamScheduleStats | undefined,
    t: ReturnType<typeof useI18n>['t'],
) {
    const raw = row as RichTableRow;

    const position =
        valueToString(row.position) ??
        pickString(raw, ['position', 'tableRank', 'table_rank', 'rank']) ??
        String(index + 1);

    const teamName =
        valueToString(row.teamName) ??
        pickString(raw, ['teamName', 'team_name', 'name']) ??
        t('league.unknownTeam');

    const officialPoints =
        valueToString(row.points) ??
        joinPair(valueToString(row.pointsWon), valueToString(row.pointsLost)) ??
        pickString(raw, ['tablePoints', 'table_points', 'pointsText', 'score']);

    const schedulePoints = scheduleStats
        ? `${scheduleStats.tablePointsWon}:${scheduleStats.tablePointsLost}`
        : undefined;

    const games =
        valueToString(row.matches) ??
        pickString(raw, [
            'played',
            'playedGames',
            'played_games',
            'meetings',
            'meetingsPlayed',
            'meetings_played',
            'matchesPlayed',
            'matches_played',
            'anzahl_spiele',
        ]) ??
        (scheduleStats ? String(scheduleStats.played) : undefined);

    const wins = valueToString(row.wins) ?? pickString(raw, ['won', 'meetingsWon', 'meetings_won']);
    const draws = valueToString(row.draws) ?? pickString(raw, ['ties', 'meetingsDraw', 'meetings_draw']);
    const losses = valueToString(row.losses) ?? pickString(raw, ['lost', 'meetingsLost', 'meetings_lost']);

    const record =
        joinRecord(wins, draws, losses) ??
        (scheduleStats ? `${scheduleStats.wins}-${scheduleStats.draws}-${scheduleStats.losses}` : undefined);

    const ratio =
        pickString(raw, [
            'ratio',
            'matchRatio',
            'match_ratio',
            'matchesRatio',
            'matches_ratio',
            'gamesRatio',
            'games_ratio',
            'balance',
        ]) ??
        joinPair(
            pickString(raw, ['matchesWon', 'matches_won', 'gamesWon', 'games_won']),
            pickString(raw, ['matchesLost', 'matches_lost', 'gamesLost', 'games_lost']),
        ) ??
        (scheduleStats ? `${scheduleStats.matchesWon}:${scheduleStats.matchesLost}` : undefined) ??
        valueToString(row.games);

    return {
        position,
        teamName,
        points: officialPoints ?? schedulePoints ?? '-',
        games: games ?? '-',
        record: record ?? '-',
        ratio: ratio ?? '-',
    };
}

export function buildScheduleStats(matches: ScheduleMatch[]) {
    const statsByTeam = new Map<string, TeamScheduleStats>();

    for (const match of matches) {
        if (match.status !== 'completed') continue;
        if (isFreeTeam(match.homeTeam) || isFreeTeam(match.awayTeam)) continue;

        const homeScore = toNumber(match.homeScore);
        const awayScore = toNumber(match.awayScore);

        if (homeScore === undefined || awayScore === undefined) continue;

        addTeamScheduleResult(statsByTeam, match.homeTeam, homeScore, awayScore);
        addTeamScheduleResult(statsByTeam, match.awayTeam, awayScore, homeScore);
    }

    return statsByTeam;
}

export function addTeamScheduleResult(
    statsByTeam: Map<string, TeamScheduleStats>,
    teamName: string,
    ownScore: number,
    opponentScore: number,
) {
    const key = normalizeTeamKey(teamName);
    if (!key) return;

    const current =
        statsByTeam.get(key) ??
        {
            played: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            tablePointsWon: 0,
            tablePointsLost: 0,
            matchesWon: 0,
            matchesLost: 0,
        };

    current.played += 1;
    current.matchesWon += ownScore;
    current.matchesLost += opponentScore;

    if (ownScore > opponentScore) {
        current.wins += 1;
        current.tablePointsWon += 2;
    } else if (ownScore < opponentScore) {
        current.losses += 1;
        current.tablePointsLost += 2;
    } else {
        current.draws += 1;
        current.tablePointsWon += 1;
        current.tablePointsLost += 1;
    }

    statsByTeam.set(key, current);
}

export function getTableRowKey(row: TableRow, index: number) {
    const raw = row as RichTableRow;

    return [
        valueToString(row.id),
        valueToString(row.teamName),
        valueToString(row.clubId),
        pickString(raw, ['teamId', 'team_id']),
        index,
    ]
        .filter(Boolean)
        .join('-');
}

export function getTeamRouteId(row: TableRow, teamName: string) {
    const raw = row as RichTableRow;

    return (
        valueToString(row.id) ??
        pickString(raw, ['teamId', 'team_id', 'teamUuid', 'team_uuid', 'id']) ??
        slugifyTeamName(teamName)
    );
}

export function slugifyTeamName(teamName: string) {
    return (
        normalizeTeamKey(teamName)
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'team'
    );
}

export function formatTablePoints(value?: string) {
    if (!value) return '-';

    const normalized = value.trim();

    if (/^\d+\.\d+$/.test(normalized)) {
        return normalized.replace('.', ':');
    }

    return normalized;
}

export function getPromotionState(row: TableRow): PromotionState {
    const raw = row as RichTableRow;

    const value = String(
        raw.promotionState ??
        raw.promotion_state ??
        ''
    )
        .trim()
        .toLowerCase();

    if (value === 'promotionplayoff' || value === 'riserelegation') {
        return 'promotionPlayoff';
    }

    if (value === 'relegationplayoff' || value === 'fallrelegation') {
        return 'relegationPlayoff';
    }

    if (
        value === 'promotion' ||
        value === 'rise' ||
        value === 'up' ||
        value === 'promoted'
    ) {
        return 'promotion';
    }

    if (
        value === 'relegation' ||
        value === 'fall' ||
        value === 'down' ||
        value === 'relegated'
    ) {
        return 'relegation';
    }

    return 'none';
}

export function isFreeTeam(teamName?: string) {
    return normalizeTeamKey(teamName).includes('spielfrei');
}
