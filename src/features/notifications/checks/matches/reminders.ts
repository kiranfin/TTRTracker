import * as Notifications from 'expo-notifications';
import type { HomeClubMatch } from '@/src/features/home/types';
import { parseMatchDate } from '@/src/features/home/utils';
import { getNotificationSettings, getNotificationState, updateNotificationState, type NotificationSettings, type ReminderLead } from '@/src/storage/notifications';
import { FOLLOW_BEFORE_START_MS } from '@/src/utils/liveMeetings';
import { ensureChannels, ensureReminderCategory, isNotificationsSupported, REMINDER_CATEGORY } from '../../notify';
import { hasNotificationPermission } from '../../permissions';
import { getTranslator, type Translate } from '../../texts';
import { HOUR_MS, REMINDER_ID_PREFIX, REMINDER_HORIZON_DAYS, MAX_REMINDERS } from './constants';
import { serialized, getTrackedMatches, getAllTeamIds, loadFavoriteTeamMatches, mergeMatches } from './loading';

// "2026-11-13" + "19:30" as a time in the local time of the device
export function getMatchStart(match: HomeClubMatch) {
    const day = parseMatchDate(match.date);

    if (!day) return null;

    const time = match.time?.match(/^(\d{1,2}):(\d{2})/);

    if (time) day.setHours(Number(time[1]), Number(time[2]), 0, 0);

    return { start: day, hasTime: Boolean(time) };
}

export function getReminderTime(match: HomeClubMatch, lead: ReminderLead): Date | null {
    const info = getMatchStart(match);

    if (!info) return null;

    if (lead === 'dayBefore18') {
        const trigger = new Date(info.start);

        trigger.setDate(trigger.getDate() - 1);
        trigger.setHours(18, 0, 0, 0);

        return trigger;
    }

    // Without a time neither "x hours before" nor the start can be computed.
    if (!info.hasTime) return null;

    if (lead === 'start') return new Date(info.start);

    return new Date(info.start.getTime() - (lead === 'hours3' ? 3 : 1) * HOUR_MS);
}

// One ID per match and time. Old IDs without a time ("reminder-<id>") are still in reminderIds and are
// deleted at the next planning because they are missing in the new list.
function reminderId(match: HomeClubMatch, lead: ReminderLead) {
    return `${REMINDER_ID_PREFIX}${match.id}-${lead}`;
}

function isSameDay(left: Date, right: Date) {
    return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

async function cancelReminders(ids: string[]) {
    for (const id of ids) {
        await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
    }
}

/** Delete all scheduled match reminders of the app (switch off, permission gone). */
export function clearReminders() {
    if (!isNotificationsSupported) return Promise.resolve();

    return serialized(async () => {
        const state = await getNotificationState();

        if (state.reminderIds.length === 0) return;

        await cancelReminders(state.reminderIds);
        await updateNotificationState({ reminderIds: [] });
    });
}

/**
 * Reschedules the reminders for the next 14 days. The old ones are deleted first, so reminders move along by
 * themselves on a reschedule.
 */
export function scheduleReminders(matches: HomeClubMatch[], settings: NotificationSettings, t: Translate) {
    return serialized(async () => {
        const state = await getNotificationState();
        const now = Date.now();
        const horizon = now + REMINDER_HORIZON_DAYS * 24 * HOUR_MS;

        // One reminder per match for each chosen time
        const planned = getTrackedMatches(matches, getAllTeamIds(settings))
            .flatMap((match) => settings.reminderLeads.map((lead) => ({ match, lead, trigger: getReminderTime(match, lead) })))
            .filter(
                (entry): entry is { match: HomeClubMatch; lead: ReminderLead; trigger: Date } =>
                    entry.trigger !== null &&
                    entry.trigger.getTime() > now + 30 * 1000 &&
                    entry.trigger.getTime() <= horizon,
            )
            .sort((left, right) => left.trigger.getTime() - right.trigger.getTime())
            .slice(0, MAX_REMINDERS);

        const nextIds = planned.map((entry) => reminderId(entry.match, entry.lead));

        await cancelReminders(state.reminderIds.filter((id) => !nextIds.includes(id)));
        await ensureChannels();
        await ensureReminderCategory(t('liveFollow.start'));

        const scheduledIds: string[] = [];

        for (const { match, lead, trigger } of planned) {
            const info = getMatchStart(match);
            const sameDay = info ? isSameDay(trigger, info.start) : false;
            const time = match.time?.slice(0, 5) ?? '';
            const id = reminderId(match, lead);
            const title =
                lead === 'start'
                    ? t('notifications.reminderStart')
                    : t(sameDay ? 'notifications.reminderToday' : 'notifications.reminderTomorrow', { time }).trim();
            const lines = [t('notifications.reminderBody', { home: match.homeTeam, away: match.awayTeam })];

            if (match.venue) lines.push(t('notifications.reminderVenue', { venue: match.venue }));

            // "Follow live" is only available from one hour before the start (like on the match page). An
            // earlier reminder does not get the action, it would do nothing when tapped.
            const canFollow = Boolean(
                info?.hasTime && match.id && trigger.getTime() >= info.start.getTime() - FOLLOW_BEFORE_START_MS,
            );

            try {
                await Notifications.scheduleNotificationAsync({
                    // The same ID replaces an existing reminder of the same match and time, so no duplicates
                    // arise.
                    identifier: id,
                    content: {
                        title,
                        body: lines.join('\n'),
                        categoryIdentifier: canFollow ? REMINDER_CATEGORY : undefined,
                        data: {
                            type: 'match',
                            meetingId: match.id,
                            homeTeam: match.homeTeam,
                            awayTeam: match.awayTeam,
                            homeTeamId: match.homeTeamId,
                            awayTeamId: match.awayTeamId,
                        },
                    },
                    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: trigger, channelId: 'matches' },
                });

                scheduledIds.push(id);
            } catch {
                // A failed reminder does not stop the others.
            }
        }

        await updateNotificationState({ reminderIds: scheduledIds });
    });
}

/**
 * After loading the schedule in the foreground (home screen): reschedule the reminders with the fresh state.
 * Errors stay silent.
 */
export async function syncRemindersFromSchedule(matches: HomeClubMatch[]) {
    if (!isNotificationsSupported) return;

    try {
        const settings = await getNotificationSettings();

        if (!settings.matchReminder || !(await hasNotificationPermission())) {
            await clearReminders();
            return;
        }

        const { t } = await getTranslator();

        // Favorite teams belong to the reminders, otherwise the home screen would delete them again.
        const favoriteMatches = await loadFavoriteTeamMatches(settings.favoriteTeamIds);

        // Without a complete state the scheduled reminders stay as they are.
        if (!favoriteMatches) return;

        await scheduleReminders(mergeMatches(matches, favoriteMatches), settings, t);
    } catch {
        // Reminders are a bonus.
    }
}
