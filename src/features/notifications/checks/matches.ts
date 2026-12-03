import * as Notifications from 'expo-notifications';

import { ttApi } from '@/src/api/tttracker';
import type { HomeClubMatch } from '@/src/features/home/types';
import {
    getCurrentBackendSeason,
    getDefaultSeasonDateRange,
    isUpcomingClubMatch,
    normalizeHomeClubSchedule,
    parseMatchDate,
} from '@/src/features/home/utils';
import { getMeClub } from '@/src/storage/meClub';
import {
    getNotificationSettings,
    getNotificationState,
    updateNotificationState,
    type NotificationSettings,
    type ReminderLead,
} from '@/src/storage/notifications';
import { publishNextMatch } from '@/src/features/widget/writers';
import { FOLLOW_BEFORE_START_MS } from '@/src/utils/liveMeetings';
import { ensureChannels, ensureReminderCategory, isNotificationsSupported, presentNow, REMINDER_CATEGORY } from '../notify';
import { hasNotificationPermission } from '../permissions';
import { formatDayMonth, formatWhen, getTranslator, type Translate } from '../texts';
import type { CheckContext } from './context';

// So lange darf der Vereinsspielplan alt sein. Das Backend hält ihn ohnehin bis zu 12 Stunden.
const SCHEDULE_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const REMINDER_HORIZON_DAYS = 14;
// iOS erlaubt 64 geplante Nachrichten, davon bleibt genug Luft.
const MAX_REMINDERS = 20;
const MAX_MOVED_PER_RUN = 5;
const HOUR_MS = 60 * 60 * 1000;

const REMINDER_ID_PREFIX = 'reminder-';

// Erinnerungen werden aus mehreren Stellen (Hintergrund, Start, Startseite) neu geplant. Hintereinander statt
// gleichzeitig, damit sich die Läufe nicht gegenseitig die Liste der geplanten Nachrichten überschreiben.
let queue: Promise<unknown> = Promise.resolve();

function serialized<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task);

    queue = next.catch(() => undefined);

    return next;
}

function isSelectedTeamMatch(match: HomeClubMatch, teamIds: string[]) {
    return Boolean(
        (match.homeTeamId && teamIds.includes(match.homeTeamId)) ||
        (match.awayTeamId && teamIds.includes(match.awayTeamId)),
    );
}

// Kommende, noch nicht gespielte Begegnungen der gewählten Mannschaften
function getTrackedMatches(matches: HomeClubMatch[], teamIds: string[]) {
    return matches.filter((match) => match.id && isUpcomingClubMatch(match) && isSelectedTeamMatch(match, teamIds));
}

export async function loadClubMatches(maxAgeMs = SCHEDULE_MAX_AGE_MS): Promise<HomeClubMatch[] | null> {
    const club = await getMeClub();

    if (!club) return null;

    try {
        const season = club.season ?? getCurrentBackendSeason();
        const range = getDefaultSeasonDateRange(season);

        const response = await ttApi.getClubSchedule(
            club.organization,
            club.clubNumber,
            season,
            range.dateStart,
            range.dateEnd,
            club.clubSlug ?? 'x',
            { maxAgeMs },
        );

        const matches = normalizeHomeClubSchedule(response);

        // Der Hintergrundtask lädt den Spielplan ohnehin, das Widget "Nächstes Spiel" bekommt ihn gleich mit.
        publishNextMatch(matches, club).catch(() => undefined);

        return matches;
    } catch {
        return null;
    }
}

// "2026-11-13" + "19:30" als Zeitpunkt in der lokalen Zeit des Geräts
function getMatchStart(match: HomeClubMatch) {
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

    // Ohne Uhrzeit lässt sich "x Stunden vorher" nicht berechnen.
    if (!info.hasTime) return null;

    return new Date(info.start.getTime() - (lead === 'hours3' ? 3 : 1) * HOUR_MS);
}

