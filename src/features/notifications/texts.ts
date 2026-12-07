import AsyncStorage from '@react-native-async-storage/async-storage';

import {
    DEFAULT_LANGUAGE,
    translations,
    type AppLanguage,
    type TranslationKey,
    type TranslationParams,
} from '@/src/i18n';

// Gleicher Schlüssel wie in der I18nProvider. Im Hintergrund gibt es keine React Umgebung, also auch kein useI18n.
const STORAGE_LANGUAGE = 'tttracker.language';

export type Translate = (key: TranslationKey, params?: TranslationParams) => string;

function read(key: TranslationKey, language: AppLanguage) {
    let current: unknown = translations[language];

    for (const segment of key.split('.')) {
        if (!current || typeof current !== 'object') return undefined;

        current = (current as Record<string, unknown>)[segment];
    }

    return typeof current === 'string' ? current : undefined;
}

export function createTranslator(language: AppLanguage): Translate {
    return (key, params) => {
        const template = read(key, language) ?? read(key, DEFAULT_LANGUAGE) ?? key;

        if (!params) return template;

        return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) => {
            const value = params[name];

            return value === null || value === undefined ? match : String(value);
        });
    };
}

export async function getStoredLanguage(): Promise<AppLanguage> {
    try {
        const stored = await AsyncStorage.getItem(STORAGE_LANGUAGE);

        return stored === 'en' || stored === 'de' ? stored : DEFAULT_LANGUAGE;
    } catch {
        return DEFAULT_LANGUAGE;
    }
}

export async function getTranslator() {
    const language = await getStoredLanguage();

    return { language, t: createTranslator(language) };
}

export function localeFor(language: AppLanguage) {
    return language === 'de' ? 'de-DE' : 'en-GB';
}

function pad(value: number) {
    return String(value).padStart(2, '0');
}

// "13.11." aus einem Datum
export function formatDayMonth(date: Date) {
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.`;
}

// "Fr 13.11. 19:30", die Uhrzeit nur, wenn sie bekannt ist
export function formatWhen(date: Date, time: string | undefined, language: AppLanguage) {
    const weekday = date.toLocaleDateString(localeFor(language), { weekday: 'short' }).replace('.', '');
    const label = `${weekday} ${formatDayMonth(date)}`;

    return time ? `${label} ${time}` : label;
}
