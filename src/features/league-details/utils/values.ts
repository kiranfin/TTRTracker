export { pickString, valueToString, toNumber } from '@/src/utils/rowValues';

export function normalizeComparable(value?: string) {
    return String(value ?? '').trim().toLowerCase();
}

export function joinPair(left?: string, right?: string) {
    if (!left && !right) return undefined;
    return `${left ?? '0'}:${right ?? '0'}`;
}

export function joinRecord(wins?: string, draws?: string, losses?: string) {
    if (!wins && !draws && !losses) return undefined;
    return `${wins ?? '0'}-${draws ?? '0'}-${losses ?? '0'}`;
}
