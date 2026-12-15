import type { ScheduleMatch } from '@/src/types/tttracker';
import { mapScheduleStatus } from '@/src/utils/normalizers';
import type { ClubScheduleMatch, RichObject } from '../types';
import { splitLocalDateTime } from '@/src/utils/dates';
import { findMatchedTeamName } from './schedule';
import { pickString } from './values';

export const TEAM_HOME_KEYS = [
    'team_home',
    'teamHome',
    'home_team',
    'homeTeam',
    'home',
    'home_name',
    'teamHomeName',
    'team_home_name',
];

export const TEAM_AWAY_KEYS = [
    'team_away',
    'teamAway',
    'away_team',
    'awayTeam',
    'away',
    'away_name',
    'teamAwayName',
    'team_away_name',
];

export const MEETING_ID_KEYS = [
    'meeting_id',
    'meetingId',
    'meeting',
    'id',
    'game_id',
    'gameId',
    'match_id',
    'matchId',
];

export const MEETING_DATE_KEYS = [
    'date',
    'meeting_date',
    'meetingDate',
    'start_date',
    'startDate',
    'datetime',
    'date_time',
    'dateTime',
    'start_time',
    'startTime',
];

export function normalizeClubScheduleResponse(response: unknown, teamNames: string[], teamIds: string[] = []) {
    const meetings = collectClubMeetings(response);

    return meetings
        .map((meeting, index) => normalizeClubScheduleMeeting(meeting, index, teamNames, teamIds))
        .filter((match): match is ClubScheduleMatch => Boolean(match));
}

export function collectClubMeetings(value: unknown): unknown[] {
    const result: unknown[] = [];
    collectClubMeetingsInto(value, result);

    const seen = new Set<string>();

    return result.filter((item) => {
        const key = JSON.stringify(item);

        if (seen.has(key)) {
            return false;
        }

        seen.add(key);
        return true;
    });
}

export function collectClubMeetingsInto(value: unknown, result: unknown[], depth = 0) {
    if (depth > 10 || value === null || value === undefined) {
        return;
    }

    if (Array.isArray(value)) {
        for (const item of value) {
            collectClubMeetingsInto(item, result, depth + 1);
        }

        return;
    }

    if (typeof value !== 'object') {
        return;
    }

    const object = value as RichObject;

    if (looksLikeClubMeeting(object)) {
        result.push(object);
        return;
    }

    for (const key of ['meetings', 'matches', 'rows', 'items', 'data', 'meetings_by_date', 'meetingsByDate']) {
        if (key in object) {
            collectClubMeetingsInto(object[key], result, depth + 1);
        }
    }

    for (const nestedValue of Object.values(object)) {
        collectClubMeetingsInto(nestedValue, result, depth + 1);
    }
}

export function looksLikeClubMeeting(row: RichObject) {
    const hasHomeTeam = Boolean(pickDeepString(row, TEAM_HOME_KEYS));
    const hasAwayTeam = Boolean(pickDeepString(row, TEAM_AWAY_KEYS));
    const hasAnyTeam = hasHomeTeam || hasAwayTeam;
    const hasId = Boolean(pickDeepString(row, MEETING_ID_KEYS));
    const hasDate = Boolean(pickDeepString(row, MEETING_DATE_KEYS));
    const hasStatus = Boolean(pickDeepString(row, ['state', 'status', 'meeting_state', 'meetingState']));

    return Boolean((hasAnyTeam && (hasDate || hasId || hasStatus)) || (hasId && hasDate));
}

