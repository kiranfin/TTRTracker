import { normalizeTeamKey } from '@/src/utils/teamKey';
import { useI18n } from '@/src/i18n/I18nProvider';
import { mapScheduleStatus } from '@/src/utils/normalizers';
import type { TeamContext, TeamScheduleMatch, ScheduleSummary, RoundFilter } from '../types';
import { unwrapData, asRecord, firstNonEmptyArray, arrayValue, pickString, toNumber, cleanValue, normalizeKey } from './values';
import { parseDate, formatTimeLabel } from './dates';

export function normalizeTeamSchedule(
    response: unknown,
    team: TeamContext,
    t: ReturnType<typeof useI18n>['t'],
    language: ReturnType<typeof useI18n>['language'],
): TeamScheduleMatch[] {
    const data = unwrapData(response);
    const row = asRecord(data);

    const meetingsExcerpt = asRecord(row?.meetings_excerpt);

    const rows =
        firstNonEmptyArray([
            arrayValue(row?.schedule),
            arrayValue(row?.meetings),
            flattenMeetingGroups(meetingsExcerpt?.meetings),
        ]) ?? [];

    return rows
        .map((value) => normalizeScheduleRow(value, team, t, language))
        .filter((match) => match.homeTeam || match.awayTeam)
        .sort((a, b) => {
            const dateA = parseDate(a.date)?.getTime() ?? 0;
            const dateB = parseDate(b.date)?.getTime() ?? 0;
            return dateA - dateB;
        });
}

export function normalizeScheduleRow(
    value: unknown,
    team: TeamContext,
    t: ReturnType<typeof useI18n>['t'],
    language: ReturnType<typeof useI18n>['language'],
): TeamScheduleMatch {
    const row = asRecord(value);

    const date = pickString(row, ['date', 'datetime', 'start_time', 'startTime']);
    const time =
        pickString(row, ['time', 'start_time_label', 'timeLabel']) ?? formatTimeLabel(date, language);

    const homeTeamId = pickString(row, ['team_home_id', 'homeTeamId', 'home_team_id']);
    const awayTeamId = pickString(row, ['team_away_id', 'awayTeamId', 'away_team_id']);

    const opponent = pickString(row, ['opponent_team_name', 'opponentTeamName', 'opponent']);
    const homeTeam =
        pickString(row, ['team_home', 'homeTeam', 'home_team']) ??
        (opponent ? team.teamName : t('match.home'));
    const awayTeam =
        pickString(row, ['team_away', 'awayTeam', 'away_team']) ??
        opponent ??
        t('team.away');

    const ownIsHome = isOwnTeam(homeTeam, homeTeamId, team);
    const ownIsAway = isOwnTeam(awayTeam, awayTeamId, team);

    const explicitHomeScore = pickString(row, ['homeScore', 'home_score', 'team_home_score', 'points_home']);
    const explicitAwayScore = pickString(row, ['awayScore', 'away_score', 'team_away_score', 'points_away']);

    // In meetings_excerpt.meetings myTischtennis/click-tt delivers `matches_won` and `matches_lost` as a
    // home:away result, not as a result from the view of the currently opened team. So away matches must not
    // be flipped again here.
    const meetingHomeScore = pickString(row, ['matches_won', 'points_won', 'score_won']);
    const meetingAwayScore = pickString(row, ['matches_lost', 'points_lost', 'score_lost']);

    const explicitOwnScore = pickString(row, ['ownScore', 'own_score']);
    const explicitOpponentScore = pickString(row, ['opponentScore', 'opponent_score']);

    const homeScore =
        explicitHomeScore ??
        meetingHomeScore ??
        (ownIsHome ? explicitOwnScore : ownIsAway ? explicitOpponentScore : undefined);

    const awayScore =
        explicitAwayScore ??
        meetingAwayScore ??
        (ownIsHome ? explicitOpponentScore : ownIsAway ? explicitOwnScore : undefined);

    const ownScore = ownIsHome ? homeScore : ownIsAway ? awayScore : explicitOwnScore;
    const opponentScore = ownIsHome ? awayScore : ownIsAway ? homeScore : explicitOpponentScore;

    const location = asRecord(row?.location);

    const status = normalizeMatchStatus(
        pickString(row, ['state', 'status', 'meeting_state']),
        homeScore,
        awayScore,
        homeTeam,
        awayTeam,
    );

    return {
        id: pickString(row, ['meeting_id', 'meetingId', 'id']),
        date,
        time,
        status,
        homeTeam,
        awayTeam,
        homeTeamId,
        awayTeamId,
        homeClubId: pickString(row, ['team_home_club_id', 'homeClubId']),
        awayClubId: pickString(row, ['team_away_club_id', 'awayClubId']),
        homeScore,
        awayScore,
        ownScore,
        opponentScore,
        locationLabel: pickString(location, ['label', 'name']) ?? pickString(row, ['location_label']),
        locationCity: pickString(location, ['city']) ?? pickString(row, ['location_city']),
        roundType: pickString(row, ['round_type', 'roundType']),
        roundName: pickString(row, ['round_name', 'roundName']),
    };
}

