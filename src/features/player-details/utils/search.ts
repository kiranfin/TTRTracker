import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { isFavorite } from '@/src/storage/favorites';
import type { ChartRangeId } from '../types';

export const PAGE_SIZE = 10;

export const PLAYER_FAVORITE_TYPE = 'player' as Parameters<typeof isFavorite>[0];

export const CHART_RANGES: {
    id: ChartRangeId;
    months?: number;
}[] = [
    { id: '6m', months: 6 },
    { id: '12m', months: 12 },
    { id: '24m', months: 24 },
    { id: 'all' },
];

export function normalizeClubLookupText(value?: string | null) {
    return (value ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

export function normalizeSearchText(value: unknown) {
    if (value === null || value === undefined) return '';
    return String(value).trim().toLowerCase();
}

export function historyEventMatchesSearch(event: NormalizedTtrHistoryEvent, query: string) {
    const normalizedQuery = normalizeSearchText(query);

    if (!normalizedQuery) return true;

    const eventRecord = event as Record<string, unknown>;

    const searchableValues: unknown[] = [
        event.title,
        event.meetingLabel,
        event.leagueName,
        event.date,
        event.time,
        eventRecord.clubName,
        eventRecord.homeClubName,
        eventRecord.awayClubName,
        eventRecord.ownClubName,
        eventRecord.otherClubName,
        eventRecord.homeTeamName,
        eventRecord.awayTeamName,
        eventRecord.teamName,
        eventRecord.opponentTeamName,
        eventRecord.homeTeam,
        eventRecord.awayTeam,
    ];

    event.matches.forEach((match) => {
        const matchRecord = match as Record<string, unknown>;

        searchableValues.push(
            match.ownPlayerName,
            match.otherPlayerName,
            matchRecord.clubName,
            matchRecord.homeClubName,
            matchRecord.awayClubName,
            matchRecord.ownClubName,
            matchRecord.otherClubName,
            matchRecord.homeTeamName,
            matchRecord.awayTeamName,
            matchRecord.teamName,
            matchRecord.opponentTeamName,
            matchRecord.homeTeam,
            matchRecord.awayTeam,
        );
    });

    return searchableValues.some((value) => normalizeSearchText(value).includes(normalizedQuery));
}
