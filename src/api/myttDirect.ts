import type { PlayerTtrHistoryResponse, PlayerTtrResponse } from '../types/tttracker';
import { ApiError } from './client';
import { isDevicePaused, parseRetryAfterMs } from './devicePause';
import { noteQuota, runOnDevice } from './deviceQueue';
import { fetchWithTimeout } from './fetchTimeout';

const MYTT_API_URL = 'https://www.mytischtennis.de';
// Hängt myTischtennis, soll die App nach dieser Zeit aufgeben und den letzten Stand zeigen.
const MYTT_TIMEOUT_MS = 20_000;

export type HeadToHeadResult = {
    data: unknown[];
    error: unknown | null;
};

function asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asNumberOrNull(value: unknown) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;

    if (typeof value === 'string' && value.trim()) {
        const parsed = Number(value.replace(',', '.'));

        if (Number.isFinite(parsed)) return parsed;
    }

    return null;
}

function asStringOrNull(value: unknown) {
    return typeof value === 'string' && value.trim() ? value : null;
}

function looksLikeLoginPage(contentType: string, body: string) {
    if (!contentType.includes('text/html')) return false;

    const lower = body.toLowerCase();

    return lower.includes('type="password"') && (lower.includes('login') || lower.includes('einloggen') || lower.includes('anmelden'));
}

// myTischtennis meldet eine fehlende oder abgelaufene Anmeldung nicht mit 401, sondern mit HTTP 200 und
// {"error":{"code":"PT403","details":"Not logged in",...}}. Ohne diese Prüfung ginge die Antwort als Erfolg durch
// und die App zeigte überall leere Werte statt des Hinweises zum neu Anmelden.
const NOT_LOGGED_IN_CODE = 'PT403';
const NOT_LOGGED_IN_TEXT = /not logged in/i;
// Störung der Datenbank von myTischtennis, kommt ebenfalls als normale Antwort (wie detectUpstreamOutage im Backend).
const OUTAGE_CODE = /^PGRST00[0-3]$/;
const OUTAGE_TEXT = /database|schema cache|FetchError|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up/i;

function textOf(value: unknown) {
    return typeof value === 'string' ? value : '';
}

/** Wirft für Fehler Payloads, die keine echte Antwort sind. Andere Fehler (z.B. TTR nicht sichtbar) bleiben Daten. */
function assertUsablePayload(result: Record<string, unknown>) {
    const error = result.error;

    if (!error) return;

    const record = asRecord(error);
    const code = textOf(record.code);
    const text = typeof error === 'string' ? error : `${textOf(record.message)} ${textOf(record.details)}`;

    if (code === NOT_LOGGED_IN_CODE || NOT_LOGGED_IN_TEXT.test(text)) {
        throw new ApiError('myTischtennis-Session ist abgelaufen.', 401, 'MYTT_AUTH_EXPIRED');
    }

    if (OUTAGE_CODE.test(code) || OUTAGE_TEXT.test(text)) {
        throw new ApiError('myTischtennis hat gerade eine Störung.', 503, 'MYTT_UPSTREAM_ERROR');
    }
}

// Direkter Aufruf der drei Login Endpunkte von myTischtennis mit dem Cookie vom Gerät.
// credentials: 'omit', damit auf iOS nicht der Cookie Speicher der Plattform den Header überschreibt.
async function requestMytt(params: { method: 'GET' | 'POST'; path: string; cookie: string; body?: URLSearchParams }) {
    // Dieselbe Pause und dieselbe Warteschlange wie das Device Relay: es ist dieselbe IP und dasselbe Kontingent.
    if (isDevicePaused()) {
        throw new ApiError('myTischtennis ist gerade rate-limited. Bitte später erneut versuchen.', 429, 'MYTT_RATE_LIMITED');
    }

    const url = `${MYTT_API_URL}${params.path}`;

    const { response, text } = await runOnDevice(async () => {
        const startedAt = Date.now();
        const result = await fetchWithTimeout(
            url,
            {
                method: params.method,
                credentials: 'omit',
                headers: {
                    Accept: 'application/json',
                    Cookie: params.cookie,
                    ...(params.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
                },
                body: params.body?.toString(),
            },
            MYTT_TIMEOUT_MS,
        );

        noteQuota(result.headers.get('ratelimit'), { method: params.method, url, status: result.status, durationMs: Date.now() - startedAt });

        return { response: result, text: await result.text() };
    });

    if ([401, 403, 419].includes(response.status) || looksLikeLoginPage(response.headers.get('content-type') ?? '', text)) {
        throw new ApiError('myTischtennis-Session ist abgelaufen.', 401, 'MYTT_AUTH_EXPIRED');
    }

    // Bremst myTischtennis die IP des Geräts (bei Mobilfunk oft mit vielen anderen geteilt), übernimmt das Backend.
    if (response.status === 429) {
        throw new ApiError('myTischtennis ist gerade rate-limited. Bitte später erneut versuchen.', 429, 'MYTT_RATE_LIMITED', {
            retryAfterMs: parseRetryAfterMs(response.headers.get('retry-after')),
        });
    }

    if (!response.ok) {
        throw new ApiError(`myTischtennis-Fehler ${response.status}`, response.status, 'MYTT_UPSTREAM_ERROR');
    }

    let result: Record<string, unknown>;

    try {
        result = asRecord(JSON.parse(text));
    } catch {
        throw new ApiError('myTischtennis lieferte keine gültige Antwort.', 502, 'MYTT_UPSTREAM_ERROR');
    }

    assertUsablePayload(result);

    return result;
}

export const myttDirect = {
    async getPlayerTtr(cookie: string, nuid: string): Promise<PlayerTtrResponse> {
        const result = await requestMytt({ method: 'GET', path: `/api/ttr/player/${encodeURIComponent(nuid)}`, cookie });
        const ttr = asNumberOrNull(result.ttr);
        const error = result.error ?? null;

        return {
            data: { nuid, available: error === null && ttr !== null, ttr, error },
            meta: { source: 'device', fetchedAt: new Date().toISOString() },
            raw: result,
        };
    },

    async getPlayerTtrHistory(cookie: string, nuid: string): Promise<PlayerTtrHistoryResponse> {
        const result = await requestMytt({ method: 'GET', path: `/api/ttr/history/${encodeURIComponent(nuid)}`, cookie });
        const error = result.error ?? null;

        return {
            data: {
                nuid,
                available: error === null,
                ttr: asNumberOrNull(result.ttr),
                qttr: asNumberOrNull(result.vq_ttr) ?? asNumberOrNull(result.ttr_last_fixed),
                qttrDate: asStringOrNull(result.ttr_last_fixed_date),
                maxTtr: asNumberOrNull(result.max_ttr),
                ttrDate: asStringOrNull(result.ttr_date),
                maxTtrDate: asStringOrNull(result.max_ttr_date),
                clubName: asStringOrNull(result.club_name),
                personName: asStringOrNull(result.person_name),
                events: Array.isArray(result.event) ? result.event : [],
                error,
            },
            meta: { source: 'device', fetchedAt: new Date().toISOString() },
            raw: result,
        };
    },

    async getHeadToHead(cookie: string, otherUser: string): Promise<HeadToHeadResult> {
        const result = await requestMytt({
            method: 'POST',
            path: '/api/head-to-head',
            cookie,
            body: new URLSearchParams({ other_user: otherUser }),
        });

        return { data: Array.isArray(result.data) ? result.data : [], error: result.error ?? null };
    },
};
