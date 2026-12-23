import type { RichObject } from '../types';

export { pickString, valueToString, toNumber } from '@/src/utils/rowValues';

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