export function buildScheduleSummary(matches: TeamScheduleMatch[], team: TeamContext): ScheduleSummary {
    const summary: ScheduleSummary = {
        played: 0,
        open: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        nextMatch: undefined,
    };

    const now = new Date();

    for (const match of matches) {
        if (match.status === 'completed') {
            summary.played += 1;

            const result = getOwnResult(match, team);
            if (result) {
                if (result.own > result.opponent) summary.wins += 1;
                else if (result.own < result.opponent) summary.losses += 1;
                else summary.draws += 1;
            }

            continue;
        }

        summary.open += 1;

        const matchDate = parseDate(match.date);
        if (!matchDate || matchDate < now) continue;

        const currentNextDate = parseDate(summary.nextMatch?.date);
        if (!summary.nextMatch || !currentNextDate || matchDate < currentNextDate) {
            summary.nextMatch = match;
        }
    }

    return summary;
}

export function getOwnResult(match: TeamScheduleMatch, team: TeamContext) {
    const ownScore = toNumber(match.ownScore);
    const opponentScore = toNumber(match.opponentScore);

    if (ownScore !== undefined && opponentScore !== undefined) {
        return { own: ownScore, opponent: opponentScore };
    }

    const homeScore = toNumber(match.homeScore);
    const awayScore = toNumber(match.awayScore);

    if (homeScore === undefined || awayScore === undefined) return undefined;

    if (isOwnTeam(match.homeTeam, match.homeTeamId, team)) {
        return { own: homeScore, opponent: awayScore };
    }

    if (isOwnTeam(match.awayTeam, match.awayTeamId, team)) {
        return { own: awayScore, opponent: homeScore };
    }

    return undefined;
}

export function getOpponentName(match: TeamScheduleMatch, team: TeamContext) {
    if (isOwnTeam(match.homeTeam, match.homeTeamId, team)) return match.awayTeam;
    if (isOwnTeam(match.awayTeam, match.awayTeamId, team)) return match.homeTeam;
    return undefined;
}

export function isOwnTeam(teamName?: string, teamId?: string, team?: TeamContext) {
    if (!team) return false;

    if (teamId && String(teamId) === String(team.teamId)) return true;

    return normalizeTeamKey(teamName) === normalizeTeamKey(team.teamName);
}

export function normalizeMatchStatus(
    rawStatus?: string,
    homeScore?: string,
    awayScore?: string,
    homeTeam?: string,
    awayTeam?: string,
): TeamScheduleMatch['status'] {
    // Planned matches come with 0:0, so the status decides and not the result.
    const status = mapScheduleStatus(rawStatus, undefined, homeTeam, awayTeam, homeScore, awayScore);

    return status === 'completed' || status === 'free' ? status : 'scheduled';
}

export function teamMatchStatusLabel(status: TeamScheduleMatch['status'], t: ReturnType<typeof useI18n>['t']) {
    switch (status) {
        case 'completed':
            return t('status.completed');
        case 'free':
            return t('status.free');
        case 'scheduled':
        default:
            return t('team.open');
    }
}

export function roundFilterLabel(filter: RoundFilter, t: ReturnType<typeof useI18n>['t']) {
    switch (filter) {
        case 'vr':
            return t('team.firstHalf');
        case 'rr':
            return t('team.secondHalf');
        case 'gesamt':
        default:
            return t('team.totalRound');
    }
}

export function filterScheduleByRound(matches: TeamScheduleMatch[], filter: RoundFilter) {
    if (filter === 'gesamt') return matches;

    return matches.filter((match) => inferScheduleRound(match) === filter);
}

export function inferScheduleRound(match: TeamScheduleMatch): 'vr' | 'rr' {
    const roundType = cleanValue(match.roundType);

    if (roundType === '0') return 'vr';
    if (roundType === '1') return 'rr';

    const roundName = normalizeKey(match.roundName);

    if (
        roundName.includes('rück') ||
        roundName.includes('rueck') ||
        roundName.includes('rr')
    ) {
        return 'rr';
    }

    if (
        roundName.includes('hin') ||
        roundName.includes('vor') ||
        roundName.includes('vr')
    ) {
        return 'vr';
    }

    const date = parseDate(match.date);

    if (date) {
        const month = date.getMonth() + 1;
        return month >= 7 && month <= 12 ? 'vr' : 'rr';
    }

    return 'vr';
}

export function flattenMeetingGroups(value: unknown): unknown[] {
    const groups = arrayValue(value);
    const result: unknown[] = [];

    for (const group of groups) {
        if (Array.isArray(group)) {
            result.push(...group);
            continue;
        }

        const record = asRecord(group);

        if (!record) continue;

        for (const nestedValue of Object.values(record)) {
            if (Array.isArray(nestedValue)) {
                result.push(...nestedValue);
            }
        }
    }

    return result;
}
