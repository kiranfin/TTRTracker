import { useI18n } from '@/src/i18n/I18nProvider';
import { cleanValue } from './values';

export function parseDate(value?: string) {
    const raw = cleanValue(value);
    if (!raw) return undefined;

    const date = new Date(raw);
    if (!Number.isNaN(date.getTime())) return date;

    const germanMatch = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
    if (germanMatch) {
        const year =
            germanMatch[3].length === 2 ? 2000 + Number(germanMatch[3]) : Number(germanMatch[3]);

        return new Date(year, Number(germanMatch[2]) - 1, Number(germanMatch[1]));
    }

    return undefined;
}

export function formatDateLabel(value?: string, language: ReturnType<typeof useI18n>['language'] = 'de') {
    const date = parseDate(value);
    if (!date) return cleanValue(value) ?? '-';

    return new Intl.DateTimeFormat(languageToLocale(language), {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
    }).format(date);
}

export function formatTimeLabel(value?: string, language: ReturnType<typeof useI18n>['language'] = 'de') {
    const date = parseDate(value);
    if (!date) return undefined;

    const hours = date.getHours();
    const minutes = date.getMinutes();

    if (hours === 0 && minutes === 0) return undefined;

    return new Intl.DateTimeFormat(languageToLocale(language), {
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

export function languageToLocale(language: ReturnType<typeof useI18n>['language']) {
    return language === 'en' ? 'en-US' : 'de-DE';
}

export function formatPercent(value?: number) {
    if (value === undefined || Number.isNaN(value)) return '-';
    return `${Math.round(value * 100)}%`;
}
