import type { ClubTeam } from '@/src/types/tttracker';
import type { ClubAddress, ClubInfo, ClubOfficial, ClubPlayer, RichObject } from '../types';
import { valueToString, toNumber } from './values';

function asRichObject(value: unknown): RichObject {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as RichObject) : {};
}

function cleanText(value: unknown) {
    const text = valueToString(value)?.trim();
    return text ? text : undefined;
}

function normalizeClubAddress(value: unknown): ClubAddress {
    const row = asRichObject(value);

    return {
        label: cleanText(row.label),
        name: cleanText(row.name),
        street: cleanText(row.street),
        zipcode: cleanText(row.zipcode),
        city: cleanText(row.city),
        website: cleanText(row.website),
        note: cleanText(row.note),
        email: cleanText(row.email),
        phone: cleanText(row.phone),
    };
}

// Response of /api/clubs/:org/:nr/info, the backend delivers the fields already prepared.
export function normalizeClubInfo(response: unknown): ClubInfo {
    const root = asRichObject(response);
    const data = asRichObject(root.data ?? root);
    const foundationYear = toNumber(data.foundationYear);

    return {
        clubName: cleanText(data.clubName),
        logoUrl: cleanText(data.logoUrl),
        region: cleanText(data.region),
        foundationYear: foundationYear && foundationYear > 1800 ? foundationYear : undefined,
        organizationName: cleanText(data.organizationName),
        contact: data.contact ? normalizeClubAddress(data.contact) : undefined,
        venues: Array.isArray(data.venues) ? data.venues.map(normalizeClubAddress) : [],
        officials: (Array.isArray(data.officials) ? data.officials : [])
            .map((entry): ClubOfficial | null => {
                const row = asRichObject(entry);
                const name = cleanText(row.name);

                return name
                    ? { role: cleanText(row.role), name, email: cleanText(row.email), phone: cleanText(row.phone) }
                    : null;
            })
            .filter((official) => official !== null),
    };
}

// click-tt schreibt Kontakte als "Nachname, Vorname"
export function formatPersonName(value?: string) {
    if (!value) return undefined;

    const parts = value.split(',').map((part) => part.trim()).filter(Boolean);
    return parts.length === 2 ? `${parts[1]} ${parts[0]}` : value;
}

// "Abteilungsleiter*in/1. Vorsitzende*r" may wrap after the slash.
export function formatOfficialRole(value?: string) {
    return value?.replace(/\s*\/\s*/g, ' / ');
}

// Key figures for the header: table leader among the teams, TTR average and best value of the players.
export function summarizeClub(teams: ClubTeam[], players: ClubPlayer[]) {
    const leaders = teams.filter((team) => toNumber(team.tableRank) === 1).length;
    const ratings = players
        .map((player) => toNumber(player.ttr))
        .filter((value): value is number => value !== undefined && value > 0);

    return {
        teamCount: teams.length,
        leaders,
        playerCount: players.length,
        averageTtr: ratings.length > 0 ? Math.round(ratings.reduce((sum, value) => sum + value, 0) / ratings.length) : undefined,
        topTtr: ratings.length > 0 ? Math.max(...ratings) : undefined,
    };
}
