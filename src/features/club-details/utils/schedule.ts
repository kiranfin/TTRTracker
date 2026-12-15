import type { ClubTeam, ScheduleMatch } from '@/src/types/tttracker';
import { formatDate } from '@/src/utils/normalizers';
import { normalizeTeamKey } from '@/src/utils/teamKey';
import type { ClubScheduleMatch, ScheduleDateGroup } from '../types';
import { getDateKey, compareDateKeys, parseMatchDate, getTimeValue } from './dates';

export function groupScheduleByDate(matches: ClubScheduleMatch[]): ScheduleDateGroup[] {
    const groups = new Map<string, ScheduleDateGroup>();

    for (const match of sortSchedule(matches)) {
        const dateKey = getDateKey(match.date);
        const dateLabel = match.date ? formatDate(match.date) : 'Ohne Datum';

        const group =
            groups.get(dateKey) ??
            {
                dateKey,
                dateLabel,
                matches: [],
            };

        group.matches.push(match);
        groups.set(dateKey, group);
    }

    return [...groups.values()].sort((left, right) => compareDateKeys(left.dateKey, right.dateKey));
}

export function sortSchedule(matches: ClubScheduleMatch[]) {
    return [...matches].sort((left, right) => {
        const leftDate = parseMatchDate(left.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const rightDate = parseMatchDate(right.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;

        if (leftDate !== rightDate) return leftDate - rightDate;

        return getTimeValue(left.time) - getTimeValue(right.time);
    });
}

export function dedupeSchedule(matches: ClubScheduleMatch[]) {
    const seen = new Set<string>();
    const result: ClubScheduleMatch[] = [];

    for (const match of matches) {
        const key = getScheduleMatchKey(match);

        if (seen.has(key)) continue;

        seen.add(key);
        result.push(match);
    }

    return result;
}

export function getScheduleMatchKey(match: ClubScheduleMatch) {
    return (
        [
            match.id,
            match.date,
            match.time,
            normalizeTeamKey(match.homeTeam),
            normalizeTeamKey(match.awayTeam),
            match.homeScore,
            match.awayScore,
        ]
            .filter((value) => value !== undefined && value !== null && value !== '')
            .join('|') || Math.random().toString(36)
    );
}

export function isMatchForAnyTeam(match: ScheduleMatch, teamNames: string[]) {
    return teamNames.some((teamName) => isMatchForTeam(match, teamName));
}

export function isMatchForTeam(match: ScheduleMatch, teamName?: string) {
    const teamKey = normalizeTeamKey(teamName);
    if (!teamKey) return false;

    return normalizeTeamKey(match.homeTeam) === teamKey || normalizeTeamKey(match.awayTeam) === teamKey;
}

export function findMatchedTeamName(match: ScheduleMatch, teamNames: string[]) {
    return teamNames.find((teamName) => isMatchForTeam(match, teamName));
}

export function getTeamKey(team: ClubTeam, index: number) {
    return [
        team.association,
        team.groupId,
        team.id,
        team.season,
        team.leagueSlug,
        team.teamName,
        index,
    ]
        .filter(Boolean)
        .join('-');
}