export function normalizeClubScheduleMeeting(
    value: unknown,
    index: number,
    teamNames: string[],
    teamIds: string[] = [],
): ClubScheduleMatch | null {
    if (!value || typeof value !== 'object') {
        return null;
    }

    const raw = value as RichObject;

    const homeTeam = pickDeepString(raw, TEAM_HOME_KEYS) ?? 'Heim';
    const awayTeam = pickDeepString(raw, TEAM_AWAY_KEYS) ?? 'Gast';

    const id = pickDeepString(raw, MEETING_ID_KEYS);

    // UTC-Zeitstempel in lokales Datum und lokale Uhrzeit umrechnen
    const start = splitLocalDateTime(pickDeepString(raw, MEETING_DATE_KEYS));
    const date = start.date;

    const time =
        pickDeepString(raw, ['time', 'start_time_label', 'startTimeLabel']) ??
        start.time ??
        extractTimeFromDateValue(date);

    const homeScore = pickDeepString(raw, [
        'matches_won',
        'matchesWon',
        'home_score',
        'homeScore',
        'score_home',
        'scoreHome',
        'sets_home',
    ]);

    const awayScore = pickDeepString(raw, [
        'matches_lost',
        'matchesLost',
        'away_score',
        'awayScore',
        'score_away',
        'scoreAway',
        'sets_away',
    ]);

    const leagueName = pickDeepString(raw, [
        'league_name',
        'leagueName',
        'league',
        'group_name',
        'groupName',
        'class_name',
        'className',
    ]);

    const roundName = pickDeepString(raw, [
        'round_name',
        'roundName',
        'round',
        'game_day',
        'gameDay',
        'match_day',
        'matchDay',
    ]);

    const meetingNumber = pickDeepString(raw, [
        'meeting_number',
        'meetingNumber',
        'match_number',
        'matchNumber',
        'number',
    ]);

    // In the team list the team is only called "Erwachsene II", in the schedule "TTV Pleidelsheim II".
    // So we find the own side first via the team ID.
    const homeTeamId = pickDeepString(raw, ['team_home_id', 'homeTeamId']);
    const awayTeamId = pickDeepString(raw, ['team_away_id', 'team_guest_id', 'awayTeamId']);
    const ownTeamById =
        homeTeamId && teamIds.includes(homeTeamId)
            ? homeTeam
            : awayTeamId && teamIds.includes(awayTeamId)
                ? awayTeam
                : undefined;

    const rawStatus = pickDeepString(raw, ['state', 'status', 'meeting_state', 'meetingState']);
    const status = mapScheduleStatus(rawStatus, raw.live, homeTeam, awayTeam, homeScore, awayScore);

    return {
        id: id ?? `${date ?? 'no-date'}-${homeTeam}-${awayTeam}-${index}`,
        date,
        time,
        homeTeam,
        awayTeam,
        homeScore,
        awayScore,
        status,
        leagueName,
        roundName,
        meetingNumber,
        homeTeamId,
        awayTeamId,
        homeClubId: pickDeepString(raw, ['team_home_club_id', 'homeClubId']),
        awayClubId: pickDeepString(raw, ['team_away_club_id', 'awayClubId']),
        association: pickDeepString(raw, ['league_org_short_name', 'association']),
        clubTeamName: ownTeamById ?? findMatchedTeamName(
            {
                homeTeam,
                awayTeam,
            } as ScheduleMatch,
            teamNames,
        ),
    } as ClubScheduleMatch;
}

export function pickDeepString(row: RichObject, keys: string[]) {
    for (const key of keys) {
        const value = row[key];

        if (value === undefined || value === null || value === '') {
            continue;
        }

        if (typeof value === 'string' || typeof value === 'number') {
            return String(value);
        }

        if (typeof value === 'object' && !Array.isArray(value)) {
            const nested = value as RichObject;
            const nestedValue = pickString(nested, [
                'name',
                'team_name',
                'teamName',
                'label',
                'title',
                'display_name',
                'displayName',
                'value',
            ]);

            if (nestedValue !== undefined) {
                return nestedValue;
            }
        }
    }

    return undefined;
}

export function extractTimeFromDateValue(value?: string) {
    const raw = String(value ?? '').trim();

    const isoTime = raw.match(/T(\d{2}):(\d{2})/);
    if (isoTime) {
        return `${isoTime[1]}:${isoTime[2]}`;
    }

    const plainTime = raw.match(/\b(\d{1,2}):(\d{2})\b/);
    if (plainTime) {
        return `${plainTime[1].padStart(2, '0')}:${plainTime[2]}`;
    }

    return undefined;
}
