import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getTranslator } from './texts';

export type NotificationChannel = 'ttr' | 'matches' | 'qttr' | 'results';

// Was ein Tipp auf eine Nachricht öffnet. Steht in den Daten der Nachricht, damit es auch aus dem kalten Start geht.
export type NotificationTarget =
    | { type: 'player'; nuid: string }
    | { type: 'match'; meetingId: string; homeTeam?: string; awayTeam?: string; homeTeamId?: string; awayTeamId?: string }
    | { type: 'settings' };

const CHANNEL_NAME_KEYS = {
    ttr: 'notifications.channelTtr',
    matches: 'notifications.channelMatches',
    qttr: 'notifications.channelQttr',
    results: 'notifications.channelResults',
} as const;

// Spielerinnerung mit der Aktion "Live verfolgen". Der Tipp auf die Aktion öffnet die App (Spielseite mit follow=1).
export const REMINDER_CATEGORY = 'matchReminder';
export const FOLLOW_ACTION = 'follow';

export const isNotificationsSupported = Platform.OS !== 'web';

// Nachrichten erscheinen auch dann als Banner, wenn die App gerade offen ist.
if (isNotificationsSupported) {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldPlaySound: false,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
        }),
    });
}

let channelsReady: Promise<void> | null = null;

// Android: eigene Kanäle, damit sich jede Art im System getrennt steuern lässt. Auf iOS ohne Wirkung.
export function ensureChannels() {
    if (!isNotificationsSupported || Platform.OS !== 'android') return Promise.resolve();

    if (!channelsReady) {
        channelsReady = (async () => {
            const { t } = await getTranslator();

            for (const [id, nameKey] of Object.entries(CHANNEL_NAME_KEYS)) {
                await Notifications.setNotificationChannelAsync(id, {
                    name: t(nameKey),
                    importance: Notifications.AndroidImportance.DEFAULT,
                });
            }
        })().catch(() => {
            channelsReady = null;
        });
    }

    return channelsReady;
}

/** Legt die Kategorie der Spielerinnerung an. Die Beschriftung der Aktion ist übersetzt, deshalb bei jedem Planen neu. */
export async function ensureReminderCategory(followLabel: string) {
    if (!isNotificationsSupported) return;

    await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY, [
        { identifier: FOLLOW_ACTION, buttonTitle: followLabel, options: { opensAppToForeground: true } },
    ]).catch(() => undefined);
}

export function buildContentData(target: NotificationTarget): Record<string, unknown> {
    return { ...target };
}

export async function presentNow(params: {
    channel: NotificationChannel;
    title: string;
    body: string;
    target: NotificationTarget;
}) {
    if (!isNotificationsSupported) return;

    await ensureChannels();

    await Notifications.scheduleNotificationAsync({
        content: { title: params.title, body: params.body, data: buildContentData(params.target) },
        trigger: { channelId: params.channel },
    });
}
