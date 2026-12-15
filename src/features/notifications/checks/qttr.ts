import { ttApi } from '@/src/api/tttracker';

import { parseOptionalNumber } from '@/src/features/home/utils';

import { getMeClub } from '@/src/storage/meClub';

import { getMePlayerName } from '@/src/storage/mePlayer';

import { getNotificationState, updateNotificationState } from '@/src/storage/notifications';

import { parseDateValue } from '@/src/utils/dates';

import { presentNow } from '../notify';

import { localeFor } from '../texts';

import { toDayKey, type CheckContext } from './context';


// Cut-off dates of the Q-TTR (day and month). The value is frozen on the following day and then visible at
// myTischtennis.
const CUTOFFS = [
    { month: 2, day: 11 },
    { month: 5, day: 11 },
    { month: 8, day: 11 },
    { month: 12, day: 11 },
];

const DAY_MS = 24 * 60 * 60 * 1000;
// For this long after the cut-off date the new value is searched daily.
const WINDOW_DAYS = 14;
const HISTORY_MAX_AGE_MS = 6 * 60 * 60 * 1000;

function startOfDay(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Last cut-off date up to today (the active period) and the one before. */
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
    // Only known for sure with a myTischtennis connection: does the value belong to the new period?
    inCurrentPeriod?: boolean;
};

async function readQttr(ctx: CheckContext, periodStart: Date): Promise<QttrReading | null> {
    if (ctx.hasSession) {
        // The history the TTR check has already fetched is reused.
        const result = await ctx.loadHistory(HISTORY_MAX_AGE_MS);

        if (result.status !== 'ok') return null;

        const value = parseOptionalNumber(result.response.data.qttr);

        if (value === undefined) return null;

        const date = parseDateValue(result.response.data.qttrDate);

        // One day of tolerance in case the value is dated on the cut-off date itself.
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
 * New Q-TTR: from the day after a cut-off date check daily until the new value is there or 14 days are over.
 * The same value is still reported once if its date fits the new period (only recognizable with a connection, otherwise only on change).
 */
export async function runQttrCheck(ctx: CheckContext) {
    if (!ctx.settings.qttr || !ctx.nuid) return;

    const state = await getNotificationState();
    const today = toDayKey(ctx.now);
    const { current, previous } = getQttrPeriods(ctx.now);
    const periodKey = toDayKey(current);
    const daysSince = Math.round((startOfDay(ctx.now).getTime() - current.getTime()) / DAY_MS);
    const hasBaseline = state.lastQttr !== undefined && state.lastQttrPeriod !== undefined;

    // This period is done, or the cut-off date itself is not over yet.
    if (hasBaseline && (state.lastQttrPeriod === periodKey || daysSince < 1)) return;

    if (!ctx.force && state.lastQttrCheckDay === today) return;

    const reading = await readQttr(ctx, current);

    if (!reading) return;

    const { value } = reading;

    // First run: only create the baseline.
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
        // The window is closed, the value silently counts as the new baseline.
        await updateNotificationState({ lastQttr: value, lastQttrPeriod: periodKey, lastQttrCheckDay: today });
        return;
    }

    await updateNotificationState({ lastQttrCheckDay: today });
}
