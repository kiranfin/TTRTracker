import { ApiError } from '@/src/api/client';
import { hasLocalMyttSession } from '@/src/api/myttData';
import { ttApi } from '@/src/api/tttracker';
import type { AppLanguage } from '@/src/i18n';
import { getMePlayerNuid } from '@/src/storage/mePlayer';
import type { NotificationSettings } from '@/src/storage/notifications';
import type { PlayerTtrHistoryResponse } from '@/src/types/tttracker';
import type { Translate } from '../texts';

export type HistoryResult =
    | { status: 'ok'; response: PlayerTtrHistoryResponse }
    // Nur der letzte gespeicherte Stand, myTischtennis war nicht erreichbar oder bremst.
    | { status: 'stale' }
    | { status: 'expired' }
    | { status: 'unavailable' };

// Alles, was die Checks eines Laufs teilen. Der Verlauf wird höchstens einmal pro Lauf geholt.
export type CheckContext = {
    settings: NotificationSettings;
    t: Translate;
    language: AppLanguage;
    now: Date;
    // Ohne Tageslimit und Uhrzeitfenster prüfen (Debug Button, Einschalten in den Einstellungen)
    force: boolean;
    nuid: string | null;
    hasSession: boolean;
    loadHistory: (maxAgeMs: number) => Promise<HistoryResult>;
};

const pad = (value: number) => String(value).padStart(2, '0');

/** Lokaler Kalendertag als "2026-11-06". */
export function toDayKey(date: Date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export async function createCheckContext(params: {
    settings: NotificationSettings;
    t: Translate;
    language: AppLanguage;
    force: boolean;
}): Promise<CheckContext> {
    const [nuid, hasSession] = await Promise.all([getMePlayerNuid(), hasLocalMyttSession()]);

    let history: Promise<HistoryResult> | null = null;

    async function fetchHistory(maxAgeMs: number): Promise<HistoryResult> {
        if (!nuid || !hasSession) return { status: 'unavailable' };

        try {
            const response = await ttApi.getPlayerTtrHistory(nuid, { maxAgeMs });

            if (response.meta?.source === 'stale') return { status: 'stale' };
            if (response.data.error) return { status: 'unavailable' };

            return { status: 'ok', response };
        } catch (error) {
            return { status: error instanceof ApiError && error.code === 'MYTT_AUTH_EXPIRED' ? 'expired' : 'unavailable' };
        }
    }

    return {
        ...params,
        now: new Date(),
        nuid,
        hasSession,
        loadHistory(maxAgeMs) {
            history ??= fetchHistory(maxAgeMs);

            return history;
        },
    };
}
