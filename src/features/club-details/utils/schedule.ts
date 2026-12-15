import { parseMatchDate, startOfDay } from '@/src/utils/dates';
import type { ClubTeam, ScheduleMatch } from '@/src/types/tttracker';
import { formatDate } from '@/src/utils/normalizers';

import { normalizeTeamKey } from '@/src/utils/teamKey';

import type { ClubScheduleMatch, ScheduleDateGroup } from '../types';
import { getDateKey, compareDateKeys, getTimeValue } from './dates';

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

/** all: whole season, upcoming/past: relative to today, custom: freely chosen period */
export type ScheduleFilter = 'all' | 'upcoming' | 'past' | 'custom';

/** A meeting that is still to be played or running, today or later. */
export function isUpcomingMatch(match: ClubScheduleMatch) {
    if (match.status !== 'scheduled' && match.status !== 'live') return false;

    const date = parseMatchDate(match.date);
    if (!date) return false;

    return date.getTime() >= startOfDay(new Date()).getTime();
}

/** A meeting on an earlier day or one that is already completed. */
export function isPastMatch(match: ClubScheduleMatch) {
    const date = parseMatchDate(match.date);
    if (!date) return false;

    return date.getTime() < startOfDay(new Date()).getTime() || match.status === 'completed';
}

/** Soonest upcoming meeting by date, then by time. */
export function findNextMatch(matches: ClubScheduleMatch[]): ClubScheduleMatch | null {
    return (
        matches.filter(isUpcomingMatch).sort((left, right) => {
            const leftDate = parseMatchDate(left.date)?.getTime() ?? 0;
            const rightDate = parseMatchDate(right.date)?.getTime() ?? 0;

            return leftDate !== rightDate ? leftDate - rightDate : getTimeValue(left.time) - getTimeValue(right.time);
        })[0] ?? null
    );
}

/** Upcoming and past filter the loaded season locally, the other filters keep every meeting. */
export function filterScheduleMatches(matches: ClubScheduleMatch[], filter: ScheduleFilter) {
    if (filter === 'upcoming') return matches.filter(isUpcomingMatch);
    if (filter === 'past') return matches.filter(isPastMatch);
    return matches;
}
