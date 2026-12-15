import { getPlayerHistoryData } from '@/src/utils/ttrHistory';
import { uploadOwnSnapshot } from '@/src/features/mytt/utils/sharing';

import { publishMe, publishNeedsLogin } from '@/src/features/widget/writers';

import { getNotificationState, updateNotificationState } from '@/src/storage/notifications';

import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';

import { presentNow } from '../notify';

import { toDayKey, type CheckContext } from './context';


// Before this time myTischtennis has usually not finished the nightly recalculation.
const EARLIEST_HOUR = 6;

function signed(value: number) {
    return value > 0 ? `+${value}` : String(value);
}

// "TTV A II - TSV B (+3)" or with opponent names if the entry names no match.
function describeLastEvent(event: NormalizedTtrHistoryEvent | undefined) {
    if (!event) return undefined;

    const opponents = event.matches
        .map((match) => match.otherPlayerName)
        .filter((name): name is string => Boolean(name))
        .slice(0, 3)
        .join(', ');

    const label = event.meetingLabel ?? (opponents || event.title);

    return typeof event.delta === 'number' ? `${label} (${signed(event.delta)})` : label;
}

/**
 * New points: at most once per day from 6 am, one fetch. The first run only creates the baseline.
 * An expired connection to myTischtennis is reported once.
 */
export async function runTtrCheck(ctx: CheckContext) {
    if (!ctx.settings.ttr || !ctx.hasSession || !ctx.nuid) return;

    const state = await getNotificationState();
    const today = toDayKey(ctx.now);

    if (!ctx.force && (ctx.now.getHours() < EARLIEST_HOUR || state.lastTtrCheckDay === today)) return;

    const result = await ctx.loadHistory(0);

    if (result.status === 'expired') {
        publishNeedsLogin().catch(() => undefined);

        if (!state.sessionExpiredNotified) {
            await updateNotificationState({ sessionExpiredNotified: true });

            await presentNow({
                channel: 'ttr',
                title: ctx.t('notifications.sessionExpiredTitle'),
                body: ctx.t('notifications.sessionExpiredBody'),
                target: { type: 'settings' },
            });
        }

        return;
    }

    // With the last stored state or without an answer there is nothing to report. The day stays open, the
    // next run tries again.
    if (result.status !== 'ok') return;

    const history = normalizePlayerTtrHistory(result.response);
    const ttr = history.ttr;

    if (ttr === undefined) return;

    await updateNotificationState({ lastTtr: ttr, lastTtrCheckDay: today, sessionExpiredNotified: false });

    publishMe(history, getPlayerHistoryData(result.response), { source: 'history' }).catch(() => undefined);

    if (state.lastTtr !== undefined && state.lastTtr !== ttr) {
        const delta = ttr - state.lastTtr;
        const body = ctx.t(Math.abs(delta) === 1 ? 'notifications.ttrBodyOne' : 'notifications.ttrBody', {
            delta: signed(delta),
            ttr,
        });
        const last = describeLastEvent(history.events[history.events.length - 1]);

        await presentNow({
            channel: 'ttr',
            title: ctx.t('notifications.ttrTitle'),
            body: last ? `${body}\n${ctx.t('notifications.ttrLastEvent', { label: last })}` : body,
            target: { type: 'player', nuid: ctx.nuid },
        });
    }

    // An existing grant should stay current even without an app start (without consent nothing happens).
    await uploadOwnSnapshot({ nuid: ctx.nuid, history: result.response }).catch(() => undefined);
}
