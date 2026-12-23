
import { useI18n } from '@/src/i18n/I18nProvider';

import { getCurrentSeason, parseMatchDate } from '@/src/utils/dates';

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

export function addDays(date: Date, days: number) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
}
