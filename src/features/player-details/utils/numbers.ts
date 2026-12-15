export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isFiniteNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value);
}

export function parseOptionalNumber(value: unknown) {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : undefined;
    }

    if (typeof value !== 'string') return undefined;

    const cleaned = value
        .trim()
        .replace(/[^\d,.-]/g, '');

    if (!cleaned) return undefined;

    const normalized = cleaned.includes(',') && cleaned.includes('.')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.includes(',') && !cleaned.includes('.')
            ? cleaned.replace(',', '.')
            : /^\d{1,3}(\.\d{3})+$/.test(cleaned)
                ? cleaned.replace(/\./g, '')
                : cleaned;

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : undefined;
}

export function formatOptionalNumber(value: number | null | undefined) {
    return isFiniteNumber(value) ? String(value) : '—';
}

export function formatSignedNumber(value: number | null | undefined) {
    if (!isFiniteNumber(value)) return '—';
    return value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '±0';
}

export function formatSignedAverage(value: number | null | undefined) {
    if (!isFiniteNumber(value)) return '—';

    const rounded = Math.round(value * 10) / 10;
    const formatted = Number.isInteger(rounded)
        ? String(rounded)
        : rounded.toFixed(1).replace('.', ',');

    return rounded > 0 ? `+${formatted}` : rounded < 0 ? `−${formatted.replace('-', '')}` : formatted;
}

export function formatPercent(value: number | null | undefined) {
    if (!isFiniteNumber(value)) return '—';
    return `${Math.round(value)} %`;
}

export function parseRatioFromString(value: unknown, maxMatches?: number) {
    if (typeof value !== 'string') return undefined;

    const match = value.match(/\b(\d{1,3})\s*:\s*(\d{1,3})\b/);
    if (!match) return undefined;

    const won = Number(match[1]);
    const lost = Number(match[2]);
    const total = won + lost;

    if (!Number.isFinite(won) || !Number.isFinite(lost) || total <= 0) {
        return undefined;
    }

    if (maxMatches !== undefined && total > maxMatches) {
        return undefined;
    }

    if (maxMatches === undefined && (won > 10 || lost > 10)) {
        return undefined;
    }

    return { won, lost };
}