function isSameDay(left: Date, right: Date) {
    return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

async function cancelReminders(ids: string[]) {
    for (const id of ids) {
        await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
    }
}

/** Alle geplanten Spielerinnerungen der App löschen (Schalter aus, Berechtigung weg). */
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
 * Plant die Erinnerungen für die nächsten 14 Tage neu. Die alten werden vorher gelöscht, so wandern
 * Erinnerungen bei einer Verlegung von selbst mit.
 */
function scheduleReminders(matches: HomeClubMatch[], settings: NotificationSettings, t: Translate) {
    return serialized(async () => {
        const state = await getNotificationState();
        const now = Date.now();
        const horizon = now + REMINDER_HORIZON_DAYS * 24 * HOUR_MS;

        const planned = getTrackedMatches(matches, settings.teamIds)
            .map((match) => ({ match, trigger: getReminderTime(match, settings.reminderLead) }))
            .filter(
                (entry): entry is { match: HomeClubMatch; trigger: Date } =>
                    entry.trigger !== null &&
                    entry.trigger.getTime() > now + 30 * 1000 &&
                    entry.trigger.getTime() <= horizon,
            )
            .sort((left, right) => left.trigger.getTime() - right.trigger.getTime())
            .slice(0, MAX_REMINDERS);

        const nextIds = planned.map((entry) => `${REMINDER_ID_PREFIX}${entry.match.id}`);

        await cancelReminders(state.reminderIds.filter((id) => !nextIds.includes(id)));
        await ensureChannels();
        await ensureReminderCategory(t('liveFollow.start'));

        const scheduledIds: string[] = [];

        for (const { match, trigger } of planned) {
            const info = getMatchStart(match);
            const sameDay = info ? isSameDay(trigger, info.start) : false;
            const time = match.time?.slice(0, 5) ?? '';
            const title = t(sameDay ? 'notifications.reminderToday' : 'notifications.reminderTomorrow', { time }).trim();
            const lines = [t('notifications.reminderBody', { home: match.homeTeam, away: match.awayTeam })];

            if (match.venue) lines.push(t('notifications.reminderVenue', { venue: match.venue }));

            // "Live verfolgen" gibt es erst ab einer Stunde vor dem Beginn (wie auf der Spielseite). Eine frühere Erinnerung
            // bekommt die Aktion nicht, sie würde beim Tippen nichts bewirken.
            const canFollow = Boolean(
                info?.hasTime && match.id && trigger.getTime() >= info.start.getTime() - FOLLOW_BEFORE_START_MS,
            );

            try {
                await Notifications.scheduleNotificationAsync({
                    // Gleiche ID ersetzt eine vorhandene Erinnerung desselben Spiels, so entstehen keine Doppelten.
                    identifier: `${REMINDER_ID_PREFIX}${match.id}`,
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

                scheduledIds.push(`${REMINDER_ID_PREFIX}${match.id}`);
            } catch {
                // Eine fehlgeschlagene Erinnerung stoppt die anderen nicht.
            }
        }

        await updateNotificationState({ reminderIds: scheduledIds });
    });
}

/**
 * Nach dem Laden des Spielplans im Vordergrund (Startseite): Erinnerungen mit dem frischen Stand neu planen.
 * Fehler bleiben stumm.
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

        await scheduleReminders(matches, settings, t);
    } catch {
        // Erinnerungen sind eine Zugabe.
    }
}

// "2026-11-06" oder "2026-11-06T19:30" aus knownMeetings
function splitKnownValue(value: string) {
    const [date, time] = value.split('T');

    return { date: parseMatchDate(date), time };
}

function toKnownValue(match: HomeClubMatch) {
    return match.time ? `${match.date}T${match.time.slice(0, 5)}` : (match.date ?? '');
}

async function detectMovedMatches(matches: HomeClubMatch[], ctx: CheckContext) {
    const state = await getNotificationState();
    const tracked = getTrackedMatches(matches, ctx.settings.teamIds).filter((match) => match.date);
    const current: Record<string, string> = {};

    for (const match of tracked) current[match.id as string] = toKnownValue(match);

    // Neuer Stand zuerst speichern: scheitert die Nachricht, soll sie nicht bei jedem Lauf erneut kommen.
    await updateNotificationState({ knownMeetings: current });

    // Erster Lauf: nur die Baseline anlegen.
    if (state.knownMeetings === null) return;

    let sent = 0;

    for (const match of tracked) {
        if (sent >= MAX_MOVED_PER_RUN) break;

        const id = match.id as string;
        const known = state.knownMeetings[id];
        const next = parseMatchDate(match.date);

        if (!next) continue;

        let oldLabel: string | undefined;

        if (known !== undefined) {
            if (known === current[id]) continue;

            const previous = splitKnownValue(known);
            const sameDay = previous.date && previous.date.getTime() === next.getTime();

            oldLabel = sameDay ? previous.time : previous.date ? formatDayMonth(previous.date) : undefined;
        } else if (match.moved) {
            // Neu im Plan und schon als verlegt gekennzeichnet
            const original = parseMatchDate(match.originalDate);

            oldLabel = original ? formatDayMonth(original) : undefined;
        } else {
            continue;
        }

        const params = {
            home: match.homeTeam,
            away: match.awayTeam,
            when: formatWhen(next, match.time?.slice(0, 5), ctx.language),
            old: oldLabel ?? '',
        };

        await presentNow({
            channel: 'matches',
            title: ctx.t('notifications.movedTitle'),
            body: ctx.t(oldLabel ? 'notifications.movedBody' : 'notifications.movedBodyNoOld', params),
            target: {
                type: 'match',
                meetingId: id,
                homeTeam: match.homeTeam,
                awayTeam: match.awayTeam,
                homeTeamId: match.homeTeamId,
                awayTeamId: match.awayTeamId,
            },
        });

        sent += 1;
    }
}

/**
 * Spielerinnerung (Teil A) und verlegte Spiele (Teil B). Beide arbeiten auf demselben Vereinsspielplan,
 * der deshalb nur einmal geladen wird.
 */
export async function runMatchChecks(ctx: CheckContext) {
    const { matchReminder, matchMoved, teamIds } = ctx.settings;

    if (!matchReminder) await clearReminders();

    if (!matchReminder && !matchMoved) return;

    if (teamIds.length === 0) return;

    const matches = await loadClubMatches();

    if (!matches) return;

    if (matchReminder) {
        await scheduleReminders(matches, ctx.settings, ctx.t);
    }

    if (matchMoved) {
        await detectMovedMatches(matches, ctx);
    }
}
