import type { TeamPlayer } from '../types';

export function arrayValue(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
}

export function firstNonEmptyArray(arrays: unknown[][]): unknown[] | undefined {
    return arrays.find((array) => array.length > 0);
}

export function unwrapData(value: unknown) {
    let current = value;

    for (let index = 0; index < 3; index += 1) {
        const record = asRecord(current);
        if (!record || record.data === undefined) break;
        current = record.data;
    }

    return current;
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
    return value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

export function normalizeStringRecord(record?: Record<string, unknown>) {
    if (!record) return undefined;

    return Object.fromEntries(
        Object.entries(record)
            .map(([key, value]) => [key, cleanValue(value)])
            .filter(([, value]) => Boolean(value)),
    ) as Record<string, string>;
}

export function pickString(record: Record<string, unknown> | undefined, keys: string[]) {
    if (!record) return undefined;

    for (const key of keys) {
        const value = cleanValue(record[key]);
        if (value !== undefined) return value;
    }

    return undefined;
}

export function cleanValue(value: unknown) {
    if (value === undefined || value === null) return undefined;

    const text = String(value).trim();

    if (!text || text === '-' || text.toLowerCase() === 'null' || text.toLowerCase() === 'undefined') {
        return undefined;
    }

    return text;
}

export function joinParts(parts: (string | undefined)[]) {
    const joined = parts.map(cleanValue).filter(Boolean).join(', ');
    return joined || undefined;
}

// "Marco Stefanidis", nicht "Marco, Stefanidis"
export function joinName(firstname?: string, lastname?: string) {
    const joined = [firstname, lastname].map(cleanValue).filter(Boolean).join(' ');
    return joined || undefined;
}

export function toNumber(value: unknown) {
    const numberValue = Number(String(value ?? '').replace(',', '.'));
    return Number.isFinite(numberValue) ? numberValue : undefined;
}

export function sortByRank(left: TeamPlayer, right: TeamPlayer) {
    const rankLeft = Number(left.rank ?? Number.MAX_SAFE_INTEGER);
    const rankRight = Number(right.rank ?? Number.MAX_SAFE_INTEGER);

    return rankLeft - rankRight;
}

export function hasDisplayableValues(record?: Record<string, string>) {
    return Boolean(record && Object.values(record).some((value) => cleanValue(value)));
}

export function normalizeSeasonForApi(season: string) {
    const value = season.trim();

    if (/^\d{2}--\d{2}$/.test(value)) return value;

    const shortMatch = value.match(/^(\d{2})\/(\d{2})$/);
    if (shortMatch) return `${shortMatch[1]}--${shortMatch[2]}`;

    const longMatch = value.match(/^20(\d{2})\/(\d{2})$/);
    if (longMatch) return `${longMatch[1]}--${longMatch[2]}`;

    return value;
}

export function slugifyMyttPathSegment(value: string) {
    return (
        value
            .trim()
            .replace(/ä/g, 'ae')
            .replace(/ö/g, 'oe')
            .replace(/ü/g, 'ue')
            .replace(/Ä/g, 'Ae')
            .replace(/Ö/g, 'Oe')
            .replace(/Ü/g, 'Ue')
            .replace(/ß/g, 'ss')
            .replace(/&/g, 'und')
            .replace(/\s+/g, '_')
            .replace(/[^\w-]+/g, '')
            .replace(/_+/g, '_') || 'x'
    );
}

export function normalizeKey(value?: string) {
    return (value ?? '').trim().toLowerCase();
}
