import { getPlayerHistoryData } from '@/src/features/home/utils';
import { uploadOwnSnapshot } from '@/src/features/mytt/utils/sharing';
import { publishMe, publishNeedsLogin } from '@/src/features/widget/writers';
import { getNotificationState, updateNotificationState } from '@/src/storage/notifications';
import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { presentNow } from '../notify';
import { toDayKey, type CheckContext } from './context';

// Vor dieser Uhrzeit hat myTischtennis die nächtliche Neuberechnung meist noch nicht fertig.
const EARLIEST_HOUR = 6;

function signed(value: number) {
    return value > 0 ? `+${value}` : String(value);
}

// "TTV A II - TSV B (+3)" bzw. mit Gegnernamen, wenn der Eintrag kein Spiel nennt.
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
 * Neue Punkte: höchstens einmal pro Tag ab 6 Uhr, ein Abruf. Der erste Lauf legt nur die Baseline an.
 * Eine abgelaufene Verbindung zu myTischtennis wird einmal gemeldet.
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

    // Beim letzten gespeicherten Stand oder ohne Antwort gibt es nichts zu melden. Der Tag bleibt offen, der nächste
    // Lauf versucht es erneut.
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

    // Eine bestehende Freigabe soll auch ohne App Start aktuell bleiben (ohne Einwilligung passiert nichts).
    await uploadOwnSnapshot({ nuid: ctx.nuid, history: result.response }).catch(() => undefined);
}
