import { useI18n } from '@/src/i18n/I18nProvider';
import { getCurrentSeason } from '@/src/utils/dates';
import { valueToString } from './values';

export function formatDateLabel(value: string | undefined, language: ReturnType<typeof useI18n>['language']) {
    const date = parseMatchDate(value);
    if (!date) return valueToString(value) ?? '-';

    return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
    }).format(date);
}

export function normalizeSeasonLabel(value?: string) {
    return formatSeasonLabel(value).trim().toLowerCase();
}

export function formatSeasonLabel(value?: string) {
    return String(value || getCurrentSeason()).replace(/--/g, '/');
}

export function parseMatchDate(value?: string) {
    const raw = String(value ?? '').trim();
    if (!raw) return undefined;

    const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) {
        return startOfDay(
            new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3])),
        );
    }

    const germanMatch = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
    if (germanMatch) {
        const year =
            germanMatch[3].length === 2 ? 2000 + Number(germanMatch[3]) : Number(germanMatch[3]);

        return startOfDay(new Date(year, Number(germanMatch[2]) - 1, Number(germanMatch[1])));
    }

    const fallback = new Date(raw);
    return Number.isNaN(fallback.getTime()) ? undefined : startOfDay(fallback);
}

export function startOfDay(date: Date) {
    const next = new Date(date);
    next.setHours(0, 0, 0, 0);
    return next;
}

export function addDays(date: Date, days: number) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
}
