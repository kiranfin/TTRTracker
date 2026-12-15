import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getTranslator } from './texts';

export type NotificationChannel = 'ttr' | 'matches' | 'qttr' | 'results';

// What a tap on a message opens. It is in the data of the message so it also works from a cold start.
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

// Match reminder with the action "Follow live". The tap on the action opens the app (match page with
// follow=1).
export const REMINDER_CATEGORY = 'matchReminder';
export const FOLLOW_ACTION = 'follow';

export const isNotificationsSupported = Platform.OS !== 'web';

// Messages also appear as a banner when the app is open.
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

// Android: own channels so every kind can be controlled separately in the system. No effect on iOS.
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

/**
 * Creates the category of the match reminder. The label of the action is translated, so it is created anew on
 * every planning.
 */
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
