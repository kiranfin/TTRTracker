import { isFavorite } from '@/src/storage/favorites';
import { emptyToUndefined } from './values';

export const CLUB_FAVORITE_TYPE = 'club' as Parameters<typeof isFavorite>[0];

export function getClubFavoriteIds(organization?: string, clubNumber?: string, routeClubKey?: string) {
    const ids = new Set<string>();
    const canonicalId = getClubFavoriteId(organization, clubNumber);
    const routeId = emptyToUndefined(routeClubKey);

    if (canonicalId) ids.add(canonicalId);
    if (clubNumber) ids.add(clubNumber);
    if (routeId && routeId.includes(':')) ids.add(routeId);

    return [...ids];
}

export function getClubFavoriteId(organization?: string, clubNumber?: string) {
    if (!organization || !clubNumber) return '';
    return [organization, clubNumber].filter(Boolean).join(':').trim();
}

export function parseClubKey(value?: string) {
    const raw = emptyToUndefined(value);
    if (!raw) return {} as { organization?: string; clubNumber?: string };

    const parts = raw.split(':');
    if (parts.length >= 2) {
        return {
            organization: emptyToUndefined(parts[0]),
            clubNumber: emptyToUndefined(parts[1]),
        };
    }

    return {
        clubNumber: raw,
    };
}
