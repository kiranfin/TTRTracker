import { ttApi } from '@/src/api/tttracker';
import { parseOptionalNumber } from '@/src/features/home/utils';
import { getMeClub } from '@/src/storage/meClub';
import { getMePlayerName } from '@/src/storage/mePlayer';
import { getNotificationState, updateNotificationState } from '@/src/storage/notifications';
import { parseDateValue } from '@/src/utils/dates';
import { presentNow } from '../notify';
import { localeFor } from '../texts';
import { toDayKey, type CheckContext } from './context';

// Stichtage des Q-TTR (Tag und Monat). Der Wert wird am Folgetag eingefroren und dann bei myTischtennis sichtbar.
const CUTOFFS = [
    { month: 2, day: 11 },
    { month: 5, day: 11 },
    { month: 8, day: 11 },
    { month: 12, day: 11 },
];

const DAY_MS = 24 * 60 * 60 * 1000;
// So lange nach dem Stichtag wird täglich nach dem neuen Wert gesucht.
const WINDOW_DAYS = 14;
const HISTORY_MAX_AGE_MS = 6 * 60 * 60 * 1000;

function startOfDay(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Letzter Stichtag bis heute (die aktive Periode) und der davor. */
export function getQttrPeriods(now: Date) {
    const today = startOfDay(now);
    const past: Date[] = [];

    for (const year of [today.getFullYear() - 1, today.getFullYear()]) {
        for (const cutoff of CUTOFFS) {
            const date = new Date(year, cutoff.month - 1, cutoff.day);

            if (date.getTime() <= today.getTime()) past.push(date);
        }
    }

    past.sort((left, right) => left.getTime() - right.getTime());

    return { current: past[past.length - 1], previous: past[past.length - 2] };
}

type QttrReading = {
    value: number;
    // Nur mit myTischtennis Verbindung sicher bekannt: gehört der Wert zur neuen Periode?
    inCurrentPeriod?: boolean;
};

async function readQttr(ctx: CheckContext, periodStart: Date): Promise<QttrReading | null> {
    if (ctx.hasSession) {
        // Der Verlauf, den der TTR Check schon geholt hat, wird wiederverwendet.
        const result = await ctx.loadHistory(HISTORY_MAX_AGE_MS);

        if (result.status !== 'ok') return null;

        const value = parseOptionalNumber(result.response.data.qttr);

        if (value === undefined) return null;

        const date = parseDateValue(result.response.data.qttrDate);

        // Einen Tag Toleranz, falls der Wert zum Stichtag selbst datiert ist.
        return { value, inCurrentPeriod: date ? date.getTime() >= periodStart.getTime() - DAY_MS : undefined };
    }

    if (!ctx.nuid) return null;

    const [club, name] = await Promise.all([getMeClub(), getMePlayerName()]);

    if (!club && !name) return null;

    try {
        const response = await ttApi.getPlayerRating(
            ctx.nuid,
            {
                organization: club?.organization,
                clubNumber: club?.clubNumber,
                clubName: club?.clubName ?? club?.title,
                name: name ?? undefined,
            },
            { maxAgeMs: HISTORY_MAX_AGE_MS },
        );

        const rating = response.data.rating;

        return rating ? { value: rating.value } : null;
    } catch {
        return null;
    }
}

/**
 * Neuer Q-TTR: ab dem Tag nach einem Stichtag täglich prüfen, bis der neue Wert da ist oder 14 Tage um sind.
 * Gleicher Wert wird trotzdem einmal gemeldet, wenn sein Datum zur neuen Periode passt (nur mit Verbindung
 * erkennbar, sonst nur bei Änderung).
 */
export async function runQttrCheck(ctx: CheckContext) {
    if (!ctx.settings.qttr || !ctx.nuid) return;

    const state = await getNotificationState();
    const today = toDayKey(ctx.now);
    const { current, previous } = getQttrPeriods(ctx.now);
    const periodKey = toDayKey(current);
    const daysSince = Math.round((startOfDay(ctx.now).getTime() - current.getTime()) / DAY_MS);
    const hasBaseline = state.lastQttr !== undefined && state.lastQttrPeriod !== undefined;

    // Diese Periode ist erledigt, oder der Stichtag selbst ist noch nicht vorbei.
    if (hasBaseline && (state.lastQttrPeriod === periodKey || daysSince < 1)) return;

    if (!ctx.force && state.lastQttrCheckDay === today) return;

    const reading = await readQttr(ctx, current);

    if (!reading) return;

    const { value } = reading;

    // Erster Lauf: nur die Baseline anlegen.
    if (!hasBaseline) {
        await updateNotificationState({ lastQttr: value, lastQttrPeriod: periodKey, lastQttrCheckDay: today });
        return;
    }

    const inWindow = daysSince <= WINDOW_DAYS;
    const changed = value !== state.lastQttr;

    if (inWindow && (changed || reading.inCurrentPeriod === true)) {
        const delta = value - (state.lastQttr as number);
        const month = previous.toLocaleDateString(localeFor(ctx.language), { month: 'long' });

        await updateNotificationState({ lastQttr: value, lastQttrPeriod: periodKey, lastQttrCheckDay: today });

        await presentNow({
            channel: 'qttr',
            title: ctx.t('notifications.qttrTitle'),
            body:
                delta === 0
                    ? ctx.t('notifications.qttrBodySame', { value, month })
                    : ctx.t('notifications.qttrBody', { value, delta: delta > 0 ? `+${delta}` : String(delta), month }),
            target: { type: 'player', nuid: ctx.nuid },
        });

        return;
    }

    if (!inWindow) {
        // Das Fenster ist zu, der Wert zählt still als neue Baseline.
        await updateNotificationState({ lastQttr: value, lastQttrPeriod: periodKey, lastQttrCheckDay: today });
        return;
    }

    await updateNotificationState({ lastQttrCheckDay: today });
}
