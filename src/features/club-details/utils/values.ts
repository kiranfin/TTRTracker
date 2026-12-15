import type { RichObject } from '../types';

export function emptyToUndefined(value?: string) {
    const raw = String(value ?? '').trim();
    return raw.length > 0 ? raw : undefined;
}

export function findFirstArray(value: unknown, depth = 0): unknown[] {
    if (depth > 8) return [];

    if (Array.isArray(value)) {
        return value;
    }

    if (!value || typeof value !== 'object') {
        return [];
    }

    const object = value as RichObject;

    for (const key of ['items', 'results', 'data', 'players', 'members', 'rows', 'values', 'list']) {
        const nested = findFirstArray(object[key], depth + 1);
        if (nested.length > 0) return nested;
    }

    for (const nestedValue of Object.values(object)) {
        const nested = findFirstArray(nestedValue, depth + 1);
        if (nested.length > 0) return nested;
    }

    return [];
}

export function pickString(row: RichObject, keys: string[]) {
    for (const key of keys) {
        const value = valueToString(row[key]);
        if (value !== undefined) return value;
    }

    return undefined;
}

export function valueToString(value: unknown) {
    if (value === undefined || value === null || value === '') return undefined;
    return String(value);
}

export function toNumber(value: unknown) {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : undefined;
}
