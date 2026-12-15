import type { RichTableRow } from '../types';

export function normalizeComparable(value?: string) {
    return String(value ?? '').trim().toLowerCase();
}

export function pickString(row: RichTableRow, keys: string[]) {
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

export function joinPair(left?: string, right?: string) {
    if (!left && !right) return undefined;
    return `${left ?? '0'}:${right ?? '0'}`;
}

export function joinRecord(wins?: string, draws?: string, losses?: string) {
    if (!wins && !draws && !losses) return undefined;
    return `${wins ?? '0'}-${draws ?? '0'}-${losses ?? '0'}`;
}

export function toNumber(value: unknown) {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : undefined;
}
