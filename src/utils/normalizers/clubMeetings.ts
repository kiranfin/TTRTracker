import { pickString } from '@/src/utils/rowValues';

type RichObject = Record<string, unknown>;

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
